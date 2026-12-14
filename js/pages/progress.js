StudentUI.page({active:'progress'},async({main,dashboard,view,history})=>{
  const {esc,formatDate,lessonLink,attemptLink,statusBadge,progressBar,prereqMap}=StudentUI;
  const attempts=await history(),quizzes=attempts.filter(a=>a.kind==='quiz');
  const latest=kind=>attempts.slice().reverse().find(a=>a.kind===kind);
  const placement=latest('diagnostic'),final=latest('final');
  const percent=view.topics.length?Math.round(100*view.mastered/view.topics.length):0;
  const score=a=>a?`${a.score}%`:'—';
  const label=a=>a.kind==='quiz'?view.title(a.topic_id):a.kind==='final'?'Final assessment':'Baseline assessment';
  main.innerHTML=`<div class="page-head"><span class="eyebrow">ONE STEP AT A TIME</span><h1>Your progress</h1><p>See what you’ve learned, where you’re headed, and how your understanding is changing.</p></div>
    <div class="grid cols-4 progress-stats">
      <div class="stat"><div class="label">Topics mastered</div><div class="value">${view.mastered} / ${view.topics.length}</div>${progressBar(percent)}</div>
      <div class="stat"><div class="label">Quiz attempts</div><div class="value">${quizzes.length}</div></div>
      <div class="stat"><div class="label">Baseline score</div><div class="value">${score(placement)}</div></div>
      <div class="stat"><div class="label">Final score</div><div class="value">${score(final)}</div></div>
    </div>
    ${StudentUI.recommendation(dashboard,view)}
    <section class="card skills-section"><div class="section-header"><h2>Skills across your course</h2><span class="hint">${dashboard.mastery_threshold}% to demonstrate mastery</span></div>
      <div class="skill-list">${view.topics.map(topic=>{
        const p=view.progress.get(topic.topic_id),count=quizzes.filter(a=>a.topic_id===topic.topic_id).length;
        const title=view.canRead(topic.topic_id)?`<a href="${lessonLink(topic.topic_id)}">${esc(topic.title)} →</a>`:esc(topic.title);
        return `<article class="skill-row"><div><h3>${title}</h3><div class="btn-row">${statusBadge(p.state)}${p.skipped?'<span class="hint">Mastered on the baseline assessment</span>':p.completed?'<span class="hint">Course step complete</span>':!p.unlocked?'<span class="hint">Required foundations first</span>':''}</div></div><dl class="skill-scores"><div><dt>Best score</dt><dd>${p.best_score==null?'—':`${p.best_score}%`}</dd></div><div><dt>Latest score</dt><dd>${p.latest_score==null?'—':`${p.latest_score}%`}</dd></div><div><dt>Quizzes</dt><dd>${count}</dd></div></dl></article>`;
      }).join('')}</div>
    </section>
    <details class="card course-relationships"><summary>How the topics connect</summary><p class="hint">Arrows connect each foundation to the ideas that build on it. Your learning path checks these requirements for you.</p>${prereqMap(view,dashboard.recommendation.topic_id)}</details>
    <section class="card"><h2>Assessment history</h2>${attempts.length?`<div class="history-list">${attempts.slice().reverse().map(a=>`<a class="history-row" href="${attemptLink(a.attempt_id)}"><div><strong>${esc(label(a))}</strong><time datetime="${esc(a.created_at)}">${esc(formatDate(a.created_at))}</time></div><span class="history-score">${a.score}%</span><span class="history-arrow" aria-hidden="true">→</span><span class="sr-only">View results</span></a>`).join('')}</div>`:'<p class="empty">Your assessment results will appear here when you complete the baseline assessment.</p>'}</section>`;
});
