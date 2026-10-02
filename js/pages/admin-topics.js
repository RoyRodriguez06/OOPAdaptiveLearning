/* Manage Topics Page. */
(async function () {
  const { $, esc } = UI;
  const { main } = await UI.mountShell({ role: "admin", active: "topics", context: "Instructor" });

  main.innerHTML = `
    <div class="page-head" style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
      <div><h1>Topics</h1><p>Each topic is one learning unit with a lesson and a quiz.</p></div>
      <button class="btn" id="add">+ Add topic</button>
    </div>
    <div id="list"></div>

    <dialog id="dlg">
      <form method="dialog" id="form">
        <div class="dialog-head"><h2 id="dlg-title">Topic</h2><button class="close-x" value="cancel" formnovalidate aria-label="Close">×</button></div>
        <input type="hidden" id="id">
        <div class="field"><label for="title">Title</label><input id="title" type="text"></div>
        <div class="field"><label for="summary">Short description</label><textarea id="summary"></textarea></div>
        <div class="form-row">
          <div class="field"><label for="order">Order in course</label><input id="order" type="number" min="1"></div>
          <div class="field"><label for="video">Video URL (optional)</label><input id="video" type="url" placeholder="https://"></div>
        </div>
        <p class="error-text" id="err"></p>
        <div class="dialog-foot"><button class="btn secondary" value="cancel" formnovalidate>Cancel</button><button class="btn" id="save" value="default">Save</button></div>
      </form>
    </dialog>`;

  const dlg = $("#dlg");

  async function render() {
    const course = await Api.getCourse();
    const questions = await Api.listQuestions();
    const topics = Adaptive.sortedTopics(course);
    const title = (id) => (Adaptive.topicById(course, id) || { title: id }).title;
    $("#list").innerHTML = topics.length ? `<div class="table-wrap"><table>
      <thead><tr><th class="num">#</th><th>Topic</th><th>Requires</th><th class="num">Outcomes</th><th class="num">Questions</th><th></th></tr></thead>
      <tbody>${topics.map((t) => {
        const reqs = Adaptive.prereqsOf(course, t.id);
        return `<tr>
          <td class="num">${t.order}</td>
          <td><strong>${esc(t.title)}</strong><div class="hint">${esc(t.summary)}</div></td>
          <td>${reqs.length ? reqs.map((r) => `<span class="badge">${esc(title(r))}</span>`).join(" ") : '<span class="hint">Foundation</span>'}</td>
          <td class="num">${course.outcomes.filter((o) => o.topicId === t.id).length}</td>
          <td class="num">${questions.filter((q) => q.topicId === t.id).length}</td>
          <td><div class="actions">
            <button class="btn secondary sm" data-edit="${t.id}">Edit</button>
            <button class="btn danger sm" data-del="${t.id}">Delete</button></div></td>
        </tr>`;
      }).join("")}</tbody></table></div>`
      : '<div class="card empty">No topics yet. Add the first one.</div>';
    render.topics = topics;
  }

  function open(topic) {
    $("#dlg-title").textContent = topic ? "Edit topic" : "Add topic";
    $("#id").value = topic ? topic.id : "";
    $("#title").value = topic ? topic.title : "";
    $("#summary").value = topic ? topic.summary : "";
    $("#order").value = topic ? topic.order : (render.topics.length + 1);
    $("#video").value = topic ? topic.videoUrl || "" : "";
    $("#err").textContent = "";
    dlg.showModal();
    $("#title").focus();
  }

  $("#add").addEventListener("click", () => open(null));

  $("#list").addEventListener("click", async (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) open(render.topics.find((t) => t.id === edit.dataset.edit));
    if (del) {
      const t = render.topics.find((x) => x.id === del.dataset.del);
      if (!confirm(`Delete "${t.title}"? Its outcomes, questions and prerequisite links will be removed too.`)) return;
      await Api.deleteTopic(t.id);
      UI.toast("Topic deleted");
      render();
    }
  });

  $("#form").addEventListener("submit", async (e) => {
    if (e.submitter && e.submitter.value === "cancel") return;
    e.preventDefault();
    try {
      await Api.saveTopic({ id: $("#id").value || null, title: $("#title").value, summary: $("#summary").value, order: $("#order").value, videoUrl: $("#video").value });
      dlg.close();
      UI.toast("Topic saved");
      render();
    } catch (err) { $("#err").textContent = err.message; }
  });

  render();
})();
