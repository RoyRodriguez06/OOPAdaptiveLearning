const finalExam = StudentUI.param('kind') === 'post';
const examLabel = finalExam ? 'Final assessment' : 'Baseline assessment';
document.title = `${examLabel} · OOP Adaptive Learning`;
StudentUI.page({narrow:true,context:examLabel},async({main,dashboard,view,history})=>{
  const {esc,attemptLink,formatDate}=StudentUI;
  if(finalExam&&!dashboard.final_unlocked){main.innerHTML=`<div class="page-head"><h1>${examLabel}</h1></div>${StudentUI.message('Complete your learning path before taking the final assessment.')}`;return;}
  const kind=finalExam?'final':'diagnostic';
  const assessment=await StudentApi.begin(dashboard.student,kind),requestId=crypto.randomUUID();
  if(!assessment.questions.length){main.innerHTML=StudentUI.message('No assessment questions are available yet.');return;}
  const previous=(await history()).slice().reverse().find(a=>a.kind===kind);
  Assessment.mount(main,{
    title:examLabel,eyebrow:finalExam?'LOOK HOW FAR YOU’VE COME':'BEFORE THE COURSE',
    description:finalExam?'A fresh set of questions to see what you understand now.':
      `This measures what you know before the course. You’ll take a separate final assessment to see how your understanding changed. ${dashboard.student.learning_mode==='traditional' ? 'Your score does not change your lesson order.' : 'On the Adaptive path, you can earn credit for topics you already understand.'}`,
    note:previous?`<p class="hint">Last attempt (${esc(formatDate(previous.created_at))}): <a href="${attemptLink(previous.attempt_id)}">${previous.score}% · View results</a></p>`:'',
    questions:assessment.questions,topicTitle:view.title,backHref:'dashboard.html',backLabel:'My learning path',
    send:answers=>StudentApi.submit(dashboard.student,kind,answers,assessment.session_id,requestId)
  });
});
