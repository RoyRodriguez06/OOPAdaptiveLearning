const finalExam = StudentUI.param("kind") === "post";
const examLabel = finalExam ? "Final Assessment" : "Placement Exam";

StudentUI.page({ narrow: true, context: examLabel }, async ({ main, dashboard, view, history }) => {
  const { $, esc, attemptLink, formatDate } = StudentUI;
  if (finalExam && !dashboard.final_unlocked) {
    main.innerHTML = `<div class="page-head"><h1>${examLabel}</h1></div>
      ${StudentUI.message("Complete your learning path before taking the final assessment.")}`;
    return;
  }
  const assessment = await StudentApi.begin(dashboard.student, finalExam ? "final" : "diagnostic");
  const { questions } = assessment;
  const requestId = crypto.randomUUID();
  if (!questions.length) { main.innerHTML = StudentUI.message("No assessment questions are available yet."); return; }
  const kind = finalExam ? "final" : "diagnostic";
  const previous = (await history()).slice().reverse().find(attempt => attempt.kind === kind);
  const groups = new Map();
  for (const item of questions) {
    if (!groups.has(item.topic_id)) groups.set(item.topic_id, []);
    groups.get(item.topic_id).push(item);
  }
  const sections = Array.from(groups.entries());
  const perStep = Math.ceil(sections.length / 3);
  const steps = [];
  for (let index = 0; index < sections.length; index += perStep) steps.push(sections.slice(index, index + perStep));

  let number = 0;
  main.innerHTML = `
    <div class="page-head"><p class="step-label" aria-live="polite"></p><h1>${examLabel}</h1>
      <p>${finalExam ? "Compare this result with your placement exam." : "Complete every question to find your starting point."}</p></div>
    ${previous ? `<p class="hint">Last attempt (${esc(formatDate(previous.created_at))}): <a href="${attemptLink(previous.attempt_id)}">${previous.score}% · View results</a></p>` : ""}
    <div class="stepper" aria-hidden="true">${steps.map(() => "<span></span>").join("")}</div>
    <form id="exam" novalidate>
      ${steps.map((step, index) => `<div class="step"${index ? " hidden" : ""}>${step.map(([topicId, items]) =>
        `<h2>${esc(view.title(topicId))}</h2>${items.map(item => Assessment.question(item, number++)).join("")}`).join("")}</div>`).join("")}
      <p class="error-text" role="alert"></p>
      <div class="sticky-submit">
        <button type="button" class="btn secondary" id="back">← Back</button>
        <span class="answered-count" id="count" aria-live="polite"></span>
        <button type="button" class="btn" id="next">Next →</button>
        <button type="submit" class="btn" hidden>Submit answers</button>
      </div>
    </form>`;
  const form = $("#exam");
  const panes = [...form.querySelectorAll(".step")];
  const indicators = [...main.querySelectorAll(".stepper span")];
  const back = $("#back");
  const next = $("#next");
  const submit = form.querySelector('[type="submit"]');
  let current = 0;
  function updateStep() {
    panes.forEach((pane, index) => { pane.hidden = index !== current; });
    indicators.forEach((indicator, index) => indicator.classList.toggle("done", index <= current));
    $(".step-label").textContent = `Step ${current + 1} of ${steps.length}`;
    back.hidden = current === 0;
    next.hidden = current === steps.length - 1;
    submit.hidden = !next.hidden;
  }
  function move(delta) {
    if (delta > 0) {
      const unanswered = [...panes[current].querySelectorAll('fieldset')].some(field => !field.querySelector('input:checked'));
      if (unanswered) { form.querySelector('[role=alert]').textContent = 'Answer each question on this step before continuing.'; return; }
    }
    form.querySelector('[role=alert]').textContent = '';
    current += delta;
    updateStep();
    main.scrollIntoView();
  }
  back.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  form.addEventListener("submit", event => {
    if (current !== steps.length - 1) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  });
  updateStep();
  Assessment.wire(form, questions, answers => StudentApi.submit(dashboard.student, kind, answers, assessment.session_id, requestId));
});
