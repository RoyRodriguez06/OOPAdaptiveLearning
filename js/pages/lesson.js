/* Topic Lesson Page: short learning module shown before the quiz. */
(async function () {
  const { esc } = UI;
  const topicId = UI.param("topic");
  const { user, course, main } = await UI.mountShell({ role: "student", activeTopic: topicId, narrow: true, context: "Lesson" });

  let lesson;
  try {
    lesson = await Api.getLesson(topicId);
  } catch (err) {
    main.innerHTML = `<div class="card empty"><p>That topic doesn't exist.</p><a class="btn" href="dashboard.html">Back to dashboard</a></div>`;
    return;
  }

  const { topic, blocks, outcomes, prerequisites } = lesson;
  const title = (id) => (Adaptive.topicById(course, id) || { title: id }).title;
  const unlocked = Adaptive.isUnlocked(course, user, topicId) || Adaptive.isMastered(user, topicId);

  if (!unlocked) {
    const missing = prerequisites.filter((id) => !Adaptive.isMastered(user, id));
    main.innerHTML = `
      <div class="page-head"><h1>${esc(topic.title)}</h1></div>
      <div class="callout warn">
        <strong>This topic is locked.</strong>
        ${user.pathMode === "traditional"
          ? "Finish the earlier topics in the course first."
          : `Master ${missing.map((id) => `<a href="lesson.html?topic=${encodeURIComponent(id)}">${esc(title(id))}</a>`).join(" and ")} first. ${esc(topic.title)} builds on it.`}
      </div>
      <a class="btn secondary" href="dashboard.html">← Back to dashboard</a>`;
    return;
  }

  await Api.startTopic(topicId);
  const status = Adaptive.status(user, topicId) === "not_started" ? "in_progress" : Adaptive.status(user, topicId);
  const state = Adaptive.stateOf(user, topicId);

  const body = blocks.map((b) => {
    if (b.h) return `<h2>${esc(b.h)}</h2>`;
    if (b.p) return `<p>${b.p}</p>`;                       // lesson HTML is authored content
    if (b.list) return `<ul>${b.list.map((li) => `<li>${li}</li>`).join("")}</ul>`;
    if (b.code) return UI.codeBlock(b.code, b.label);
    if (b.tip) return `<div class="callout"><strong>Tip.</strong> ${b.tip}</div>`;
    return "";
  }).join("") || `<p>${esc(topic.summary)}</p><p class="hint">No lesson content has been written for this topic yet.</p>`;

  // Finds the video ID in a YouTube link, e.g. "dQw4w9WgXcQ".
  // Works for youtube.com/watch?v=ID and youtu.be/ID links. Other links give null.
  function getYoutubeId(url) {
    if (!url) return null;
    if (url.includes("youtu.be/")) return url.split("youtu.be/")[1].slice(0, 11);
    if (url.includes("youtube.com") && url.includes("v=")) return url.split("v=")[1].slice(0, 11);
    return null;
  }
  const youtubeId = getYoutubeId(topic.videoUrl);

  // YouTube videos play on the page; other links open in a new tab.
  const video = youtubeId
    ? `<iframe class="video-embed" src="https://www.youtube.com/embed/${youtubeId}" title="${esc(topic.title)} video" allowfullscreen></iframe>
       <p class="video-link"><a href="${esc(topic.videoUrl)}" target="_blank" rel="noopener">Video not loading? Open it on YouTube →</a></p>`
    : topic.videoUrl
    ? `<a class="video-tile" href="${esc(topic.videoUrl)}" target="_blank" rel="noopener"><div class="video-card"><div><div class="play">▶</div>Watch: ${esc(topic.title)}</div></div></a>`
    : `<div class="video-card" style="aspect-ratio:auto;padding:22px"><div>Video coming soon<br><span class="hint">Instructors can attach one in Manage Topics.</span></div></div>`;

  const sorted = Adaptive.sortedTopics(course);
  const idx = sorted.findIndex((t) => t.id === topicId);
  const prev = sorted[idx - 1];

  main.innerHTML = `
    <article class="lesson">
      <div class="page-head">
        <div class="btn-row" style="margin-bottom:8px">${UI.statusBadge(status)}
          ${prerequisites.length ? `<span class="hint">Builds on ${prerequisites.map((id) => esc(title(id))).join(", ")}</span>` : ""}</div>
        <h1>${esc(topic.title)}</h1>
        <p>${esc(topic.summary)}</p>
      </div>

      ${state && state.via === "diagnostic" ? '<div class="callout success">You already showed you know this topic on the placement exam. Review it here any time.</div>' : ""}

      ${outcomes.length ? `<section class="card"><h3>By the end of this lesson you should be able to</h3>
        <ul class="outcome-list">${outcomes.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul></section>` : ""}

      <section class="card">${body}</section>

      <section style="margin-bottom:18px"><h3>Helpful video</h3>${video}</section>

      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
        <div><strong>Ready to check your understanding?</strong><div class="hint">Score at least ${course.settings.masteryThreshold}% to master this topic.</div></div>
        <a class="btn" href="quiz.html?topic=${encodeURIComponent(topicId)}">Take the quiz →</a>
      </div>

      <div class="lesson-nav">
        ${prev ? `<a href="lesson.html?topic=${encodeURIComponent(prev.id)}">← ${esc(prev.title)}</a>` : "<span></span>"}
        <a href="dashboard.html">Back to dashboard</a>
      </div>
    </article>`;
})();
