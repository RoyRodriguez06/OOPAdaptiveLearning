const quizTopicId = Number(StudentUI.param("topic"));

StudentUI.page({ narrow: true, context: "Topic quiz", topicId: quizTopicId }, async ({ main, dashboard, view, history }) => {
  const { $, esc, lessonLink, locked, message } = StudentUI;
  const topic = view.byId.get(quizTopicId);
  if (!topic) { main.innerHTML = message("That topic does not exist."); return; }
  if (!view.canQuiz(quizTopicId)) { main.innerHTML = locked(topic, dashboard, view); return; }
  const { questions } = await StudentApi.request(`/topics/${quizTopicId}/quiz`);
  if (!questions.length) { main.innerHTML = message("No quiz questions have been added for this topic."); return; }
  const previous = (await history()).filter(attempt => attempt.kind === "quiz" && attempt.topic_id === quizTopicId);
  main.innerHTML = `
    <div class="page-head"><p>Attempt ${previous.length + 1}</p><h1>${esc(topic.title)} quiz</h1>
      <p>${questions.length} questions · You need ${dashboard.mastery_threshold}% to master this topic.</p></div>
    <form id="quiz" novalidate>
      ${questions.map(Assessment.question).join("")}
      <p class="error-text" role="alert"></p>
      <div class="sticky-submit">
        <a class="btn secondary" href="${lessonLink(quizTopicId)}">← Lesson</a>
        <span class="answered-count" id="count" aria-live="polite"></span>
        <button type="submit" class="btn">Submit answers</button>
      </div>
    </form>`;
  Assessment.wire($("#quiz"), questions, answers => StudentApi.submit(dashboard.student, `topics/${quizTopicId}/quiz`, answers));
});
