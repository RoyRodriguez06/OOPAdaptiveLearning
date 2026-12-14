const lessonTopicId = Number(StudentUI.param("topic"));

StudentUI.page({ narrow: true, context: "Lesson", topicId: lessonTopicId }, async ({ main, dashboard, view }) => {
  const { esc, codeBlock, statusBadge, quizLink, lessonLink, locked, message, video } = StudentUI;
  if (!view.byId.has(lessonTopicId)) { main.innerHTML = message("That topic does not exist."); return; }
  const { topic } = await StudentApi.request(`/topics/${lessonTopicId}`);
  if (!view.canRead(lessonTopicId)) { main.innerHTML = locked(topic, dashboard, view); return; }
  const { lesson, prerequisites } = topic;
  const activityPath = `/students/${dashboard.student.student_id}/topics/${lessonTopicId}/activity`;
  const ping = () => { if (!document.hidden) StudentApi.request(activityPath, {}).catch(() => {}); };
  ping();
  let lastInteraction = Date.now();
  for (const event of ['pointerdown','keydown','scroll']) document.addEventListener(event, () => lastInteraction = Date.now(), {passive:true});
  const timer = setInterval(() => { if (Date.now() - lastInteraction < 60000) ping(); }, 15000);
  window.addEventListener('pagehide', () => clearInterval(timer), {once:true});
  const body = (lesson.blocks || []).map(block => {
    if (block.h) return `<h2>${esc(block.h)}</h2>`;
    if (block.p) return `<p>${esc(block.p)}</p>`;
    if (block.list) return `<ul>${block.list.map(item => `<li>${esc(item)}</li>`).join("")}</ul>`;
    if (block.code) return codeBlock(block.code, block.label);
    if (block.tip) return `<div class="callout"><strong>Tip.</strong> ${esc(block.tip)}</div>`;
    return "";
  }).join("") || `<p>${esc(lesson.content)}</p>`;
  const media = video(lesson);
  const previous = view.topics[view.topics.findIndex(t => t.topic_id === lessonTopicId) - 1];
  main.innerHTML = `
    <article class="lesson">
      <div class="page-head"><div class="btn-row">${statusBadge(view.state(lessonTopicId))}
        ${prerequisites.length ? `<span class="hint">Builds on ${prerequisites.map(id => esc(view.title(id))).join(", ")}</span>` : ""}</div>
        <h1>${esc(topic.title)}</h1><p>${esc(topic.description)}</p></div>
      ${lesson.outcomes?.length ? `<section class="card"><h2>Learning objectives</h2>
        <ul class="outcome-list">${lesson.outcomes.map(item => `<li>${esc(item)}</li>`).join("")}</ul></section>` : ""}
      <section class="card">${body}</section>
      ${media ? `<section class="card"><h2>Helpful video</h2>
        ${media.youtube ? `<iframe class="video-embed" loading="lazy" src="https://www.youtube-nocookie.com/embed/${media.youtube}" title="${esc(topic.title)} video" allowfullscreen></iframe>` : ""}
        <p><a href="${esc(media.url)}" target="_blank" rel="noopener noreferrer">Open video in a new tab →</a></p></section>` : ""}
      ${lesson.sources?.length ? `<section class="card"><h2>Further reading</h2><ul>${lesson.sources.map(source => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></li>`).join('')}</ul></section>` : ''}
      ${view.canQuiz(lessonTopicId) ? `<section class="card"><h2>Check your understanding</h2>
        <p>Score at least ${dashboard.mastery_threshold}% to master this topic.</p>
        <a class="btn" href="${quizLink(lessonTopicId)}">Take the quiz →</a></section>` : locked(topic, dashboard, view)}
      <div class="lesson-nav">
        ${previous && view.canRead(previous.topic_id) ? `<a href="${lessonLink(previous.topic_id)}">← ${esc(previous.title)}</a>` : "<span></span>"}
        <a href="dashboard.html">Back to dashboard</a>
      </div>
    </article>`;
});
