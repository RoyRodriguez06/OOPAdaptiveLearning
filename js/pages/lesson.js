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
  const sections=[];
  for (const block of lesson.blocks || []) {
    if (block.h) sections.push({title:block.h, blocks:[]});
    else {if (!sections.length) sections.push({title:'The idea',blocks:[]});sections[sections.length-1].blocks.push(block);}
  }
  if (!sections.length) sections.push({title:'The idea',blocks:[{p:lesson.content}]});
  const practices = [];
  const renderBlock = block => {
    if (block.h) return `<h2>${esc(block.h)}</h2>`;
    if (block.p) return `<p>${esc(block.p)}</p>`;
    if (block.list) return `<ul>${block.list.map(item => `<li>${esc(item)}</li>`).join("")}</ul>`;
    if (block.code) return codeBlock(block.code, block.label);
    if (block.output) return `<figure class="lesson-output"><figcaption>Expected output</figcaption><pre>${esc(block.output)}</pre></figure>`;
    if (block.tip) return `<div class="callout"><strong>Tip.</strong> ${esc(block.tip)}</div>`;
    if (block.practice) {
      const task = block.practice;
      const id = practices.push(task) - 1;
      return `<form class="card lesson-practice" data-practice="${id}">
        <p class="eyebrow">UNGRADED PRACTICE</p>
        ${task.code ? codeBlock(task.code, "Java snippet") : ""}
        <fieldset><legend>${esc(task.prompt)}</legend>
          ${task.choices.map((choice,i)=>`<label class="option"><input type="radio" name="choice" value="${i}" required><span>${esc(choice.text)}</span></label>`).join("")}
        </fieldset>
        <button class="btn secondary sm" type="submit">Check answer</button>
        <p class="practice-feedback" role="status"></p>
        <details><summary>Show hint</summary><p>${esc(task.hint)}</p></details>
        <details><summary>Show worked solution</summary><p>${esc(task.solution)}</p></details>
      </form>`;
    }
    return "";
  };
  const body=sections.map((section,index)=>`<section class="lesson-section" id="section-${index+1}" aria-labelledby="section-title-${index+1}"><div class="lesson-section-head"><span aria-hidden="true">${String(index+1).padStart(2,'0')}</span><h2 id="section-title-${index+1}">${esc(section.title)}</h2></div>${section.blocks.map(renderBlock).join('')}</section>`).join('');
  const media = video(lesson);
  const previous = view.topics[view.topics.findIndex(t => t.topic_id === lessonTopicId) - 1];
  main.innerHTML = `
    <article class="lesson">
      <div class="page-head lesson-heading"><a class="back-link" href="dashboard.html">← My learning path</a><span class="eyebrow">JAVA FOUNDATIONS · LESSON ${view.topics.findIndex(t=>t.topic_id===lessonTopicId)+1} OF ${view.topics.length}</span><div class="btn-row">${statusBadge(view.state(lessonTopicId))}
        ${prerequisites.length ? `<span class="hint">Builds on ${prerequisites.map(id => esc(view.title(id))).join(", ")}</span>` : ""}</div>
        <h1>${esc(topic.title)}</h1><p>${esc(topic.description)}</p><p class="lesson-time">About ${lesson.minutes||8} minutes</p></div>
      ${lesson.outcomes?.length ? `<section class="card lesson-objectives"><h2>By the end, you’ll be able to</h2>
        <ul class="outcome-list">${lesson.outcomes.map(item => `<li>${esc(item)}</li>`).join("")}</ul></section>` : ""}
      <nav class="lesson-outline" aria-label="In this lesson"><span>IN THIS LESSON</span>${sections.map((section,index)=>`<a href="#section-${index+1}">${esc(section.title)}</a>`).join('')}${lesson.sources?.length||media?'<a href="#lesson-resources">Resources</a>':''}</nav>
      <div class="lesson-reading">${body}</div>
      ${lesson.sources?.length||media?`<section class="card lesson-materials" id="lesson-resources"><h2>Lesson resources</h2>${lesson.sources?.length?`<div class="resource-links">${lesson.sources.map(source=>`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(source.title)}</span><small>Open reading ↗<span class="sr-only"> (opens in a new tab)</span></small></a>`).join('')}</div>`:''}${media?`<div class="lesson-video"><h3>Watch the explanation</h3>${media.youtube?`<iframe class="video-embed" loading="lazy" src="https://www.youtube-nocookie.com/embed/${media.youtube}" title="${esc(topic.title)} video" allowfullscreen></iframe>`:''}<a class="video-link" href="${esc(media.url)}" target="_blank" rel="noopener noreferrer">Open video ↗<span class="sr-only"> (opens in a new tab)</span></a></div>`:''}</section>`:''}
      ${view.canQuiz(lessonTopicId) ? `<section class="card lesson-check"><h2>Take the topic quiz</h2>
        <p>This is the scored check: five questions, with ${dashboard.mastery_threshold}% needed to demonstrate mastery. Lesson practice does not count toward your score. You can revisit the lesson and retry.</p>
        <a class="btn" href="${quizLink(lessonTopicId)}">Take the quiz →</a></section>` : !dashboard.student.diagnostic_completed
        ? `<section class="card lesson-check"><h2>Before the topic quiz</h2><p>Complete the baseline assessment first. You can still work through the lesson practice now.</p><a class="btn" href="diagnostic.html">Complete the baseline assessment</a></section>`
        : ""}
      <div class="lesson-nav">
        ${previous && view.canRead(previous.topic_id) ? `<a href="${lessonLink(previous.topic_id)}">← ${esc(previous.title)}</a>` : "<span></span>"}
        <a href="dashboard.html">Back to dashboard</a>
      </div>
    </article>`;
  main.querySelectorAll(".lesson-practice").forEach(form => {
    const task = practices[Number(form.dataset.practice)];
    const feedback = form.querySelector(".practice-feedback");
    form.addEventListener("change", () => { feedback.textContent = ""; });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const index = Number(new FormData(form).get("choice"));
      feedback.textContent = `${index === task.correct ? "Correct." : "Not quite."} ${task.choices[index].feedback}`;
    });
  });
});
