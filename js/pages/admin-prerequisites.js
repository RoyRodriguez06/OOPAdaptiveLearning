/* Manage Prerequisites Page. */
(async function () {
  const { $, esc } = UI;
  const { main } = await UI.mountShell({ role: "admin", active: "prerequisites", context: "Instructor" });

  main.innerHTML = `
    <div class="page-head">
      <h1>Prerequisites</h1>
      <p>A student must master every prerequisite before a topic unlocks on the adaptive path.</p>
    </div>
    <section class="card"><h2>Map</h2><div id="map"></div></section>
    <section class="card"><h2>Edit</h2><div id="list"></div></section>

    <dialog id="dlg">
      <form method="dialog" id="form">
        <div class="dialog-head"><h2 id="dlg-title"></h2><button class="close-x" value="cancel" formnovalidate aria-label="Close">×</button></div>
        <p class="hint" style="margin-top:-8px">Students must master the checked topics first.</p>
        <div id="checks" style="display:grid;gap:10px;margin:14px 0"></div>
        <p class="error-text" id="err"></p>
        <div class="dialog-foot"><button class="btn secondary" value="cancel" formnovalidate>Cancel</button><button class="btn" value="default">Save</button></div>
      </form>
    </dialog>`;

  const dlg = $("#dlg");
  let course;
  let editing = null;

  async function render() {
    course = await Api.getCourse();
    const topics = Adaptive.sortedTopics(course);
    const title = (id) => (Adaptive.topicById(course, id) || { title: id }).title;
    $("#map").innerHTML = UI.prereqMap(course, null);
    $("#list").innerHTML = topics.map((t) => {
      const reqs = Adaptive.prereqsOf(course, t.id);
      return `<div class="list-row">
        <div class="grow"><strong>${esc(t.title)}</strong>
          <div class="meta">${reqs.length ? "Requires: " + reqs.map((r) => esc(title(r))).join(", ") : "No prerequisites (foundation topic)"}</div></div>
        <button class="btn secondary sm" data-edit="${t.id}">Edit</button></div>`;
    }).join("") || '<p class="empty">Add topics first.</p>';
  }

  $("#list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-edit]");
    if (!btn) return;
    editing = btn.dataset.edit;
    const topic = Adaptive.topicById(course, editing);
    const current = Adaptive.prereqsOf(course, editing);
    $("#dlg-title").textContent = `${topic.title} requires…`;
    $("#checks").innerHTML = Adaptive.sortedTopics(course).filter((t) => t.id !== editing).map((t) =>
      `<label class="checkbox"><input type="checkbox" value="${t.id}" ${current.includes(t.id) ? "checked" : ""}> ${esc(t.title)}</label>`).join("");
    $("#err").textContent = "";
    dlg.showModal();
  });

  $("#form").addEventListener("submit", async (e) => {
    if (e.submitter && e.submitter.value === "cancel") return;
    e.preventDefault();
    const ids = Array.from(document.querySelectorAll("#checks input:checked")).map((i) => i.value);
    try {
      await Api.setPrerequisites(editing, ids);
      dlg.close();
      UI.toast("Prerequisites saved");
      render();
    } catch (err) { $("#err").textContent = err.message; }
  });

  render();
})();
