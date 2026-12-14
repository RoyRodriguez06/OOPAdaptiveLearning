StudentUI.page({ narrow: true, context: "Results" }, async ({ main, dashboard, view, history }) => {
  const { esc, param, formatDate, message, statusBadge, scoreRing, recommendation, lessonLink } = StudentUI;
  const attempts = await history();
  const requested = param("attempt");
  const legacyKind = { diagnostic: "diagnostic", post: "final" }[param("kind")] || "quiz";
  const attempt = requested === null ? attempts.slice().reverse().find(item => item.kind === legacyKind)
    : attempts.find(item => String(item.attempt_id) === requested);
  if (!attempt) { main.innerHTML = message("No matching attempt was found for this account."); return; }

  const isBaseline = attempt.kind === "diagnostic";
  const isQuiz = attempt.kind === "quiz";
  const traditional = dashboard.student.learning_mode === "traditional";
  const nextId = dashboard.recommendation.topic_id;
  const nextTopic = view.byId.get(nextId);
  const canStart = nextTopic && view.canRead(nextId);
  const previous = attempts.slice(0, attempts.indexOf(attempt)).find(item => item.kind === "diagnostic");
  const isHistorical = attempts.some(item => item.attempt_id > attempt.attempt_id);
  const demonstrated = attempt.topic_results.filter(item => item.passed);

  function breakdown() {
    return `<details class="card results-breakdown"><summary>See your ${isBaseline ? "baseline" : "assessment"} breakdown <span>${attempt.topic_results.length} topics</span></summary>
      <p class="hint">${isBaseline ? "This is a snapshot from the baseline assessment, not a final judgment of your ability." : "Scores below describe this attempt. Your current learning path may have changed since then."}</p>
      <div class="table-wrap"><table><thead><tr><th>Topic</th><th>Correct</th><th>Score</th><th>${isBaseline ? "Baseline result" : "This attempt"}</th></tr></thead>
      <tbody>${attempt.topic_results.map(item => `<tr><td>${esc(view.title(item.topic_id))}</td><td>${item.correct_count} / ${item.question_count}</td><td>${item.score}%</td><td>${item.passed ? "Threshold met" : "More practice recommended"}</td></tr>`).join("")}</tbody></table></div>
    </details>`;
  }

  function nextStep() {
    if (!canStart) {
      if (dashboard.final_unlocked) return `<section class="card result-next"><span class="eyebrow">YOUR NEXT STEP</span><h2>Your learning path is complete.</h2><p>You have satisfied the required steps. The final assessment is a separate check of what you understand now.</p><a class="btn" href="diagnostic.html?kind=post">Take the final assessment →</a></section>`;
      return recommendation(dashboard, view);
    }
    const focus = attempt.feedback?.find(item => item.topic_id === nextId)?.review_outcomes || [];
    const objectives = (focus.length ? focus : nextTopic.lesson.outcomes || []).slice(0, 2);
    const hasPracticed = attempts.some(item => item.kind === "quiz" && item.topic_id === nextId);
    const heading = isBaseline && !isHistorical ? "Your first lesson" : "Your next step";
    return `<section class="card result-next" aria-labelledby="next-lesson"><span class="eyebrow">${heading.toUpperCase()}</span>
      <h2 id="next-lesson">${esc(nextTopic.title)}</h2>
      <p>${esc(nextTopic.description)}</p>
      <div class="result-reason"><strong>Why here?</strong> ${traditional ? "Your course follows a fixed sequence. Everyone studies the same lessons in order; your baseline score gives you a starting point to compare with your final score." : focus.length ? "Your assessment suggests this is a useful place to build confidence. This topic supports the concepts that come next." : "The required foundations are satisfied, so this topic is ready for you."}</div>
      ${objectives.length ? `<h3>In this lesson, you’ll work on</h3><ul class="lesson-focus">${objectives.map(text => `<li>${esc(text)}</li>`).join("")}</ul>` : ""}
      <p class="hint">A short explanation, a worked Java example, then a five-question check. Take it at your own pace.</p>
      <a class="btn" href="${lessonLink(nextId)}">${hasPracticed ? "Review this lesson" : "Begin lesson"} →</a>
    </section>`;
  }

  if (isBaseline) {
    const credited = dashboard.progress.filter(item => item.skipped).length;
    const intro = traditional
      ? "You have a baseline. Now you’ll work through the course one topic at a time."
      : demonstrated.length === attempt.topic_results.length
        ? "You met the mastery threshold in every topic. You can revisit lessons or check your understanding in the final assessment."
        : demonstrated.length
          ? "We’ve used what you showed us to find a starting point. You don’t need to tackle every topic at once."
          : "Starting with the foundations is a useful place to begin. You don’t need to know these ideas before learning them.";
    main.innerHTML = `
      <header class="page-head placement-head"><span class="eyebrow">BASELINE ASSESSMENT COMPLETE</span><h1>Your baseline results</h1><p>${intro}</p></header>
      ${isHistorical ? '<p class="callout">You’re viewing an earlier baseline result. The lesson below follows your current progress.</p>' : ""}
      <div class="placement-snapshot"><div><span class="snapshot-label">Baseline score</span><strong>${attempt.correct_count} of ${attempt.question_count} correct</strong><span>${attempt.score}% · ${esc(formatDate(attempt.created_at))}</span></div><div><span class="snapshot-label">${traditional ? "Your course" : "Current baseline credit"}</span><strong>${traditional ? "A fixed learning path" : `${credited} ${credited === 1 ? "topic satisfied" : "topics satisfied"}`}</strong><span>${traditional ? "Every lesson stays in sequence" : "You can revisit these lessons any time"}</span></div></div>
      ${nextStep()}
      ${demonstrated.length ? `<section class="card result-strengths"><h2>You showed understanding here</h2><p>${traditional ? "These results are your starting baseline. You’ll still study each topic in the fixed course." : "These topics met the mastery threshold on this attempt."}</p><div class="strength-chips">${demonstrated.map(item => `<span>${esc(view.title(item.topic_id))}</span>`).join("")}</div></section>` : ""}
      ${canStart ? `<p class="path-reassurance">${traditional ? "Keep following the sequence; you can retry quizzes to strengthen your understanding." : "Other topics remain on your learning path. We’ll guide you to them as their foundations are ready."}</p>` : ""}
      ${breakdown()}
      <nav class="btn-row" aria-label="Results navigation"><a class="btn secondary" href="dashboard.html">See my learning path</a><a href="progress.html">Assessment history</a></nav>`;
    return;
  }

  const quizResult = isQuiz ? attempt.topic_results.find(item => item.topic_id === attempt.topic_id) : null;
  const label = isQuiz ? view.title(attempt.topic_id) : "Final assessment";
  const summary = quizResult
    ? quizResult.passed ? "You met the mastery threshold." : quizResult.state === "mastered" ? "Your earlier mastery is retained." : "Let’s strengthen this topic."
    : previous ? `From ${previous.score}% on the baseline assessment to ${attempt.score}% on this final assessment.` : "Your final assessment is recorded.";
  const feedback = isQuiz ? attempt.feedback?.find(item => item.topic_id === attempt.topic_id) : null;
  main.innerHTML = `
    <div class="page-head"><span class="eyebrow">${isQuiz ? "PRACTICE COMPLETE" : "FINAL ASSESSMENT COMPLETE"}</span><h1>${esc(label)}: results</h1><p>${esc(formatDate(attempt.created_at))}</p></div>
    <section class="card"><div class="result-hero">${scoreRing(attempt.score, quizResult ? quizResult.passed : attempt.score >= dashboard.mastery_threshold)}<div class="grow"><h2>${esc(summary)}</h2><p>${attempt.correct_count} of ${attempt.question_count} correct</p>${quizResult ? statusBadge(quizResult.state) : ""}</div></div></section>
    ${feedback ? `<section class="card"><h2>Focus your review</h2><p>Use the worked example to practice these ideas before your next attempt:</p><ul>${feedback.review_outcomes.map(outcome => `<li>${esc(outcome)}</li>`).join("")}</ul>${view.canRead(attempt.topic_id) ? `<a class="btn secondary" href="${lessonLink(attempt.topic_id)}">Review the worked example →</a>` : ""}</section>` : ""}
    ${isQuiz ? nextStep() : `<section class="card"><h2>Keep your progress in perspective</h2><p>This assessment is one snapshot of your understanding. Explore your learning path to revisit a lesson and keep practicing.</p><a class="btn" href="dashboard.html">Explore my learning path →</a></section>`}
    ${breakdown()}
    <nav class="btn-row" aria-label="Results navigation"><a class="btn secondary" href="dashboard.html">Back to dashboard</a><a href="progress.html">Assessment history</a></nav>`;
});
