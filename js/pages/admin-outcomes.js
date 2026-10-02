/* Manage Learning Outcomes Page. */
(async function () {
  const { $, esc } = UI;
  const { main } = await UI.mountShell({ role: "admin", active: "outcomes", context: "Instructor" });
  let course = await Api.getCourse();
  const topics = Adaptive.sortedTopics(course);
  let topicId = UI.param("topic") || (topics[0] && topics[0].id);

  main.innerHTML = `
    <div class="page-head">
      <h1>Learning outcomes</h1>
      <p>What a student should be able to do after each topic. These are shown at the top of every lesson.</p>
    </div>
    <div class="toolbar">
      <label for="topic" class="sr-only">Topic</label>
      <select id="topic">${topics.map((t) => `<option value="${t.id}" ${t.id === topicId ? "selected" : ""}>${esc(t.title)}</option>`).join("")}</select>
    </div>
    <section class="card">
      <div id="list"></div>
      <form id="add" class="btn-row" style="margin-top:14px">
        <label for="new" class="sr-only">New outcome</label>
        <input id="new" type="text" placeholder="e.g. Explain the difference between a class and an object" style="flex:1;min-width:220px">
        <button class="btn" type="submit">Add outcome</button>
      </form>
      <p class="error-text" id="err"></p>
    </section>`;

  if (!topics.length) { main.innerHTML = '<div class="card empty">Add topics first.</div>'; return; }

  function render() {
    const list = course.outcomes.filter((o) => o.topicId === topicId);
    $("#list").innerHTML = list.length ? list.map((o) => `
      <div class="list-row" data-id="${o.id}">
        <span style="color:var(--accent)">✓</span>
        <input type="text" value="${esc(o.text)}" aria-label="Outcome text" style="flex:1;background:transparent;border-color:transparent">
        <button class="btn secondary sm" data-save>Save</button>
        <button class="btn danger sm" data-del>Delete</button>
      </div>`).join("") : '<p class="empty">No outcomes for this topic yet.</p>';
  }

  async function refresh() { course = await Api.getCourse(); render(); }

  $("#topic").addEventListener("change", (e) => { topicId = e.target.value; render(); });

  $("#list").addEventListener("click", async (e) => {
    const row = e.target.closest("[data-id]");
    if (!row) return;
    try {
      if (e.target.closest("[data-save]")) {
        await Api.saveOutcome({ id: row.dataset.id, text: $("input", row).value });
        UI.toast("Outcome saved");
        refresh();
      }
      if (e.target.closest("[data-del]")) {
        await Api.deleteOutcome(row.dataset.id);
        UI.toast("Outcome deleted");
        refresh();
      }
    } catch (err) { $("#err").textContent = err.message; }
  });

  $("#add").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#err").textContent = "";
    try {
      await Api.saveOutcome({ topicId, text: $("#new").value });
      $("#new").value = "";
      refresh();
    } catch (err) { $("#err").textContent = err.message; }
  });

  render();
})();
