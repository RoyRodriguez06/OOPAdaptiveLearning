window.Assessment = (() => {
  function question(item, index) {
    const { esc } = StudentUI;
    return `<fieldset class="question">
      <legend class="sr-only">Question ${index + 1}</legend>
      <div class="qnum">Question ${index + 1}</div>
      <div class="prompt">${esc(item.question)}</div>${item.code ? StudentUI.codeBlock(item.code, "Trace the code") : ""}
      <div class="options">${Object.entries(item.options).map(([key, label]) =>
        `<label class="option"><input type="radio" name="${item.question_id}" value="${esc(key)}">
        <span>${esc(label)}</span></label>`).join("")}</div>
    </fieldset>`;
  }

  function wire(form, questions, send) {
    const submit = form.querySelector('[type="submit"]');
    const count = form.querySelector("#count");
    const error = form.querySelector("[role=alert]");
    let busy = false;
    const selected = () => Object.fromEntries(new FormData(form));
    const update = () => {
      count.textContent = `${Object.keys(selected()).length} of ${questions.length} answered`;
    };
    form.addEventListener("change", update);
    update();
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      const answers = selected();
      if (Object.keys(answers).length !== questions.length) {
        error.textContent = "Answer every question before submitting.";
        return;
      }
      busy = true;
      const label = submit.textContent;
      submit.disabled = true;
      submit.textContent = "Saving…";
      error.textContent = "";
      try {
        const { attempt } = await send(answers);
        location.href = `results.html?attempt=${attempt.attempt_id}`;
      } catch (failure) {
        error.textContent = `${failure.message} Check your attempt history before resubmitting if the connection dropped.`;
        busy = false;
        submit.disabled = false;
        submit.textContent = label;
      }
    });
  }

  return { question, wire };
})();
