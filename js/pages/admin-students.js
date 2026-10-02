/* View Student Progress Page, with CSV export for the evaluation. */
(async function () {
  const { $, esc } = UI;
  const { course, main } = await UI.mountShell({ role: "admin", active: "students", context: "Instructor" });
  const topics = Adaptive.sortedTopics(course);
  let students = [];
  let openRow = null;

  main.innerHTML = `
    <div class="page-head" style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
      <div><h1>Student progress</h1><p>Select a student to see their topic-by-topic detail.</p></div>
      <button class="btn secondary" id="export">Export CSV</button>
    </div>
    <div id="list"></div>`;

  const sum = (u, fn) => Object.values(u.topics).reduce((n, s) => n + fn(s), 0);
  const mastered = (u) => topics.filter((t) => Adaptive.isMastered(u, t.id)).length;

  async function render() {
    students = await Api.listStudents();
    students.sort((a, b) => a.displayName.localeCompare(b.displayName));
    if (!students.length) { $("#list").innerHTML = '<div class="card empty">No students yet.</div>'; return; }
    $("#list").innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Student</th><th>Path</th><th class="num">Placement</th><th class="num">Final</th><th>Mastered</th><th class="num">Attempts</th><th class="num">Reviews</th><th></th></tr></thead>
      <tbody>${students.map((u) => {
        const m = mastered(u);
        const pct = Math.round((m / (topics.length || 1)) * 100);
        const rec = Adaptive.recommend(course, u, course.settings);
        return `<tr data-user="${esc(u.username)}">
          <td><strong>${esc(u.displayName)}</strong><div class="hint">${esc(u.username)}</div></td>
          <td><select data-mode aria-label="Path for ${esc(u.displayName)}" style="width:auto;padding:5px 8px">
            <option value="adaptive" ${u.pathMode === "adaptive" ? "selected" : ""}>Adaptive</option>
            <option value="traditional" ${u.pathMode === "traditional" ? "selected" : ""}>Traditional</option></select></td>
          <td class="num">${u.diagnostic ? u.diagnostic.pct + "%" : "—"}</td>
          <td class="num">${u.post ? u.post.pct + "%" : "—"}</td>
          <td style="min-width:140px"><div class="hint" style="margin-bottom:4px">${m} / ${topics.length}${rec.topicId ? ` · next: ${esc(Adaptive.topicById(course, rec.topicId).title)}` : ""}</div>${UI.progressBar(pct, "success")}</td>
          <td class="num">${sum(u, (s) => s.attempts.length)}</td>
          <td class="num">${u.reviewRecs}</td>
          <td><button class="btn secondary sm" data-toggle aria-expanded="${openRow === u.username}">${openRow === u.username ? "Hide" : "Details"}</button></td>
        </tr>
        ${openRow === u.username ? `<tr><td colspan="8" style="background:var(--bg)">${detail(u)}</td></tr>` : ""}`;
      }).join("")}</tbody></table></div>`;
  }

  function detail(u) {
    return `<div class="table-wrap"><table>
      <thead><tr><th>Topic</th><th>Status</th><th class="num">Best</th><th class="num">Attempts</th><th class="num">Quiz time</th><th>Mastered</th></tr></thead>
      <tbody>${topics.map((t) => {
        const s = u.topics[t.id];
        const best = Adaptive.bestPct(u, t.id);
        return `<tr><td>${esc(t.title)}</td>
          <td>${s && s.via === "diagnostic" ? '<span class="badge mastered">Placement exam</span>' : UI.statusBadge(Adaptive.status(u, t.id))}</td>
          <td class="num">${best === null ? "—" : best + "%"}</td>
          <td class="num">${s ? s.attempts.length : 0}</td>
          <td class="num">${s && s.attempts.length ? UI.formatDuration(s.attempts.reduce((n, a) => n + (a.seconds || 0), 0)) : "—"}</td>
          <td>${s && s.masteredAt ? UI.formatDate(s.masteredAt) : "—"}</td></tr>`;
      }).join("")}</tbody></table></div>`;
  }

  $("#list").addEventListener("click", (e) => {
    if (!e.target.closest("[data-toggle]")) return;
    const name = e.target.closest("tr").dataset.user;
    openRow = openRow === name ? null : name;
    render();
  });

  $("#list").addEventListener("change", async (e) => {
    if (!e.target.matches("[data-mode]")) return;
    const name = e.target.closest("tr").dataset.user;
    await Api.setPathMode(name, e.target.value);
    UI.toast("Path updated");
    render();
  });

  // One row per student × topic, ready for analysis in a spreadsheet.
  $("#export").addEventListener("click", () => {
    const header = ["username", "path_mode", "placement_pct", "final_pct", "topic", "status", "mastered_via", "attempts", "best_pct", "first_pct", "quiz_seconds", "started_at", "mastered_at", "review_recommendations"];
    const iso = (ts) => (ts ? new Date(ts).toISOString() : "");
    const lines = [header];
    students.forEach((u) => topics.forEach((t) => {
      const s = u.topics[t.id];
      const att = s ? s.attempts : [];
      lines.push([
        u.username, u.pathMode, u.diagnostic ? u.diagnostic.pct : "", u.post ? u.post.pct : "",
        t.title, Adaptive.status(u, t.id), s && s.via ? s.via : "", att.length,
        att.length ? Math.max(...att.map((a) => a.pct)) : "", att.length ? att[0].pct : "",
        att.reduce((n, a) => n + (a.seconds || 0), 0), iso(s && s.startedAt), iso(s && s.masteredAt), u.reviewRecs,
      ]);
    }));
    const csv = lines.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `student-progress-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  render();
})();
