/* Placement exam (diagnostic) and final assessment (?kind=post).
   Same question set both times, so scores can be compared (plan §5.2). */
(async function () {
  const { $, $$, esc } = UI;
  const kind = UI.param("kind") === "post" ? "post" : "diagnostic";
  const label = kind === "post" ? "Final Assessment" : "Placement Exam";

  const { user, course, main } = await UI.mountShell({ role: "student", sidebar: false, narrow: true, context: label });

  if (kind === "post" && !user.diagnostic) { location.href = "diagnostic.html"; return; }

  const previous = user[kind];

  // The final assessment opens only after the whole course is finished.
  if (kind === "post" && !previous && !Adaptive.readyForPost(course, user)) {
    main.innerHTML = `
      <div class="page-head"><h1>${label}</h1></div>
      <div class="callout warn"><strong>Not unlocked yet.</strong> Finish every topic first, then come back.</div>
      <a class="btn secondary" href="dashboard.html">← Back to dashboard</a>`;
    return;
  }

  if (previous) {
    main.innerHTML = `
      <div class="page-head"><h1>${label}</h1></div>
      <div class="card">
        <p>You took the ${label.toLowerCase()} on ${UI.formatDate(previous.date)} and scored <strong>${previous.pct}%</strong>.</p>
        <div class="btn-row">
          <a class="btn" href="results.html?kind=${kind}">See results</a>
          <a class="btn secondary" href="dashboard.html">Back to dashboard</a>
        </div>
      </div>`;
    return;
  }

  const { sections } = await Api.getAssessment();
  const STEPS = 3;
  const perStep = Math.ceil(sections.length / STEPS);
  const steps = [];
  for (let i = 0; i < sections.length; i += perStep) steps.push(sections.slice(i, i + perStep));
  const total = sections.reduce((n, s) => n + s.questions.length, 0);

  let n = 0;
  main.innerHTML = `
    <div class="page-head">
      <p class="step-label" style="color:var(--accent);font-weight:600;margin-bottom:4px"></p>
      <h1>${label}</h1>
      <p>${kind === "post"
        ? "The same questions as your placement exam, so you can see how much you've improved."
        : "Answer what you can. Topics you already understand will be skipped in your learning path. It's fine to leave a question blank if you don't know it."}</p>
    </div>
    <div class="stepper" aria-hidden="true">${steps.map(() => "<span></span>").join("")}</div>
    <form id="exam" novalidate>
      ${steps.map((step, si) => `
        <div class="step" data-step="${si}" ${si ? "hidden" : ""}>
          ${step.map((sec) => sec.questions.map((q) => UI.renderQuestion(q, ++n)).join("")).join("")}
        </div>`).join("")}
      <div class="sticky-submit">
        <button type="button" class="btn secondary" id="back">← Back</button>
        <span class="answered-count" id="count"></span>
        <button type="button" class="btn" id="next">Next →</button>
      </div>
    </form>
    <p class="hint" style="text-align:center">Topics you fully understand will not appear in your course list.</p>`;

  const form = $("#exam");
  let current = 0;

  function update() {
    $$(".step", form).forEach((el, i) => { el.hidden = i !== current; });
    $$(".stepper span").forEach((el, i) => el.classList.toggle("done", i <= current));
    $(".step-label").textContent = `Step ${current + 1} of ${steps.length}`;
    $("#back").style.visibility = current === 0 ? "hidden" : "visible";
    $("#next").textContent = current === steps.length - 1 ? "Submit answers" : "Next →";
    $("#count").textContent = `${UI.countAnswered(form)} of ${total} answered`;
  }

  UI.wireOrderQuestions(form, update);
  form.addEventListener("change", update);

  $("#back").addEventListener("click", () => { current = Math.max(0, current - 1); update(); window.scrollTo(0, 0); });
  $("#next").addEventListener("click", async () => {
    if (current < steps.length - 1) { current += 1; update(); window.scrollTo(0, 0); return; }
    const answered = UI.countAnswered(form);
    if (answered < total && !confirm(`You've answered ${answered} of ${total} questions. Submit anyway?`)) return;
    $("#next").disabled = true;
    try {
      await Api.submitAssessment(kind, UI.collectAnswers(form));
      location.href = `results.html?kind=${kind}`;
    } catch (err) {
      $("#next").disabled = false;
      UI.toast(err.message);
    }
  });

  update();
})();
