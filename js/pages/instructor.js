(async()=>{
  const {esc,codeBlock,formatDate,statusBadge}=StudentUI,$=id=>document.getElementById(id);
  let busy=false,curriculum,report;
  const tab=new URLSearchParams(location.search).get('tab')||'comparison';
  function error(message){$('error').textContent=message;}
  async function action(task){if(busy)return;busy=true;$('error').textContent='';$('success').textContent='';const buttons=[...document.querySelectorAll('button')].filter(b=>!b.disabled);buttons.forEach(b=>b.disabled=true);try{await task();}catch(e){error(e.message);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}}
  const value=(n,suffix='')=>n===null||n===undefined?'—':`${n}${suffix}`;
  const option=(id,label,selected)=>`<option value="${esc(id)}"${selected?' selected':''}>${esc(label)}</option>`;
  const input=(id,label,v='',type='text')=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(v)}" required></div>`;
  const area=(id,label,v='',rows=4)=>`<div class="field"><label for="${id}">${label}</label><textarea id="${id}" rows="${rows}">${esc(v)}</textarea></div>`;
  $('signout').onclick=()=>action(()=>StudentApi.logout());
  $('publish').onclick=()=>action(async()=>{const result=await StudentApi.request('/admin/publish',{});$('version').textContent=`Published v${result.version}`;$('success').textContent=result.message;});
  async function load(){curriculum=await StudentApi.request('/admin/curriculum');$('version').textContent=`Published v${curriculum.version}`;}
  function renderComparison(version){
    const groups=report.groups.filter(g=>String(g.curriculum_version)===String(version));
    const row=(label,field,suffix='')=>`<tr><th scope="row">${label}</th>${['traditional','adaptive'].map(mode=>`<td>${value(groups.find(g=>g.learning_mode===mode)?.[field],suffix)}</td>`).join('')}</tr>`;
    $('comparison-detail').innerHTML=`<div class="grid cols-2"><section class="card"><h2>Study results · v${esc(version)}</h2><div class="table-wrap"><table><thead><tr><th>Metric</th><th>Traditional</th><th>Adaptive</th></tr></thead><tbody>${row('Enrolled','enrolled')}${row('Finished final','finished')}${row('Completion rate (all enrolled)','completion_rate','%')}${row('Paired placement/final records','paired')}${row('Mean placement score (paired)','mean_baseline','%')}${row('Mean final score (paired)','mean_final','%')}${row('Mean score change (paired)','mean_gain',' pp')}${row('Mean quiz attempts (all enrolled)','mean_quiz_attempts')}${row('Mean mastered topics (all enrolled)','mean_mastered')}${row('Mean placement credits (all enrolled)','mean_skipped')}${row('Mean estimated active time (all enrolled)','mean_active_minutes',' min')}${row('Mean elapsed placement-to-final (paired)','mean_elapsed_minutes',' min')}</tbody></table></div></section><section class="card"><h2>Final assessment completion</h2>${groups.map(g=>`<div class="chart-row ${g.learning_mode}"><span>${g.learning_mode==='adaptive'?'Adaptive':'Traditional'}</span><div class="progress"><span style="width:${g.completion_rate||0}%"></span></div><strong>${value(g.completion_rate,'%')}</strong></div>`).join('')}<p class="hint">Progress bars show completion, not evidence that one method teaches better. A dash means no qualifying data.</p><h3>Interpretation notes</h3><p>${esc(report.methodology)}</p></section></div>`;
  }
  async function comparison(){
    report=await StudentApi.request('/admin/comparison');$('title').textContent='Traditional vs. adaptive';
    $('content').innerHTML=`<div class="card"><div class="card-head"><h2>Compare like with like</h2><a class="btn secondary" href="/api/admin/comparison.csv">Export de-identified CSV</a></div><p>Use one curriculum version at a time. Assignment is self-selected for this preview; these are descriptive results, not a controlled experiment.</p><label for="version-filter">Curriculum version</label><select id="version-filter">${report.versions.map(v=>option(v,`Version ${v}`,v===curriculum.version)).join('')}</select></div><div id="comparison-detail"></div>`;
    $('version-filter').onchange=()=>renderComparison($('version-filter').value);renderComparison($('version-filter').value);
  }
  async function students(){
    report=await StudentApi.request('/admin/comparison');$('title').textContent='Student progress';
    $('content').innerHTML=`<section class="card"><h2>All enrolled test students</h2><p>Completion and mastery are separate. Traditional students can finish a step without meeting the mastery threshold.</p>${report.students.length?`<div class="table-wrap"><table><thead><tr><th>Student</th><th>Path</th><th>Course</th><th>Placement</th><th>Final</th><th>Mastered</th><th>Details</th></tr></thead><tbody>${report.students.map(s=>`<tr><td>${esc(s.name)} (#${s.student_id})</td><td>${esc(s.learning_mode)}</td><td>v${s.curriculum_version}</td><td>${value(s.baseline_score,'%')}</td><td>${value(s.final_score,'%')}</td><td>${s.mastered_topics}/${s.topic_count}</td><td><button class="btn secondary sm details" data-id="${s.student_id}">View</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">No students have enrolled yet. Create test accounts in a separate browser session to exercise both paths.</p>'}</section><section id="student-detail"></section>`;
    document.querySelectorAll('.details').forEach(b=>b.onclick=()=>action(async()=>{
      const id=Number(b.dataset.id),s=report.students.find(s=>s.student_id===id);
      const {attempts}=await StudentApi.request(`/students/${id}/attempts`);
      $('student-detail').innerHTML=`<div class="card"><h2>${esc(s.name)} · progress details</h2><p>${s.review_recommendations} distinct review recommendations · ${Math.round(s.active_seconds/60)} estimated active minutes</p><div class="table-wrap"><table><thead><tr><th>Topic</th><th>Mastery</th><th>Step completed</th><th>Placement credit</th><th>Best</th></tr></thead><tbody>${s.progress.map(p=>`<tr><td>Topic ${p.topic_id}</td><td>${statusBadge(p.state)}</td><td>${p.completed?'Yes':'No'}</td><td>${p.skipped?'Yes':'No'}</td><td>${value(p.best_score,'%')}</td></tr>`).join('')}</tbody></table></div><h3>Assessment history</h3>${attempts.map(a=>`<p>${esc(formatDate(a.created_at))} · ${esc(a.kind)}${a.topic_id?' · Topic '+a.topic_id:''} · ${a.score}%</p>`).join('')||'<p>No attempts yet.</p>'}</div>`;
    }));
  }
  function topicEditor(id){
    const t=curriculum.topics.find(t=>t.topic_id===id),lesson=t?.lesson||{};
    $('editor').innerHTML=`<form id="topic-form" class="card admin-form"><h2>${t?'Edit topic':'Add topic'}</h2>${input('topic-title','Title',t?.title||'')}${input('topic-description','Description',t?.description||'')}${input('topic-order','Fixed course order',t?.order||curriculum.topics.length+1,'number')}<div class="field"><label for="topic-prerequisites">Prerequisites (Command-click to select multiple)</label><select multiple id="topic-prerequisites">${curriculum.topics.filter(x=>x.topic_id!==id).map(x=>option(x.topic_id,x.title,t?.prerequisites.includes(x.topic_id))).join('')}</select></div>${area('topic-outcomes','Learning outcomes (one per line)',(lesson.outcomes||[]).join('\n'))}${area('topic-content','Lesson introduction',lesson.content||'')}${area('topic-example','Worked code example',(lesson.blocks||[]).filter(b=>b.code).map(b=>b.code).join('\n\n'),8)}${area('topic-explanation','Walkthrough and common mistakes',(lesson.blocks||[]).filter(b=>b.p||b.tip).map(b=>b.p||b.tip).filter(v=>v!==lesson.content).join('\n\n'),6)}<p class="hint">Saving preserves existing reference links. Changing outcomes requires matching question-bank updates before publishing.</p><button class="btn" type="submit">Save draft topic</button></form>`;
    $('topic-form').onsubmit=event=>{event.preventDefault();action(async()=>{
      const content=$('topic-content').value,example=$('topic-example').value,explanation=$('topic-explanation').value;
      const payload={title:$('topic-title').value,description:$('topic-description').value,order:Number($('topic-order').value),prerequisites:[...$('topic-prerequisites').selectedOptions].map(o=>Number(o.value)),lesson:{content,format:'plain_text',outcomes:$('topic-outcomes').value.split('\n').map(s=>s.trim()).filter(Boolean),sources:lesson.sources||[],blocks:[{p:content},...(example?[{h:'Read the code'},{code:example,label:'Example.java'}]:[]),...(explanation?[{h:'Walkthrough & common mistakes'},{p:explanation}]:[])]}};
      await StudentApi.request('/admin/topics'+(id?'/'+id:''),payload);await load();topics();$('success').textContent='Topic saved to draft. Students are unaffected until you publish a new course version.';
    });};
  }
  function topics(){
    $('title').textContent='Topics, lessons & prerequisites';
    $('content').innerHTML=`<div class="admin-editor"><aside class="admin-list"><button id="add-topic" class="btn">+ Add topic</button>${curriculum.topics.map(t=>`<button class="btn secondary edit-topic" data-id="${t.topic_id}">${t.order}. ${esc(t.title)}</button>`).join('')}</aside><section id="editor"><div class="card"><h2>A clear structure for every learner</h2><p>Select a topic to edit its lesson, outcomes, course order and prerequisite relationships.</p><p>Publishing validates the prerequisite graph, ordering, outcome mappings and assessment coverage. New topics require five quiz questions and two questions for each exam before publication.</p></div></section></div>`;
    $('add-topic').onclick=()=>topicEditor(null);document.querySelectorAll('.edit-topic').forEach(b=>b.onclick=()=>topicEditor(Number(b.dataset.id)));
  }
  function questionEditor(id){
    const q=curriculum.questions.find(q=>q.question_id===id);
    $('question-editor').innerHTML=`<form id="question-form" class="card admin-form"><h2>${q?'Edit question #'+q.question_id:'Add question'}</h2><div class="field"><label for="question-topic">Topic</label><select id="question-topic">${curriculum.topics.map(t=>option(t.topic_id,t.title,t.topic_id===q?.topic_id)).join('')}</select></div><div class="field"><label for="question-kind">Assessment</label><select id="question-kind">${['quiz','diagnostic','final'].map(k=>option(k,k,k===q?.assessment)).join('')}</select></div><div class="field"><label for="question-outcome">Learning outcome</label><select id="question-outcome"></select></div>${area('question-prompt','Question',q?.question||'')}${area('question-code','Code to trace (optional)',q?.code||'',6)}<div class="form-row">${'ABCD'.split('').map(k=>input('option-'+k,'Option '+k,q?.options[k]||'')).join('')}</div><div class="field"><label for="question-answer">Correct option (instructor only)</label><select id="question-answer">${'ABCD'.split('').map(k=>option(k,k,k===q?.answer)).join('')}</select></div><p class="hint">Answer keys are available only through authenticated instructor tools. Student question endpoints never return them.</p><button class="btn" type="submit">Save draft question</button></form>`;
    function outcomes(){const t=curriculum.topics.find(t=>t.topic_id===Number($('question-topic').value));$('question-outcome').innerHTML=t.lesson.outcomes.map(o=>option(o,o,o===q?.outcome)).join('');}
    $('question-topic').onchange=outcomes;outcomes();
    $('question-form').onsubmit=event=>{event.preventDefault();action(async()=>{
      const payload={topic_id:Number($('question-topic').value),assessment:$('question-kind').value,outcome:$('question-outcome').value,question:$('question-prompt').value,code:$('question-code').value,options:Object.fromEntries('ABCD'.split('').map(k=>[k,$('option-'+k).value])),answer:$('question-answer').value};
      await StudentApi.request('/admin/questions'+(id?'/'+id:''),payload);await load();questions();$('success').textContent='Question saved to draft.';
    });};
  }
  function questions(){
    $('title').textContent='Question bank';
    $('content').innerHTML=`<div class="admin-editor"><aside><button id="add-question" class="btn">+ Add question</button><div class="field"><label for="question-filter">Filter by topic</label><select id="question-filter">${curriculum.topics.map(t=>option(t.topic_id,t.title)).join('')}</select></div><div class="admin-list" id="question-list"></div></aside><section id="question-editor"><div class="card"><h2>Assess understanding, not memorized labels</h2><p>Separate placement and final questions support the same learning outcomes. Topic quizzes use five questions so exactly 80% can establish mastery.</p><p>Use code tracing, choosing a valid statement, or identifying a misconception. No student code is executed on the server.</p></div></section></div>`;
    function list(){const qs=curriculum.questions.filter(q=>q.topic_id===Number($('question-filter').value));$('question-list').innerHTML=qs.map(q=>`<button class="btn secondary edit-question" data-id="${q.question_id}">${esc(q.assessment)} · ${esc(q.question)}</button>`).join('');document.querySelectorAll('.edit-question').forEach(b=>b.onclick=()=>questionEditor(Number(b.dataset.id)));}
    $('question-filter').onchange=list;list();$('add-question').onclick=()=>questionEditor(null);
  }
  try{
    const {user}=await StudentApi.identity();
    if(!user){location.replace('index.html?instructor=1');return;}
    if(user.role!=='instructor'){$('content').innerHTML='<div class="card"><h2>Instructor access required</h2><p>Your student account cannot access instructor tools.</p><a class="btn" href="dashboard.html">Return to learning</a></div>';$('publish').hidden=true;return;}
    await load();document.querySelectorAll('.admin-nav a').forEach(a=>a.classList.toggle('active',a.getAttribute('href')===`?tab=${tab}`));
    if(tab==='topics')topics();else if(tab==='questions')questions();else if(tab==='students')await students();else await comparison();
  }catch(e){error(e.message);$('content').textContent='The instructor workspace could not load. Refresh to try again.';}
})();
