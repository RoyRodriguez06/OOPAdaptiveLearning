/* Manage Question Bank Page. */
(async function () {
  const { $, $$, esc } = UI;
  const { main } = await UI.mountShell({ role: "admin", active: "questions", context: "Instructor" });
  const course = await Api.getCourse();
  const topics = Adaptive.sortedTopics(course);
  const title = (id) => (Adaptive.topicById(course, id) || { title: id }).title;
  let filter = UI.param("topic") || "all";
  let questions = [];

  main.innerHTML = `
    <div class="page-head" style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
      <div><h1>Question bank</h1><p>Quiz questions for each topic. Questions marked “Placement” also appear on the placement exam and final assessment.</p></div>
      <button class="btn" id="add">+ Add question</button>
    </div>
    <div class="toolbar">
      <label for="filter" class="sr-only">Filter by topic</label>
      <select id="filter"><option value="all">All topics</option>${topics.map((t) => `<option value="${t.id}" ${t.id === filter ? "selected" : ""}>${esc(t.title)}</option>`).join("")}</select>
      <input id="search" type="search" placeholder="Search questions" aria-label="Search questions">
      <span class="spacer"></span><span class="hint" id="count"></span>
    </div>
    <div id="list"></div>

    <dialog id="dlg">
      <form method="dialog" id="form">
        <div class="dialog-head"><h2 id="dlg-title">Question</h2><button class="close-x" value="cancel" formnovalidate aria-label="Close">×</button></div>
        <input type="hidden" id="id">
        <div class="form-row">
          <div class="field"><label for="q-topic">Topic</label><select id="q-topic">${topics.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join("")}</select></div>
          <div class="field"><label for="q-type">Type</label><select id="q-type"><option value="mcq">Multiple choice</option><option value="order">Order the lines (drag &amp; drop)</option></select></div>
        </div>
        <div class="field"><label for="q-prompt">Question</label><textarea id="q-prompt" style="min-height:60px"></textarea></div>
        <div class="field"><label for="q-code">Code snippet (optional)</label><textarea id="q-code" class="mono"></textarea></div>
        <div id="mcq-fields">
          <label>Answer options: select the correct one</label>
          <div id="opts" style="display:grid;gap:8px;margin-bottom:16px"></div>
        </div>
        <div id="order-fields" class="field" hidden>
          <label for="q-lines">Lines in the correct order (one per line)</label>
          <textarea id="q-lines" class="mono" style="min-height:140px"></textarea>
          <div class="hint">Students see these shuffled and drag them back into this order.</div>
        </div>
        <div class="field"><label for="q-explain">Explanation shown after answering</label><textarea id="q-explain" style="min-height:60px"></textarea></div>
        <label class="checkbox" style="margin-bottom:12px"><input type="checkbox" id="q-diag"> Use on placement exam / final assessment</label>
        <p class="error-text" id="err"></p>
        <div class="dialog-foot"><button class="btn secondary" value="cancel" formnovalidate>Cancel</button><button class="btn" value="default">Save</button></div>
      </form>
    </dialog>`;

  const dlg = $("#dlg");

  function optionRow(text, checked, i) {
    return `<div class="btn-row" style="flex-wrap:nowrap">
      <input type="radio" name="correct" value="${i}" ${checked ? "checked" : ""} aria-label="Option ${i + 1} is correct" style="accent-color:var(--accent);width:18px;height:18px">
      <input type="text" class="opt" value="${esc(text)}" placeholder="Option ${i + 1}">
    </div>`;
  }

  function setType(type) {
    $("#q-type").value = type;
    $("#mcq-fields").hidden = type !== "mcq";
    $("#order-fields").hidden = type !== "order";
  }

  async function render() {
    questions = await Api.listQuestions();
    const q = $("#search").value.trim().toLowerCase();
    const shown = questions.filter((x) => (filter === "all" || x.topicId === filter) && (!q || x.prompt.toLowerCase().includes(q)));
    $("#count").textContent = `${shown.length} question${shown.length === 1 ? "" : "s"}`;
    $("#list").innerHTML = shown.length ? shown.map((x) => `
      <div class="card" style="padding:16px">
        <div class="card-head" style="margin-bottom:8px">
          <div class="btn-row">
            <span class="badge">${esc(title(x.topicId))}</span>
            <span class="badge">${x.type === "order" ? "Order lines" : "Multiple choice"}</span>
            ${x.diagnostic ? '<span class="badge accent">Placement</span>' : ""}
          </div>
          <div class="actions" style="display:flex;gap:6px">
            <button class="btn secondary sm" data-edit="${x.id}">Edit</button>
            <button class="btn danger sm" data-del="${x.id}">Delete</button>
          </div>
        </div>
        <div style="font-weight:600;margin-bottom:6px">${esc(x.prompt)}</div>
        ${x.code ? UI.codeBlock(x.code) : ""}
        ${x.type === "order"
          ? `<div class="hint">${x.lines.length} lines</div>`
          : `<div class="hint">Answer: <span style="color:var(--success)">${esc(x.options[x.answer])}</span></div>`}
      </div>`).join("") : '<div class="card empty">No questions match.</div>';
  }

  function open(q) {
    $("#dlg-title").textContent = q ? "Edit question" : "Add question";
    $("#id").value = q ? q.id : "";
    $("#q-topic").value = q ? q.topicId : (filter !== "all" ? filter : topics[0] && topics[0].id);
    setType(q ? q.type : "mcq");
    $("#q-prompt").value = q ? q.prompt : "";
    $("#q-code").value = q ? q.code || "" : "";
    const options = q && q.type === "mcq" ? q.options.concat(["", "", "", ""]).slice(0, Math.max(4, q.options.length)) : ["", "", "", ""];
    $("#opts").innerHTML = options.map((o, i) => optionRow(o, q && q.type === "mcq" ? q.answer === i : i === 0, i)).join("");
    $("#q-lines").value = q && q.type === "order" ? q.lines.join("\n") : "";
    $("#q-explain").value = q ? q.explanation || "" : "";
    $("#q-diag").checked = q ? !!q.diagnostic : false;
    $("#err").textContent = "";
    dlg.showModal();
    $("#q-prompt").focus();
  }

  $("#add").addEventListener("click", () => open(null));
  $("#q-type").addEventListener("change", (e) => setType(e.target.value));
  $("#filter").addEventListener("change", (e) => { filter = e.target.value; render(); });
  $("#search").addEventListener("input", render);

  $("#list").addEventListener("click", async (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) open(questions.find((q) => q.id === edit.dataset.edit));
    if (del && confirm("Delete this question?")) {
      await Api.deleteQuestion(del.dataset.del);
      UI.toast("Question deleted");
      render();
    }
  });

  $("#form").addEventListener("submit", async (e) => {
    if (e.submitter && e.submitter.value === "cancel") return;
    e.preventDefault();
    const type = $("#q-type").value;
    const q = {
      id: $("#id").value || null, topicId: $("#q-topic").value, type,
      prompt: $("#q-prompt").value, code: $("#q-code").value,
      explanation: $("#q-explain").value, diagnostic: $("#q-diag").checked,
    };
    if (type === "order") {
      q.lines = $("#q-lines").value.split("\n").filter((l) => l.trim());
    } else {
      // Keep non-empty options and remap the correct answer index.
      const raw = $$(".opt", dlg).map((i) => i.value.trim());
      const picked = Number(($("input[name=correct]:checked", dlg) || { value: -1 }).value);
      q.options = raw.filter(Boolean);
      q.answer = raw[picked] ? raw.slice(0, picked).filter(Boolean).length : -1;
    }
    try {
      await Api.saveQuestion(q);
      dlg.close();
      UI.toast("Question saved");
      render();
    } catch (err) { $("#err").textContent = err.message; }
  });

  render();
})();
