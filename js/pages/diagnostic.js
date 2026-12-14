const finalExam = StudentUI.param('kind') === 'post';
const examLabel = finalExam ? 'Final assessment' : 'Baseline assessment';
document.title = `${examLabel} · OOP Adaptive Learning`;
StudentUI.page({narrow:true,context:examLabel},async({main,dashboard,view,history})=>{
  const {esc,attemptLink,formatDate}=StudentUI;
  if(finalExam&&!dashboard.final_unlocked){main.innerHTML=`<div class="page-head"><h1>${examLabel}</h1></div>${StudentUI.message('Complete your learning path before taking the final assessment.')}`;return;}
  async function showBaselineResult() {
    const recorded=(await history()).find(a=>a.kind==='diagnostic');
    main.innerHTML=`<div class="page-head"><span class="eyebrow">YOUR STARTING POINT</span><h1>Your baseline is complete</h1><p>Your starting result is recorded. From here, use module quizzes to demonstrate what you know.</p></div>
      <section class="card"><h2>Keep moving through your course</h2><p>${dashboard.student.learning_mode==='adaptive'?`Already familiar with an available module? Take its quiz first. A score of ${dashboard.mastery_threshold}% or higher satisfies that module so you can move on. Required foundations still apply.`:'Follow your course in order and use its quizzes to check your understanding.'}</p>
      <div class="btn-row"><a class="btn" href="dashboard.html">My learning path →</a>${recorded?`<a class="btn secondary" href="${attemptLink(recorded.attempt_id)}">View baseline results</a>`:''}</div></section>`;
  }
  if(!finalExam&&dashboard.student.diagnostic_completed){await showBaselineResult();return;}
  const kind=finalExam?'final':'diagnostic';
  let assessment;
  try {assessment=await StudentApi.begin(dashboard.student,kind);}
  catch(error){if(!finalExam&&error.code==='diagnostic_already_completed'){await showBaselineResult();return;}throw error;}
  const requestId=crypto.randomUUID();
  if(!assessment.questions.length){main.innerHTML=StudentUI.message('No assessment questions are available yet.');return;}
  const previous=(await history()).slice().reverse().find(a=>a.kind===kind);
  Assessment.mount(main,{
    title:examLabel,eyebrow:finalExam?'LOOK HOW FAR YOU’VE COME':'BEFORE THE COURSE',
    description:finalExam?'A fresh set of questions to see what you understand now.':
      `This one-time assessment measures what you know before the course. You’ll take a separate final assessment to see how your understanding changed. ${dashboard.student.learning_mode==='traditional' ? 'Your score does not change your lesson order.' : 'On the Adaptive path, you can earn credit for topics you already understand.'}`,
    note:previous?`<p class="hint">Last attempt (${esc(formatDate(previous.created_at))}): <a href="${attemptLink(previous.attempt_id)}">${previous.score}% · View results</a></p>`:'',
    questions:assessment.questions,topicTitle:view.title,backHref:'dashboard.html',backLabel:'My learning path',
    send:async answers=>{
      try {return await StudentApi.submit(dashboard.student,kind,answers,assessment.session_id,requestId);}
      catch(error){
        if(!finalExam&&error.code==='diagnostic_already_completed'){
          const recorded=(await history()).find(a=>a.kind==='diagnostic');
          if(recorded)return {attempt:recorded};
        }
        throw error;
      }
    }
  });
});
