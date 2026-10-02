/* Topic Quiz Page. Time on page is recorded for the evaluation (plan §5.2). */
(async function () {
  const { $, esc } = UI;
  const topicId = UI.param("topic");
  const { user, course, main } = await UI.mountShell({ role: "student", activeTopic: topicId, narrow: true, context: "Topic quiz" });

  let quiz;
  try {
    quiz = await Api.getQuiz(topicId);
  } catch (err) {
    main.innerHTML = `<div class="card empty"><p>That topic doesn't exist.</p><a class="btn" href="dashboard.html">Back to dashboard</a></div>`;
    return;
  }

  if (!Adaptive.isUnlocked(course, user, topicId) && !Adaptive.isMastered(user, topicId)) {
    location.href = `lesson.html?topic=${encodeURIComponent(topicId)}`;
    return;
  }

  const { topic, questions, threshold } = quiz;
  const state = Adaptive.stateOf(user, topicId);
  const attemptNo = ((state && state.attempts.length) || 0) + 1;

  if (!questions.length) {
    main.innerHTML = `<div class="page-head"><h1>${esc(topic.title)} quiz</h1></div>
      <div class="card empty">No questions have been added for this topic yet.</div>`;
    return;
  }

  main.innerHTML = `
    <div class="page-head">
      <p style="color:var(--accent);font-weight:600;margin-bottom:4px">Attempt ${attemptNo}</p>
      <h1>${esc(topic.title)} quiz</h1>
      <p>${questions.length} questions · You need ${threshold}% to master this topic.</p>
    </div>
    <form id="quiz" novalidate>
      ${questions.map((q, i) => UI.renderQuestion(q, i + 1)).join("")}
      <div class="sticky-submit">
        <a class="btn secondary" href="lesson.html?topic=${encodeURIComponent(topicId)}">← Lesson</a>
        <span class="answered-count" id="count"></span>
        <button type="submit" class="btn" id="submit">Submit</button>
      </div>
    </form>`;

  const form = $("#quiz");
  const started = Date.now();
  const update = () => { $("#count").textContent = `${UI.countAnswered(form)} of ${questions.length} answered`; };
  UI.wireOrderQuestions(form, update);
  form.addEventListener("change", update);
  update();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const answered = UI.countAnswered(form);
    if (answered < questions.length && !confirm(`You've answered ${answered} of ${questions.length}. Submit anyway?`)) return;
    $("#submit").disabled = true;
    try {
      await Api.submitQuiz(topicId, UI.collectAnswers(form), (Date.now() - started) / 1000);
      location.href = "results.html";
    } catch (err) {
      $("#submit").disabled = false;
      UI.toast(err.message);
    }
  });
})();
