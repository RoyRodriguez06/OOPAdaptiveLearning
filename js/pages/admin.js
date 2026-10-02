/* Admin Dashboard: overview, settings, adaptive vs. traditional comparison. */
(async function () {
  const { $, esc } = UI;
  const { course, main } = await UI.mountShell({ role: "admin", active: "admin", context: "Instructor" });
  const [students, questions] = await Promise.all([Api.listStudents(), Api.listQuestions()]);
  const topics = Adaptive.sortedTopics(course);

  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
  const show = (v, suffix) => (v === null ? "—" : v + (suffix || ""));
  const masteredCount = (u) => topics.filter((t) => Adaptive.isMastered(u, t.id)).length;
  const attemptCount = (u) => Object.values(u.topics).reduce((n, s) => n + s.attempts.length, 0);
  const attemptedTopics = (u) => Object.values(u.topics).filter((s) => s.attempts.length).length;

  function groupStats(mode) {
    const g = students.filter((u) => u.pathMode === mode);
    const withBoth = g.filter((u) => u.diagnostic && u.post);
    return {
      n: g.length,
      diag: avg(g.filter((u) => u.diagnostic).map((u) => u.diagnostic.pct)),
      post: avg(g.filter((u) => u.post).map((u) => u.post.pct)),
      gain: avg(withBoth.map((u) => u.post.pct - u.diagnostic.pct)),
      mastered: avg(g.map((u) => Math.round((masteredCount(u) / (topics.length || 1)) * 100))),
      attemptsPerTopic: (() => {
        const vals = g.filter((u) => attemptedTopics(u)).map((u) => attemptCount(u) / attemptedTopics(u));
        return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : null;
      })(),
      reviews: avg(g.map((u) => u.reviewRecs)),
    };
  }
  const A = groupStats("adaptive");
  const T = groupStats("traditional");

  const recent = [];
  students.forEach((u) => topics.forEach((t) => {
    const s = u.topics[t.id];
    if (s) s.attempts.forEach((a) => recent.push({ u, t, a }));
  }));
  recent.sort((x, y) => y.a.date - x.a.date);

  const overallMastery = avg(students.map((u) => Math.round((masteredCount(u) / (topics.length || 1)) * 100)));

  main.innerHTML = `
    <div class="page-head">
      <h1>Instructor overview</h1>
      <p>Manage course content and keep an eye on how students are doing.</p>
    </div>

    <div class="grid cols-4" style="margin-bottom:18px">
      <a class="stat" href="admin-students.html" style="color:inherit"><div class="label">Students</div><div class="value">${students.length}</div><div class="sub">${A.n} adaptive · ${T.n} traditional</div></a>
      <a class="stat" href="admin-topics.html" style="color:inherit"><div class="label">Topics</div><div class="value">${topics.length}</div><div class="sub">${course.prerequisites.length} prerequisite links</div></a>
      <a class="stat" href="admin-questions.html" style="color:inherit"><div class="label">Questions</div><div class="value">${questions.length}</div><div class="sub">${questions.filter((q) => q.diagnostic).length} on placement exam</div></a>
      <div class="stat"><div class="label">Average mastery</div><div class="value">${show(overallMastery, "%")}</div><div class="sub">of topics, across students</div></div>
    </div>

    <div class="grid cols-2" style="align-items:start">
      <section class="card">
        <h2>Adaptive vs. traditional</h2>
        <p class="hint" style="margin-top:-4px">Averages per group, used for the semester 2 evaluation.</p>
        <div class="table-wrap"><table>
          <thead><tr><th>Metric</th><th class="num">Adaptive</th><th class="num">Traditional</th></tr></thead>
          <tbody>
            <tr><td>Students</td><td class="num">${A.n}</td><td class="num">${T.n}</td></tr>
            <tr><td>Placement exam</td><td class="num">${show(A.diag, "%")}</td><td class="num">${show(T.diag, "%")}</td></tr>
            <tr><td>Final assessment</td><td class="num">${show(A.post, "%")}</td><td class="num">${show(T.post, "%")}</td></tr>
            <tr><td>Improvement</td><td class="num">${show(A.gain, " pts")}</td><td class="num">${show(T.gain, " pts")}</td></tr>
            <tr><td>Topics mastered</td><td class="num">${show(A.mastered, "%")}</td><td class="num">${show(T.mastered, "%")}</td></tr>
            <tr><td>Attempts per topic</td><td class="num">${show(A.attemptsPerTopic)}</td><td class="num">${show(T.attemptsPerTopic)}</td></tr>
            <tr><td>Review suggestions</td><td class="num">${show(A.reviews)}</td><td class="num">${show(T.reviews)}</td></tr>
          </tbody></table></div>
      </section>

      <section class="card">
        <h2>Settings</h2>
        <form id="settings">
          <div class="field">
            <label for="threshold">Mastery threshold (%)</label>
            <input id="threshold" type="number" min="1" max="100" value="${course.settings.masteryThreshold}">
            <div class="hint">Quiz score needed to mark a topic as mastered. The plan starts at 80%.</div>
          </div>
          <div class="field">
            <label for="mode">Path for new students</label>
            <select id="mode">
              <option value="adaptive" ${course.settings.defaultPathMode === "adaptive" ? "selected" : ""}>Adaptive: personalized by results</option>
              <option value="traditional" ${course.settings.defaultPathMode === "traditional" ? "selected" : ""}>Traditional: fixed order (comparison group)</option>
            </select>
          </div>
          <button class="btn" type="submit">Save settings</button>
        </form>
        <hr style="border:0;border-top:1px solid var(--border);margin:20px 0">
        <p class="hint">Prototype data lives in this browser. Resetting restores the sample content and students.</p>
        <button class="btn danger sm" id="reset" type="button">Reset demo data</button>
      </section>
    </div>

    <section class="card">
      <div class="card-head"><h2>Recent quiz attempts</h2><a href="admin-students.html">All students →</a></div>
      ${recent.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Student</th><th>Topic</th><th class="num">Score</th><th>Result</th><th>Date</th></tr></thead>
        <tbody>${recent.slice(0, 8).map(({ u, t, a }) => `<tr>
          <td>${esc(u.displayName)}</td><td>${esc(t.title)}</td><td class="num">${a.pct}%</td>
          <td><span class="badge ${a.passed ? "pass" : "fail"}">${a.passed ? "Passed" : "Review"}</span></td>
          <td>${UI.formatDate(a.date)}</td></tr>`).join("")}</tbody></table></div>`
        : '<p class="empty">No attempts yet.</p>'}
    </section>`;

  $("#settings").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await Api.saveSettings({ masteryThreshold: $("#threshold").value, defaultPathMode: $("#mode").value });
      UI.toast("Settings saved");
    } catch (err) { UI.toast(err.message); }
  });

  $("#reset").addEventListener("click", async () => {
    if (!confirm("Reset all content and student data to the original sample data? You'll be signed out.")) return;
    await Api.resetDemo();
    location.href = "index.html";
  });
})();
