StudentUI.page({ active: "dashboard" }, async ({ main, dashboard, view, history }) => {
  const { esc, lessonLink, attemptLink, formatDate, statusBadge, progressBar, recommendation, video } = StudentUI;
  const attempts = await history();
  const recent = new Map();
  for (const attempt of attempts.slice().reverse()) {
    if (attempt.kind === "final") continue;
    for (const result of attempt.topic_results) {
      if (!recent.has(result.topic_id)) recent.set(result.topic_id, attempt);
    }
  }
  const recentRows = [...recent].slice(0, 4).map(([id, attempt]) => {
    const state = view.state(id);
    const best = view.progress.get(id)?.best_score;
    const href = view.canRead(id) ? lessonLink(id) : attemptLink(attempt.attempt_id);
    return `<a class="list-row" href="${href}">
      <i class="dot ${state}"></i><div class="grow">${esc(view.title(id))}
      <div class="meta">Best score ${best ?? "—"}% · ${esc(formatDate(attempt.created_at))}</div></div>
      ${statusBadge(state)}<span class="arrow">→</span></a>`;
  }).join("");
  const videos = view.topics.filter(topic => video(topic.lesson)).slice(0, 3).map(topic =>
    `<a class="video-tile" href="${lessonLink(topic.topic_id)}"><div class="video-card"><div class="play">▶</div></div>
      <div class="cap">${esc(topic.title)}</div></a>`).join("");
  const percent = view.topics.length ? Math.round(100 * view.mastered / view.topics.length) : 0;
  main.innerHTML = `
    <div class="page-head"><h1>Object Oriented Course Subjects</h1><p>Welcome, ${esc(dashboard.student.name)}.</p></div>
    <section class="card" aria-label="Your progress"><div class="card-head"><h2>Progress</h2>
      <a class="btn sm" href="progress.html">View progress →</a></div>
      ${progressBar(percent)}<p class="hint">${view.mastered} of ${view.topics.length} topics mastered</p></section>
    ${recommendation(dashboard, view)}
    <div class="grid cols-2">
      <section><h2>Recently Worked On</h2>${recentRows || '<p class="empty">No assessment activity yet.</p>'}</section>
      <section><h2>Helpful Videos</h2>${videos ? `<div class="grid cols-2">${videos}</div>` : '<p class="empty">No videos are attached yet.</p>'}</section>
    </div>`;
});
