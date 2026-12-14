const quizTopicId = Number(StudentUI.param("topic"));

StudentUI.page({ narrow: true, context: "Topic quiz", topicId: quizTopicId }, async ({ main, dashboard, view, history }) => {
  const { $, esc, lessonLink, locked, message } = StudentUI;
  const topic = view.byId.get(quizTopicId);
  if (!topic) { main.innerHTML = message("That topic does not exist."); return; }
  if (!view.canQuiz(quizTopicId)) { main.innerHTML = locked(topic, dashboard, view); return; }
  const assessment = await StudentApi.begin(dashboard.student, "quiz", quizTopicId);
  const { questions } = assessment;
  const requestId = crypto.randomUUID();
  if (!questions.length) { main.innerHTML = message("No quiz questions have been added for this topic."); return; }
  const previous = (await history()).filter(attempt => attempt.kind === "quiz" && attempt.topic_id === quizTopicId);
  main.innerHTML = `
    <div class="page-head"><p>Attempt ${previous.length + 1}</p><h1>${esc(topic.title)} quiz</h1>
      <p>${questions.length} code-reading and concept questions · ${dashboard.mastery_threshold}% establishes mastery. ${dashboard.student.learning_mode === "traditional" ? "Submitting completes this step in your fixed sequence; you may retry for mastery." : "Mastery unlocks dependent topics."}</p></div>
    <form id="quiz" novalidate>
      ${questions.map(Assessment.question).join("")}
      <p class="error-text" role="alert"></p>
      <div class="sticky-submit">
        <a class="btn secondary" href="${lessonLink(quizTopicId)}">← Lesson</a>
        <span class="answered-count" id="count" aria-live="polite"></span>
        <button type="submit" class="btn">Submit answers</button>
      </div>
    </form>`;
  Assessment.wire($("#quiz"), questions, answers => StudentApi.submit(dashboard.student, `topics/${quizTopicId}/quiz`, answers, assessment.session_id, requestId));
});
