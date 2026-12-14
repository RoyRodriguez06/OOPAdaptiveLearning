// adaptive.js - the rules that decide what a student should do next.
// These functions only look at the course and the student's data and give back an answer.
// They don't save anything or touch the page, so we can copy the same rules into the Python backend later.

window.Adaptive = (function () {
  function sortedTopics(course) {
    return course.topics.slice().sort((a, b) => a.order - b.order);
  }

  function topicById(course, id) {
    return course.topics.find((t) => t.id === id) || null;
  }

  function prereqsOf(course, topicId) {
    return course.prerequisites.filter((p) => p.topicId === topicId).map((p) => p.requiresId);
  }

  function stateOf(user, topicId) {
    return (user.topics && user.topics[topicId]) || null;
  }

  function isMastered(user, topicId) {
    const s = stateOf(user, topicId);
    return !!(s && s.mastered);
  }

  function hasAttempted(user, topicId) {
    const s = stateOf(user, topicId);
    return !!(s && s.attempts && s.attempts.length);
  }

  function bestPct(user, topicId) {
    const s = stateOf(user, topicId);
    if (!s || !s.attempts || !s.attempts.length) return null;
    return Math.max(...s.attempts.map((a) => a.pct));
  }

  // Gives back "mastered", "in_progress" or "not_started" for a topic
  function status(user, topicId) {
    const s = stateOf(user, topicId);
    if (!s) return "not_started";
    if (s.mastered) return "mastered";
    if (s.startedAt || (s.attempts && s.attempts.length)) return "in_progress";
    return "not_started";
  }

  // Can the student open this topic yet?
  function isUnlocked(course, user, topicId) {
    if (user.pathMode === "traditional") {
      // Fixed path: a topic opens once every earlier topic has been attempted.
      const topics = sortedTopics(course);
      const idx = topics.findIndex((t) => t.id === topicId);
      return topics.slice(0, idx).every((t) => hasAttempted(user, t.id));
    }
    return prereqsOf(course, topicId).every((id) => isMastered(user, id));
  }

  // Finds the prerequisite the student is weakest in (if they tested out of it, it counts as 100)
  function weakestPrereq(course, user, topicId) {
    const ids = prereqsOf(course, topicId);
    if (!ids.length) return null;
    let weakest = null;
    let weakestScore = Infinity;
    ids.forEach((id) => {
      const score = bestPct(user, id);
      const value = score === null ? 100 : score;
      if (value < weakestScore) { weakest = id; weakestScore = value; }
    });
    return weakest;
  }

  // Checks if the student can take the final test yet.
  // Adaptive path: they need to pass every topic.
  // Normal path: they just need to try every topic once.
  function readyForPost(course, user) {
    if (!user.diagnostic) return false;
    for (const topic of course.topics) {
      if (user.pathMode === "traditional") {
        if (!hasAttempted(user, topic.id)) return false;
      } else {
        if (!isMastered(user, topic.id)) return false;
      }
    }
    return true;
  }

  // Overall percent of topics mastered.
  function masteryPct(course, user) {
    if (!course.topics.length) return 0;
    const n = course.topics.filter((t) => isMastered(user, t.id)).length;
    return Math.round((n / course.topics.length) * 100);
  }

  // Main function: figures out the next step for the student.
  // It returns an object like { type, topicId, fromTopicId, reason }
  // where type is one of: diagnostic, learn, review, prerequisite, post, complete
  function recommend(course, user, settings) {
    const threshold = settings.masteryThreshold;
    const title = (id) => (topicById(course, id) || { title: id }).title;

    if (!user.diagnostic) {
      return { type: "diagnostic", reason: "Take the placement exam so we can find your starting point." };
    }

    const topics = sortedTopics(course);
    const allMastered = topics.length > 0 && topics.every((t) => isMastered(user, t.id));

    // Normal path (control group): same order for everyone, move on after any attempt.
    if (user.pathMode === "traditional") {
      const next = topics.find((t) => !hasAttempted(user, t.id));
      if (next) return { type: "learn", topicId: next.id, reason: "Next topic in the course sequence." };
      return user.post
        ? { type: "complete", reason: "You've finished every topic in the course." }
        : { type: "post", reason: "You've finished every topic. Take the final assessment to measure your progress." };
    }

    // Rule 1: the last quiz was below the threshold, so review it (or its prerequisite).
    const last = user.lastResult;
    if (last && last.topicId && topicById(course, last.topicId) && !isMastered(user, last.topicId)) {
      const s = stateOf(user, last.topicId);
      const attempts = (s && s.attempts) || [];
      const fails = attempts.filter((a) => !a.passed).length;
      const lastAttempt = attempts[attempts.length - 1];
      const alreadyReviewed = s && s.prereqReviewedAt && lastAttempt && s.prereqReviewedAt > lastAttempt.date;

      if (fails >= 2 && !alreadyReviewed) {
        const weak = weakestPrereq(course, user, last.topicId);
        if (weak) {
          return {
            type: "prerequisite", topicId: weak, fromTopicId: last.topicId,
            reason: `You've missed the ${title(last.topicId)} quiz ${fails} times. Go back over ${title(weak)}, which it builds on, then try again.`,
          };
        }
      }
      return {
        type: "review", topicId: last.topicId,
        reason: `You scored ${last.pct}% and need ${threshold}%. Review the lesson, then retake the quiz.`,
      };
    }

    // Rule 2: the first unmastered topic whose prerequisites are all mastered.
    const next = topics.find((t) => !isMastered(user, t.id) && isUnlocked(course, user, t.id));
    if (next) {
      const reqs = prereqsOf(course, next.id);
      const reason = reqs.length
        ? `You've mastered ${reqs.map(title).join(" and ")}, so ${next.title} is unlocked.`
        : `${next.title} is the foundation for the rest of the course.`;
      return { type: "learn", topicId: next.id, reason };
    }

    // Rule 3: everything is mastered.
    if (allMastered) {
      return user.post
        ? { type: "complete", reason: "You've mastered every topic. Nice work." }
        : { type: "post", reason: "You've mastered every topic. Take the final assessment to see how far you've come." };
    }

    // Fallback (for example if the instructor made a prerequisite loop by mistake): first unmastered topic.
    const fallback = topics.find((t) => !isMastered(user, t.id));
    return { type: "learn", topicId: fallback.id, reason: "Continue with the next topic." };
  }

  // True if adding these prerequisites to topicId would create a loop.
  function wouldCreateCycle(course, topicId, requiresIds) {
    const edges = course.prerequisites.filter((p) => p.topicId !== topicId)
      .concat(requiresIds.map((r) => ({ topicId, requiresId: r })));
    const visit = (id, seen) => {
      if (id === topicId) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return edges.filter((e) => e.topicId === id).some((e) => visit(e.requiresId, seen));
    };
    return requiresIds.some((r) => visit(r, new Set()));
  }

  return {
    sortedTopics, topicById, prereqsOf, stateOf, isMastered, hasAttempted, bestPct,
    status, isUnlocked, recommend, masteryPct, readyForPost, wouldCreateCycle,
  };
})();
