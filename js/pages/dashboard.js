/* Learning Path Dashboard: progress, next recommended step, recent topics, videos. */
(async function () {
  const { esc } = UI;
  const { user, course, main } = await UI.mountShell({ role: "student", active: "dashboard" });
  const rec = await Api.getRecommendation();

  const topics = Adaptive.sortedTopics(course);
  const mastered = topics.filter((t) => Adaptive.isMastered(user, t.id)).length;
  const pct = Adaptive.masteryPct(course, user);

  // Topics with any activity, most recent first.
  const lastActivity = (id) => {
    const s = Adaptive.stateOf(user, id);
    if (!s) return 0;
    const lastAttempt = s.attempts.length ? s.attempts[s.attempts.length - 1].date : 0;
    return Math.max(s.startedAt || 0, lastAttempt, s.masteredAt || 0);
  };
  const recent = topics.filter((t) => lastActivity(t.id)).sort((a, b) => lastActivity(b.id) - lastActivity(a.id)).slice(0, 4);

  const recentHtml = recent.length ? recent.map((t) => {
    const status = Adaptive.status(user, t.id);
    const best = Adaptive.bestPct(user, t.id);
    const s = Adaptive.stateOf(user, t.id);
    const meta = s.via === "diagnostic" ? "Skipped via placement exam"
      : best !== null ? `Best score ${best}% · ${s.attempts.length} attempt${s.attempts.length === 1 ? "" : "s"}` : "Lesson started";
    return `<a class="list-row" href="lesson.html?topic=${encodeURIComponent(t.id)}">
      <i class="dot ${status}"></i>
      <div class="grow"><div>${esc(t.title)}</div><div class="meta">${meta}</div></div>
      ${UI.statusBadge(status)}<span class="arrow">→</span></a>`;
  }).join("") : '<p class="empty">Nothing yet. Your topics will show up here once you start.</p>';

  const videos = topics.filter((t) => t.videoUrl);
  const videoTiles = (videos.length ? videos.slice(0, 3).map((t) => ({ title: t.title, href: t.videoUrl, external: true }))
    : [{ title: "OOP Introduction", href: "lesson.html?topic=classes-objects" }, { title: "Classes vs Objects", href: "lesson.html?topic=classes-objects" }])
    .map((v) => `<a class="video-tile" href="${esc(v.href)}" ${v.external ? 'target="_blank" rel="noopener"' : ""}>
      <div class="video-card"><div><div class="play">▶</div></div></div>
      <div class="cap">${esc(v.title)}</div></a>`).join("");

  main.innerHTML = `
    <div class="page-head">
      <h1>Object Oriented Course Subjects</h1>
      <p>Welcome back, ${esc(user.displayName)}.${user.pathMode === "traditional" ? " You're following the standard course order." : ""}</p>
    </div>

    <section class="card" aria-label="Your progress">
      <div class="card-head">
        <h2>Progress</h2>
        ${rec.topicId || rec.type === "diagnostic" || rec.type === "post" ? '<a class="btn sm" href="#rec-title">Click to catch up →</a>' : ""}
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span>${esc(user.displayName)}</span><span style="color:var(--pink-strong);font-weight:700">${pct}%</span>
      </div>
      ${UI.progressBar(pct)}
      <p class="hint" style="margin-top:10px">${mastered} of ${topics.length} topics mastered</p>
    </section>

    ${UI.recommendationCard(rec, course)}

    <div class="grid cols-2" style="align-items:start">
      <section aria-labelledby="recent-h">
        <h2 id="recent-h">Recently Worked On</h2>
        ${recentHtml}
      </section>
      <section aria-labelledby="videos-h">
        <h2 id="videos-h">Helpful Videos</h2>
        <div class="grid cols-2">${videoTiles}</div>
      </section>
    </div>`;
})();
