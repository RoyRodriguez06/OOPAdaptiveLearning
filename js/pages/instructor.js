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
  $('publish').onclick=()=>action(async()=>{const result=await StudentApi.request('/admin/publish',{});await load();$('success').textContent='Course updates published.';});
  async function load(){curriculum=await StudentApi.request('/admin/curriculum');$('version').textContent='Published course';}
  function renderComparison(version){
    const groups=report.groups.filter(g=>String(g.curriculum_version)===String(version));
    const row=(label,field,suffix='')=>`<tr><th scope="row">${label}</th>${['traditional','adaptive'].map(mode=>`<td>${value(groups.find(g=>g.learning_mode===mode)?.[field],suffix)}</td>`).join('')}</tr>`;
    $('comparison-detail').innerHTML=`<div class="grid cols-2">
      <section class="card"><h2>All enrolled students</h2>
        <div class="table-wrap"><table><thead><tr><th>Metric</th><th>Traditional</th><th>Adaptive</th></tr></thead><tbody>
          ${row('Students enrolled','enrolled')}
          ${row('Completed the final assessment','finished')}
          ${row('Completion rate','completion_rate','%')}
          ${row('Average quiz attempts','mean_quiz_attempts')}
          ${row('Average topics mastered','mean_mastered')}
          ${row('Average topics skipped after placement','mean_skipped')}
          ${row('Average active time','mean_active_minutes',' min')}
        </tbody></table></div>
        <p class="hint">Active time is estimated from student activity. A dash means no data is available yet.</p>
      </section>
      <section class="card"><h2>Score comparison</h2>
        <p>These averages include only students who completed both the placement exam and the final assessment. Each student’s first final score counts.</p>
        <div class="table-wrap"><table><thead><tr><th>Metric</th><th>Traditional</th><th>Adaptive</th></tr></thead><tbody>
          ${row('Students who completed both exams','paired')}
          ${row('Average placement score','mean_baseline','%')}
          ${row('Average final score','mean_final','%')}
          ${row('Average score change','mean_gain',' points')}
          ${row('Average time between exams','mean_elapsed_minutes',' min')}
        </tbody></table></div>
        <p class="hint">A rise from 60% to 80% is a gain of 20 percentage points. Time between exams includes breaks.</p>
      </section>
    </div>
    <section class="card"><h2>Final assessment completion</h2>
      ${groups.map(g=>`<div class="chart-row ${g.learning_mode}"><span>${g.learning_mode==='adaptive'?'Adaptive':'Traditional'}</span><div class="progress"><span style="width:${g.completion_rate||0}%"></span></div><strong>${value(g.completion_rate,'%')}</strong></div>`).join('')}
    </section>`;

  }
  async function comparison(){
    report=await StudentApi.request('/admin/comparison');$('title').textContent='Traditional vs. adaptive';
    $('content').innerHTML=`<div class="card"><div class="card-head"><h2>Learning paths</h2><a class="btn secondary" href="/api/admin/comparison.csv">Export results</a></div><p>Students chose their own learning path. Differences in scores alone can’t tell us which approach caused better results.</p><div${report.versions.length<2?' hidden':''}><label for="version-filter">Course group</label><select id="version-filter">${report.versions.map((v,i)=>option(v,v===curriculum.version?'Current course':`Earlier course group ${i+1}`,v===curriculum.version)).join('')}</select></div></div><div id="comparison-detail"></div>`;
    $('version-filter').onchange=()=>renderComparison($('version-filter').value);renderComparison($('version-filter').value);
  }
  async function students(){
    report=await StudentApi.request('/admin/comparison');$('title').textContent='Student progress';
    $('content').innerHTML=`<section class="card"><h2>Enrolled students</h2><p>Completion and mastery are separate. Traditional students can finish a step without meeting the mastery threshold.</p>${report.students.length?`<div class="table-wrap"><table><thead><tr><th>Student</th><th>Path</th><th>Baseline</th><th>Final</th><th>Mastered</th><th>Details</th></tr></thead><tbody>${report.students.map(s=>`<tr><td>${esc(s.name)} (#${s.student_id})</td><td>${esc(s.learning_mode)}</td><td>${value(s.baseline_score,'%')}</td><td>${value(s.final_score,'%')}</td><td>${s.mastered_topics}/${s.topic_count}</td><td><button class="btn secondary sm details" data-id="${s.student_id}">View</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">No students have enrolled yet. Their progress will appear here once they join the course.</p>'}</section><section id="student-detail"></section>`;
    document.querySelectorAll('.details').forEach(b=>b.onclick=()=>action(async()=>{
      const id=Number(b.dataset.id),s=report.students.find(s=>s.student_id===id);
      const {attempts}=await StudentApi.request(`/students/${id}/attempts`);
      $('student-detail').innerHTML=`<div class="card"><h2>${esc(s.name)} · progress details</h2><p>${s.review_recommendations} distinct review recommendations · ${Math.round(s.active_seconds/60)} estimated active minutes</p><div class="table-wrap"><table><thead><tr><th>Topic</th><th>Mastery</th><th>Step completed</th><th>Baseline credit</th><th>Best</th></tr></thead><tbody>${s.progress.map(p=>`<tr><td>Topic ${p.topic_id}</td><td>${statusBadge(p.state)}</td><td>${p.completed?'Yes':'No'}</td><td>${p.skipped?'Yes':'No'}</td><td>${value(p.best_score,'%')}</td></tr>`).join('')}</tbody></table></div><h3>Assessment history</h3>${attempts.map(a=>`<p>${esc(formatDate(a.created_at))} · ${esc(a.kind==='diagnostic'?'Baseline assessment':a.kind==='final'?'Final assessment':'Topic quiz')}${a.topic_id?' · Topic '+a.topic_id:''} · ${a.score}%</p>`).join('')||'<p>No attempts yet.</p>'}</div>`;
    }));
  }
  function topicEditor(id){
    const t=curriculum.topics.find(t=>t.topic_id===id),lesson=t?.lesson||{};
    const blocks=structuredClone(lesson.blocks||[{h:'The idea'},{p:''},{h:'Read the code'},{code:'',label:'Example.java'}]);
    const labels={h:'Section heading',p:'Explanation',code:'Java example',label:'Example label',tip:'Helpful note',list:'Bullet points (one per line)',output:'Expected output',practice:'Ungraded practice (JSON)'};
    $('editor').innerHTML=`<form id="topic-form" class="card admin-form"><h2>${t?'Edit topic':'Add topic'}</h2>
      ${input('topic-title','Title',t?.title||'')}${input('topic-description','Description',t?.description||'')}
      <div class="form-row">${input('topic-order','Course order',t?.order||curriculum.topics.length+1,'number')}${input('topic-minutes','Estimated lesson minutes',lesson.minutes||8,'number')}</div>
      <fieldset class="prerequisite-choices"><legend>Required foundations</legend><p class="hint">Select the topics students need to master first in the adaptive path.</p>${curriculum.topics.filter(x=>x.topic_id!==id).map(x=>`<label class="checkbox"><input type="checkbox" name="prerequisite" value="${x.topic_id}"${t?.prerequisites.includes(x.topic_id)?' checked':''}>${esc(x.title)}</label>`).join('')}</fieldset>
      ${area('topic-outcomes','Learning outcomes (one per line)',(lesson.outcomes||[]).join('\n'))}
      ${area('topic-content','Lesson introduction',lesson.content||'')}
      <h3>Lesson resources</h3><p class="hint">Link to the assigned reading and an optional video for this topic.</p>
      ${area('topic-sources','Reading links (one title | URL per line)',(lesson.sources||[]).map(s=>`${s.title} | ${s.url}`).join('\n'),3)}
      <div class="field"><label for="topic-video">Video link (optional)</label><input id="topic-video" type="url" value="${esc(lesson.video_url||'')}" placeholder="https://…"></div>
      <details class="lesson-block-editor"><summary>Edit guided lesson</summary><p class="hint">Practice JSON uses prompt, optional code, choices (text and feedback), correct (zero-based index), hint and solution.</p><div id="lesson-blocks"></div><button type="button" class="btn secondary sm" id="add-section">+ Add a section</button></details>
      <p class="hint">Changing outcomes requires matching question-bank updates before publishing.</p><button class="btn" type="submit">Save topic changes</button></form>`;
    function renderBlocks(){
      $('lesson-blocks').innerHTML=blocks.map((block,index)=>`<div class="lesson-block-fields">${Object.entries(block).map(([key,v])=>area(`block-${index}-${key}`,labels[key]||key,key==='practice'?JSON.stringify(v,null,2):Array.isArray(v)?v.join('\n'):v,['practice','code'].includes(key)?8:3)).join('')}</div>`).join('');
    }
    function collectBlocks(){return blocks.map((block,index)=>Object.fromEntries(Object.keys(block).map(key=>{
      const value=$(`block-${index}-${key}`).value;
      if(key==='practice'){
        try{return [key,JSON.parse(value)];}
        catch{throw Error(`Practice block ${index+1} must contain valid JSON.`);}
      }
      return [key,key==='list'?value.split('\n').map(v=>v.trim()).filter(Boolean):value];
    })));}
    renderBlocks();
    $('add-section').onclick=()=>action(()=>{const saved=collectBlocks();blocks.splice(0,blocks.length,...saved,{h:'New section'},{p:''});renderBlocks();$('lesson-blocks').lastElementChild.querySelector('textarea').focus();});
    $('topic-form').onsubmit=event=>{event.preventDefault();action(async()=>{
      const sources=$('topic-sources').value.split('\n').filter(s=>s.trim()).map(line=>{const divider=line.indexOf('|');if(divider<1)throw Error('Give each reading link a title and URL, separated by |.');return {title:line.slice(0,divider).trim(),url:line.slice(divider+1).trim()};});
      const payload={title:$('topic-title').value,description:$('topic-description').value,order:Number($('topic-order').value),prerequisites:[...document.querySelectorAll('[name=prerequisite]:checked')].map(o=>Number(o.value)),
        lesson:{content:$('topic-content').value,format:'plain_text',outcomes:$('topic-outcomes').value.split('\n').map(s=>s.trim()).filter(Boolean),sources,video_url:$('topic-video').value.trim(),minutes:Number($('topic-minutes').value),blocks:collectBlocks().filter(b=>'practice' in b||Object.entries(b).some(([k,v])=>k!=='label'&&(Array.isArray(v)?v.length:String(v).trim())))}};
      await StudentApi.request('/admin/topics'+(id?'/'+id:''),payload);await load();topics();$('success').textContent='Topic changes saved. Publish to make them available to new learners.';
    });};
  }
  function topics(){
    $('title').textContent='Topics, lessons & prerequisites';
    $('content').innerHTML=`<div class="admin-editor"><aside class="admin-list"><button id="add-topic" class="btn">+ Add topic</button>${curriculum.topics.map(t=>`<button class="btn secondary edit-topic" data-id="${t.topic_id}">${t.order}. ${esc(t.title)}</button>`).join('')}</aside><section id="editor"><div class="card"><h2>A clear structure for every learner</h2><p>Select a topic to edit its lesson, outcomes, course order and prerequisite relationships.</p><p>Publishing validates the prerequisite graph, ordering, outcome mappings and assessment coverage. New topics require five quiz questions and two questions for each exam before publication.</p></div></section></div>`;
    $('add-topic').onclick=()=>topicEditor(null);document.querySelectorAll('.edit-topic').forEach(b=>b.onclick=()=>topicEditor(Number(b.dataset.id)));
  }
  function questionEditor(id){
    const q=curriculum.questions.find(q=>q.question_id===id);
    $('question-editor').innerHTML=`<form id="question-form" class="card admin-form"><h2>${q?'Edit question #'+q.question_id:'Add question'}</h2><div class="field"><label for="question-topic">Topic</label><select id="question-topic">${curriculum.topics.map(t=>option(t.topic_id,t.title,t.topic_id===q?.topic_id)).join('')}</select></div><div class="field"><label for="question-kind">Assessment</label><select id="question-kind">${['quiz','diagnostic','final'].map(k=>option(k,k==='diagnostic'?'Baseline assessment':k==='final'?'Final assessment':'Topic quiz',k===q?.assessment)).join('')}</select></div><div class="field"><label for="question-outcome">Learning outcome</label><select id="question-outcome"></select></div>${area('question-prompt','Question',q?.question||'')}${area('question-code','Code to trace (optional)',q?.code||'',6)}<div class="form-row">${'ABCD'.split('').map(k=>input('option-'+k,'Option '+k,q?.options[k]||'')).join('')}</div><div class="field"><label for="question-answer">Correct option (instructor only)</label><select id="question-answer">${'ABCD'.split('').map(k=>option(k,k,k===q?.answer)).join('')}</select></div><p class="hint">Students do not see the correct option before or after submitting. Check that the chosen option is unambiguous and matches the learning outcome.</p><button class="btn" type="submit">Save question changes</button></form>`;
    function outcomes(){const t=curriculum.topics.find(t=>t.topic_id===Number($('question-topic').value));$('question-outcome').innerHTML=t.lesson.outcomes.map(o=>option(o,o,o===q?.outcome)).join('');}
    $('question-topic').onchange=outcomes;outcomes();
    $('question-form').onsubmit=event=>{event.preventDefault();action(async()=>{
      const payload={topic_id:Number($('question-topic').value),assessment:$('question-kind').value,outcome:$('question-outcome').value,question:$('question-prompt').value,code:$('question-code').value,options:Object.fromEntries('ABCD'.split('').map(k=>[k,$('option-'+k).value])),answer:$('question-answer').value};
      await StudentApi.request('/admin/questions'+(id?'/'+id:''),payload);await load();questions();$('success').textContent='Question changes saved. Publish to make them available to new learners.';
    });};
  }
  function questions(){
    $('title').textContent='Question bank';
    $('content').innerHTML=`<div class="admin-editor"><aside><button id="add-question" class="btn">+ Add question</button><div class="field"><label for="question-filter">Filter by topic</label><select id="question-filter">${curriculum.topics.map(t=>option(t.topic_id,t.title)).join('')}</select></div><div class="admin-list" id="question-list"></div></aside><section id="question-editor"><div class="card"><h2>Assess understanding, not memorized labels</h2><p>Separate baseline and final questions support the same learning outcomes. Topic quizzes use five questions so exactly 80% can establish mastery.</p><p>Use code tracing, choosing a valid statement, or identifying a misconception. Keep each question focused on one learning outcome.</p></div></section></div>`;
    function list(){const qs=curriculum.questions.filter(q=>q.topic_id===Number($('question-filter').value));$('question-list').innerHTML=qs.map(q=>`<button class="btn secondary edit-question" data-id="${q.question_id}">${esc(q.assessment==='diagnostic'?'Baseline assessment':q.assessment==='final'?'Final assessment':'Topic quiz')} · ${esc(q.question)}</button>`).join('');document.querySelectorAll('.edit-question').forEach(b=>b.onclick=()=>questionEditor(Number(b.dataset.id)));}
    $('question-filter').onchange=list;list();$('add-question').onclick=()=>questionEditor(null);
  }
  try{
    const {user}=await StudentApi.identity();
    if(!user){location.replace('index.html?instructor=1');return;}
    if(user.role!=='instructor'){$('content').innerHTML='<div class="card"><h2>Instructor access required</h2><p>Your student account cannot access instructor tools.</p><a class="btn" href="dashboard.html">Return to learning</a></div>';$('publish').hidden=true;return;}
    await load();document.querySelectorAll('.admin-nav a').forEach(a=>{const active=a.getAttribute('href')===`?tab=${tab}`;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');});
    if(tab==='topics')topics();else if(tab==='questions')questions();else if(tab==='students')await students();else await comparison();
  }catch(e){error(e.message);$('content').textContent='The instructor workspace could not load. Refresh to try again.';}
})();
