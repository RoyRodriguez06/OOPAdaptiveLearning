/* =========================================================
   API layer.
   Every page talks to data ONLY through these functions.
   Right now they read/write localStorage so the frontend works
   on its own. When the Python backend is ready, replace each
   function body with a fetch() call. The suggested endpoint
   is written above each function, and page code won't need
   to change because every function already returns a Promise.
   ========================================================= */

window.Api = (function () {
  const DB_KEY = "oopl.db.v1";
  const SESSION_KEY = "oopl.session";
  let memoryDb = null; // fallback if localStorage is blocked

  // ---------- storage helpers ----------

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  /** If data.js has a newer contentVersion than this browser's copy,
      load the new topics and questions. Students and settings are kept. */
  function refreshContent(db) {
    if (db.contentVersion === window.SEED.contentVersion) return db;
    const s = clone(window.SEED);
    db.topics = s.topics;
    db.prerequisites = s.prerequisites;
    db.outcomes = s.outcomes;
    db.questions = s.questions;
    db.contentVersion = s.contentVersion;
    writeDb(db);
    return db;
  }

  function readDb() {
    let raw = null;
    try { raw = localStorage.getItem(DB_KEY); } catch (e) { /* blocked */ }
    if (raw) {
      try { return refreshContent(JSON.parse(raw)); } catch (e) { /* corrupt, reseed */ }
    }
    if (memoryDb) return memoryDb;
    const db = seedDb();
    writeDb(db);
    return db;
  }

  function writeDb(db) {
    memoryDb = db;
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* keep in memory */ }
  }

  function getSession() {
    try { return localStorage.getItem(SESSION_KEY); } catch (e) { return memoryDb && memoryDb.__session; }
  }

  function setSession(username) {
    try {
      if (username) localStorage.setItem(SESSION_KEY, username);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { if (memoryDb) memoryDb.__session = username; }
  }

  const ok = (value) => Promise.resolve(clone(value));
  const fail = (message) => Promise.reject(new Error(message));

  function course(db) {
    return { topics: db.topics, prerequisites: db.prerequisites, outcomes: db.outcomes };
  }

  function newUser(username, displayName, role, pathMode) {
    return {
      username, displayName: displayName || username, role, pathMode,
      createdAt: Date.now(), diagnostic: null, post: null,
      topics: {}, lastResult: null, reviewRecs: 0,
    };
  }

  function topicState(user, topicId) {
    if (!user.topics[topicId]) {
      user.topics[topicId] = { startedAt: null, mastered: false, masteredAt: null, via: null, attempts: [], prereqReviewedAt: null };
    }
    return user.topics[topicId];
  }

  function currentUserRecord(db) {
    const name = getSession();
    return name && db.users[name] ? db.users[name] : null;
  }

  function requireUser(db) {
    const u = currentUserRecord(db);
    if (!u) throw new Error("Not signed in");
    return u;
  }

  // ---------- grading ----------

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Strip answers before a question goes to the page. */
  function publicQuestion(q) {
    const out = { id: q.id, topicId: q.topicId, type: q.type, prompt: q.prompt, code: q.code || "" };
    if (q.type === "order") {
      let items = q.lines.map((text, i) => ({ i, text }));
      if (items.length > 1) {
        do { items = shuffle(items); } while (items.every((it, idx) => it.i === idx));
      }
      out.items = items;
    } else {
      out.options = q.options.slice();
    }
    return out;
  }

  function isCorrect(q, given) {
    if (given === undefined || given === null) return false;
    if (q.type === "order") {
      if (!Array.isArray(given) || given.length !== q.lines.length) return false;
      return given.map((i) => q.lines[i]).join("\n") === q.lines.join("\n");
    }
    return Number(given) === q.answer;
  }

  function describeAnswer(q, given) {
    if (given === undefined || given === null) return "No answer";
    if (q.type === "order") return given.map((i) => q.lines[i]).join("\n");
    return q.options[given];
  }

  function correctAnswerText(q) {
    return q.type === "order" ? q.lines.join("\n") : q.options[q.answer];
  }

  function grade(questions, answers) {
    const review = questions.map((q) => {
      const given = answers[q.id];
      const correct = isCorrect(q, given);
      return {
        questionId: q.id, topicId: q.topicId, type: q.type, prompt: q.prompt, code: q.code || "",
        correct, yourAnswer: describeAnswer(q, given), correctAnswer: correctAnswerText(q),
        explanation: q.explanation || "",
      };
    });
    const correct = review.filter((r) => r.correct).length;
    const total = review.length;
    return { review, correct, total, pct: total ? Math.round((correct / total) * 100) : 0 };
  }

  // =========================================================
  // Auth
  // =========================================================

  /** POST /api/auth/login  { username, password } → user */
  function login(username, password) {
    const name = String(username || "").trim().toLowerCase();
    if (!name) return fail("Enter your username.");
    if (!password) return fail("Enter your password.");
    const db = readDb();
    if (!db.users[name]) {
      // Prototype: unknown usernames sign up automatically. "admin" gets the instructor role.
      const role = name === "admin" || name === "instructor" ? "admin" : "student";
      db.users[name] = newUser(name, String(username).trim(), role, db.settings.defaultPathMode);
      writeDb(db);
    }
    setSession(name);
    return ok(db.users[name]);
  }

  /** GET /api/auth/google → redirect flow; mocked here */
  function loginWithGoogle() {
    return login("google.student", "oauth");
  }

  /** POST /api/auth/logout */
  function logout() {
    setSession(null);
    return ok(true);
  }

  /** GET /api/me */
  function me() {
    const db = readDb();
    return ok(currentUserRecord(db));
  }

  // =========================================================
  // Student
  // =========================================================

  /** GET /api/course → topics, prerequisites, outcomes, settings */
  function getCourse() {
    const db = readDb();
    return ok(Object.assign(course(db), { settings: db.settings }));
  }

  /** GET /api/topics/:id/lesson */
  function getLesson(topicId) {
    const db = readDb();
    const topic = db.topics.find((t) => t.id === topicId);
    if (!topic) return fail("Topic not found.");
    return ok({
      topic,
      blocks: (window.SEED.lessons[topicId] || []),
      outcomes: db.outcomes.filter((o) => o.topicId === topicId),
      prerequisites: Adaptive.prereqsOf(course(db), topicId),
    });
  }

  /** POST /api/topics/:id/start — records when the student first opened a topic */
  function startTopic(topicId) {
    const db = readDb();
    const user = requireUser(db);
    const s = topicState(user, topicId);
    if (!s.startedAt) s.startedAt = Date.now();
    // If the student is following a "go back to the prerequisite" recommendation, note it.
    const rec = Adaptive.recommend(course(db), user, db.settings);
    if (rec.type === "prerequisite" && rec.topicId === topicId) {
      topicState(user, rec.fromTopicId).prereqReviewedAt = Date.now();
    }
    writeDb(db);
    return ok(true);
  }

  /** GET /api/topics/:id/quiz → questions without answers */
  function getQuiz(topicId) {
    const db = readDb();
    const topic = db.topics.find((t) => t.id === topicId);
    if (!topic) return fail("Topic not found.");
    const questions = db.questions.filter((q) => q.topicId === topicId).map(publicQuestion);
    return ok({ topic, questions, threshold: db.settings.masteryThreshold });
  }

  /** POST /api/topics/:id/quiz  { answers, seconds } → result + next recommendation */
  function submitQuiz(topicId, answers, seconds) {
    const db = readDb();
    const user = requireUser(db);
    const questions = db.questions.filter((q) => q.topicId === topicId);
    const g = grade(questions, answers);
    const passed = g.pct >= db.settings.masteryThreshold;
    const s = topicState(user, topicId);
    if (!s.startedAt) s.startedAt = Date.now();
    s.attempts.push({ date: Date.now(), correct: g.correct, total: g.total, pct: g.pct, passed, seconds: Math.round(seconds || 0) });
    if (passed && !s.mastered) {
      s.mastered = true; s.masteredAt = Date.now(); s.via = "quiz";
    }
    user.lastResult = { kind: "quiz", topicId, pct: g.pct, correct: g.correct, total: g.total, passed, date: Date.now(), review: g.review };
    const recommendation = Adaptive.recommend(course(db), user, db.settings);
    if (recommendation.type === "review" || recommendation.type === "prerequisite") user.reviewRecs += 1;
    user.lastResult.recommendation = recommendation;
    writeDb(db);
    return ok(user.lastResult);
  }

  /** GET /api/assessment/:kind  (kind = diagnostic | post) */
  function getAssessment() {
    const db = readDb();
    const topics = Adaptive.sortedTopics(course(db));
    const sections = topics.map((t) => ({
      topic: t,
      questions: db.questions.filter((q) => q.topicId === t.id && q.diagnostic).map(publicQuestion),
    })).filter((s) => s.questions.length);
    return ok({ sections });
  }

  /** POST /api/assessment/:kind  { answers } */
  function submitAssessment(kind, answers) {
    const db = readDb();
    const user = requireUser(db);
    if (kind === "post" && !Adaptive.readyForPost(course(db), user)) {
      return fail("Finish every topic before taking the final assessment.");
    }
    const questions = db.questions.filter((q) => q.diagnostic);
    const g = grade(questions, answers);
    const byTopic = {};
    g.review.forEach((r) => {
      byTopic[r.topicId] = byTopic[r.topicId] || { correct: 0, total: 0 };
      byTopic[r.topicId].total += 1;
      if (r.correct) byTopic[r.topicId].correct += 1;
    });
    const testedOut = [];
    if (kind === "diagnostic" && user.pathMode !== "traditional") {
      // Adaptive group: topics answered fully correctly are skipped (wireframe note:
      // "topics fully understood will not be included in the course list").
      Object.keys(byTopic).forEach((topicId) => {
        const b = byTopic[topicId];
        if (b.total > 0 && b.correct === b.total) {
          const s = topicState(user, topicId);
          if (!s.mastered) {
            s.mastered = true; s.masteredAt = Date.now(); s.via = "diagnostic";
            testedOut.push(topicId);
          }
        }
      });
    }
    const record = { date: Date.now(), correct: g.correct, total: g.total, pct: g.pct, byTopic, testedOut, review: g.review };
    user[kind === "post" ? "post" : "diagnostic"] = record;
    writeDb(db);
    return ok(record);
  }

  /** GET /api/recommendation */
  function getRecommendation() {
    const db = readDb();
    const user = requireUser(db);
    return ok(Adaptive.recommend(course(db), user, db.settings));
  }

  // =========================================================
  // Admin / instructor
  // =========================================================

  function requireAdmin(db) {
    const u = requireUser(db);
    if (u.role !== "admin") throw new Error("Instructor access only");
    return u;
  }

  function slugify(s) {
    return String(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic";
  }

  function uniqueId(prefix, existing) {
    let i = existing.length + 1;
    while (existing.includes(prefix + i)) i++;
    return prefix + i;
  }

  /** PUT /api/admin/settings */
  function saveSettings(settings) {
    const db = readDb(); requireAdmin(db);
    const t = Number(settings.masteryThreshold);
    if (!(t >= 1 && t <= 100)) return fail("Threshold must be between 1 and 100.");
    db.settings.masteryThreshold = Math.round(t);
    if (settings.defaultPathMode) db.settings.defaultPathMode = settings.defaultPathMode;
    writeDb(db);
    return ok(db.settings);
  }

  /** POST /api/admin/topics  or  PUT /api/admin/topics/:id */
  function saveTopic(topic) {
    const db = readDb(); requireAdmin(db);
    const title = String(topic.title || "").trim();
    if (!title) return fail("Title is required.");
    if (topic.id) {
      const t = db.topics.find((x) => x.id === topic.id);
      if (!t) return fail("Topic not found.");
      Object.assign(t, { title, summary: topic.summary || "", order: Number(topic.order) || t.order, videoUrl: topic.videoUrl || "" });
    } else {
      let id = slugify(title);
      while (db.topics.some((x) => x.id === id)) id += "-2";
      const order = Number(topic.order) || db.topics.length + 1;
      db.topics.push({ id, title, summary: topic.summary || "", order, videoUrl: topic.videoUrl || "" });
    }
    writeDb(db);
    return ok(db.topics);
  }

  /** DELETE /api/admin/topics/:id */
  function deleteTopic(id) {
    const db = readDb(); requireAdmin(db);
    db.topics = db.topics.filter((t) => t.id !== id);
    db.prerequisites = db.prerequisites.filter((p) => p.topicId !== id && p.requiresId !== id);
    db.outcomes = db.outcomes.filter((o) => o.topicId !== id);
    db.questions = db.questions.filter((q) => q.topicId !== id);
    writeDb(db);
    return ok(true);
  }

  /** PUT /api/admin/topics/:id/prerequisites  { requires: [] } */
  function setPrerequisites(topicId, requiresIds) {
    const db = readDb(); requireAdmin(db);
    const ids = requiresIds.filter((r) => r !== topicId);
    if (Adaptive.wouldCreateCycle(course(db), topicId, ids)) {
      return fail("That would create a loop: a topic can't depend on something that depends on it.");
    }
    db.prerequisites = db.prerequisites.filter((p) => p.topicId !== topicId)
      .concat(ids.map((r) => ({ topicId, requiresId: r })));
    writeDb(db);
    return ok(db.prerequisites);
  }

  /** POST/PUT /api/admin/outcomes */
  function saveOutcome(outcome) {
    const db = readDb(); requireAdmin(db);
    const text = String(outcome.text || "").trim();
    if (!text) return fail("Outcome text is required.");
    if (outcome.id) {
      const o = db.outcomes.find((x) => x.id === outcome.id);
      if (!o) return fail("Outcome not found.");
      o.text = text;
    } else {
      db.outcomes.push({ id: uniqueId("o", db.outcomes.map((o) => o.id)), topicId: outcome.topicId, text });
    }
    writeDb(db);
    return ok(db.outcomes);
  }

  /** DELETE /api/admin/outcomes/:id */
  function deleteOutcome(id) {
    const db = readDb(); requireAdmin(db);
    db.outcomes = db.outcomes.filter((o) => o.id !== id);
    writeDb(db);
    return ok(true);
  }

  /** GET /api/admin/questions — full questions including answers */
  function listQuestions() {
    const db = readDb(); requireAdmin(db);
    return ok(db.questions);
  }

  /** POST/PUT /api/admin/questions */
  function saveQuestion(q) {
    const db = readDb(); requireAdmin(db);
    if (!String(q.prompt || "").trim()) return fail("Question text is required.");
    if (q.type === "order") {
      if (!q.lines || q.lines.length < 2) return fail("Order questions need at least 2 lines.");
    } else {
      if (!q.options || q.options.length < 2) return fail("Add at least 2 answer options.");
      if (!(q.answer >= 0 && q.answer < q.options.length)) return fail("Choose the correct answer.");
    }
    const clean = {
      topicId: q.topicId, type: q.type, prompt: q.prompt.trim(), code: q.code || "",
      explanation: q.explanation || "", diagnostic: !!q.diagnostic,
    };
    if (q.type === "order") clean.lines = q.lines; else { clean.options = q.options; clean.answer = q.answer; }
    if (q.id) {
      const idx = db.questions.findIndex((x) => x.id === q.id);
      if (idx < 0) return fail("Question not found.");
      db.questions[idx] = Object.assign({ id: q.id }, clean);
    } else {
      db.questions.push(Object.assign({ id: uniqueId("q", db.questions.map((x) => x.id)) }, clean));
    }
    writeDb(db);
    return ok(db.questions);
  }

  /** DELETE /api/admin/questions/:id */
  function deleteQuestion(id) {
    const db = readDb(); requireAdmin(db);
    db.questions = db.questions.filter((q) => q.id !== id);
    writeDb(db);
    return ok(true);
  }

  /** GET /api/admin/students */
  function listStudents() {
    const db = readDb(); requireAdmin(db);
    return ok(Object.values(db.users).filter((u) => u.role === "student"));
  }

  /** PUT /api/admin/students/:username  { pathMode } */
  function setPathMode(username, pathMode) {
    const db = readDb(); requireAdmin(db);
    if (!db.users[username]) return fail("Student not found.");
    db.users[username].pathMode = pathMode;
    writeDb(db);
    return ok(db.users[username]);
  }

  /** Prototype only: wipe localStorage back to the seed data. */
  function resetDemo() {
    try { localStorage.removeItem(DB_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    memoryDb = null;
    return ok(true);
  }

  // =========================================================
  // Seed data, including sample students so the instructor
  // pages have something to show on first load.
  // =========================================================

  function seedDb() {
    const s = clone(window.SEED);
    const db = {
      version: 1, contentVersion: s.contentVersion, settings: s.settings, topics: s.topics, prerequisites: s.prerequisites,
      outcomes: s.outcomes, questions: s.questions, users: {},
    };
    const day = 86400000;
    const now = Date.now();

    function sample(username, displayName, pathMode, diagPct, plan, postPct) {
      const u = newUser(username, displayName, "student", pathMode);
      u.sample = true;
      u.createdAt = now - 21 * day;
      u.diagnostic = { date: now - 20 * day, correct: Math.round(diagPct * 18 / 100), total: 18, pct: diagPct, byTopic: {}, testedOut: [], review: [] };
      let t = now - 19 * day;
      plan.forEach(([topicId, scores, via]) => {
        const st = topicState(u, topicId);
        st.startedAt = t;
        if (via === "diagnostic") {
          st.mastered = true; st.masteredAt = u.diagnostic.date; st.via = "diagnostic";
          u.diagnostic.testedOut.push(topicId);
          return;
        }
        scores.forEach((pct) => {
          t += day * 0.6;
          const passed = pct >= 80;
          st.attempts.push({ date: t, correct: Math.round(pct / 20), total: 5, pct, passed, seconds: 240 + Math.round(pct * 2.3) });
          if (!passed) u.reviewRecs += 1;
          if (passed && !st.mastered) { st.mastered = true; st.masteredAt = t; st.via = "quiz"; }
        });
        t += day * 0.4;
      });
      if (postPct !== undefined) u.post = { date: now - day, correct: Math.round(postPct * 18 / 100), total: 18, pct: postPct, byTopic: {}, testedOut: [], review: [] };
      db.users[username] = u;
    }

    sample("sample.alex", "Alex (sample)", "adaptive", 61, [
      ["classes-objects", [], "diagnostic"],
      ["constructors", [100]],
      ["encapsulation", [60, 80]],
      ["methods", [], "diagnostic"],
      ["inheritance", [80]],
      ["polymorphism", [40, 60]],
    ]);
    sample("sample.jordan", "Jordan (sample)", "traditional", 44, [
      ["classes-objects", [80]],
      ["constructors", [60]],
      ["encapsulation", [80]],
      ["methods", [60]],
      ["inheritance", [40]],
    ]);
    sample("sample.sam", "Sam (sample)", "adaptive", 83, [
      ["classes-objects", [], "diagnostic"],
      ["constructors", [], "diagnostic"],
      ["encapsulation", [], "diagnostic"],
      ["methods", [], "diagnostic"],
      ["inheritance", [100]],
      ["polymorphism", [80]],
      ["abstraction", [60, 100]],
      ["exceptions", [], "diagnostic"],
      ["collections", [80]],
    ], 94);

    return db;
  }

  return {
    // auth
    login, loginWithGoogle, logout, me,
    // student
    getCourse, getLesson, startTopic, getQuiz, submitQuiz, getAssessment, submitAssessment, getRecommendation,
    // admin
    saveSettings, saveTopic, deleteTopic, setPrerequisites, saveOutcome, deleteOutcome,
    listQuestions, saveQuestion, deleteQuestion, listStudents, setPathMode, resetDemo,
  };
})();
