const quizTopicId=Number(StudentUI.param('topic'));
StudentUI.page({narrow:true,context:'Topic quiz',topicId:quizTopicId},async({main,dashboard,view,history})=>{
  const topic=view.byId.get(quizTopicId);
  if(!topic){main.innerHTML=StudentUI.message('That topic does not exist.');return;}
  if(!view.canQuiz(quizTopicId)){main.innerHTML=StudentUI.locked(topic,dashboard,view);return;}
  const assessment=await StudentApi.begin(dashboard.student,'quiz',quizTopicId),requestId=crypto.randomUUID();
  if(!assessment.questions.length){main.innerHTML=StudentUI.message('No quiz questions have been added for this topic.');return;}
  const previous=(await history()).filter(a=>a.kind==='quiz'&&a.topic_id===quizTopicId);
  Assessment.mount(main,{
    title:`${topic.title} quiz`,eyebrow:`CHECK YOUR UNDERSTANDING · ATTEMPT ${previous.length+1}`,
    description:`${dashboard.mastery_threshold}% demonstrates mastery. ${dashboard.student.learning_mode==='traditional'?'Completing this quiz advances your fixed sequence; you can retry to strengthen your understanding.':'If you need more practice, you can review the lesson and try again.'}`,
    questions:assessment.questions,topicTitle:view.title,backHref:StudentUI.lessonLink(quizTopicId),backLabel:'Back to lesson',
    send:answers=>StudentApi.submit(dashboard.student,`topics/${quizTopicId}/quiz`,answers,assessment.session_id,requestId)
  });
});
