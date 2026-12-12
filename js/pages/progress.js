/* Progress Tracking Page. */
(async function () {
  const { esc } = UI;
  const { user, course, main } = await UI.mountShell({ role: "student", active: "progress" });
  const rec = await Api.getRecommendation();
  const topics = Adaptive.sortedTopics(course);

  const attempts = [];
  topics.forEach((t) => {
    const s = Adaptive.stateOf(user, t.id);
    if (s) s.attempts.forEach((a) => attempts.push(Object.assign({ topic: t }, a)));
  });
  attempts.sort((a, b) => b.date - a.date);

  const mastered = topics.filter((t) => Adaptive.isMastered(user, t.id)).length;
  const avg = attempts.length ? Math.round(attempts.reduce((n, a) => n + a.pct, 0) / attempts.length) : null;
  const seconds = attempts.reduce((n, a) => n + (a.seconds || 0), 0);
  const pct = Adaptive.masteryPct(course, user);

  const rows = topics.map((t) => {
    const s = Adaptive.stateOf(user, t.id);
    const unlocked = Adaptive.isUnlocked(course, user, t.id) || Adaptive.isMastered(user, t.id);
    const status = unlocked ? Adaptive.status(user, t.id) : "locked";
    const best = Adaptive.bestPct(user, t.id);
    const n = s ? s.attempts.length : 0;
    const timeToMaster = s && s.mastered && s.via === "quiz" && s.startedAt ? UI.formatDuration((s.masteredAt - s.startedAt) / 1000) : "—";
    const name = unlocked ? `<a href="lesson.html?topic=${encodeURIComponent(t.id)}">${esc(t.title)}</a>` : esc(t.title);
    return `<tr>
      <td>${name}</td>
      <td>${s && s.via === "diagnostic" ? '<span class="badge mastered">Placement exam</span>' : UI.statusBadge(status)}</td>
      <td class="num">${best === null ? "—" : best + "%"}</td>
      <td class="num">${n}</td>
      <td class="num">${timeToMaster}</td>
      <td>${n ? UI.formatDate(s.attempts[n - 1].date) : "—"}</td>
    </tr>`;
  }).join("");

  const history = attempts.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Date</th><th>Topic</th><th class="num">Score</th><th>Result</th><th class="num">Time</th></tr></thead>
      <tbody>${attempts.slice(0, 15).map((a) => `<tr>
        <td>${UI.formatDate(a.date)}</td><td>${esc(a.topic.title)}</td>
        <td class="num">${a.pct}%</td>
        <td><span class="badge ${a.passed ? "pass" : "fail"}">${a.passed ? "Passed" : "Review"}</span></td>
        <td class="num">${UI.formatDuration(a.seconds)}</td></tr>`).join("")}</tbody></table></div>`
    : '<p class="empty">No quiz attempts yet.</p>';

  const assessment = user.diagnostic
    ? `${user.diagnostic.pct}%${user.post ? ` → ${user.post.pct}%` : ""}`
    : "—";

  main.innerHTML = `
    <div class="page-head">
      <h1>Your progress</h1>
      <p>Which topics you've mastered, which are left, and how your scores have changed.</p>
    </div>

    <div class="grid cols-4" style="margin-bottom:18px">
      <div class="stat"><div class="label">Topics mastered</div><div class="value">${mastered} / ${topics.length}</div>${UI.progressBar(pct, "success")}</div>
      <div class="stat"><div class="label">Quiz attempts</div><div class="value">${attempts.length}</div><div class="sub">${user.reviewRecs} review suggestion${user.reviewRecs === 1 ? "" : "s"}</div></div>
      <div class="stat"><div class="label">Average quiz score</div><div class="value">${avg === null ? "—" : avg + "%"}</div><div class="sub">Mastery at ${course.settings.masteryThreshold}%</div></div>
      <div class="stat"><div class="label">Placement → Final</div><div class="value">${assessment}</div><div class="sub">${UI.formatDuration(seconds)} spent on quizzes</div></div>
    </div>

    ${rec.type === "post" || rec.type === "diagnostic" ? UI.recommendationCard(rec, course) : ""}

    <section class="card">
      <div class="card-head"><h2>Learning path</h2><span class="hint">Arrows point from a prerequisite to the topic that builds on it</span></div>
      ${UI.prereqMap(course, user, rec.topicId)}
      <div class="legend">
        <span><i class="dot mastered"></i>Mastered</span>
        <span><i class="dot in_progress"></i>In progress</span>
        <span><i class="dot not_started"></i>Not started</span>
        <span><i class="dot" style="background:var(--accent)"></i>Recommended next</span>
      </div>
    </section>

    <section class="card">
      <h2>Topics</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Topic</th><th>Status</th><th class="num">Best score</th><th class="num">Attempts</th><th class="num">Time to master</th><th>Last attempt</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
    </section>

    <section class="card">
      <h2>Quiz history</h2>
      ${history}
    </section>

    <div class="btn-row">
      ${user.diagnostic ? '<a class="btn secondary" href="results.html?kind=diagnostic">Placement exam results</a>' : ""}
      ${user.post ? '<a class="btn secondary" href="results.html?kind=post">Final assessment results</a>'
        : Adaptive.readyForPost(course, user) ? '<a class="btn ghost" href="diagnostic.html?kind=post">Take final assessment</a>' : ""}
    </div>`;
})();
