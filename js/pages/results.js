/* Quiz Results & Feedback Page. Also shows placement / final assessment results (?kind=). */
(async function () {
  const { esc } = UI;
  const kind = UI.param("kind"); // null → last topic quiz
  const { user, course, main } = await UI.mountShell({ role: "student", narrow: true, context: "Results" });
  const rec = await Api.getRecommendation();
  const title = (id) => (Adaptive.topicById(course, id) || { title: id }).title;

  if (kind === "diagnostic" || kind === "post") return renderAssessment();
  return renderQuiz();

  function renderQuiz() {
    const r = user.lastResult;
    if (!r) {
      main.innerHTML = `<div class="card empty"><p>No quiz results yet.</p><a class="btn" href="dashboard.html">Back to dashboard</a></div>`;
      return;
    }
    const threshold = course.settings.masteryThreshold;
    const headline = r.passed ? "Topic mastered!" : r.pct >= threshold - 20 ? "Almost there" : "Let's review this one";
    const message = r.passed
      ? `You scored ${r.pct}%, at or above the ${threshold}% mastery threshold. ${esc(title(r.topicId))} is now marked as mastered.`
      : `You scored ${r.pct}%. You need ${threshold}% to master ${esc(title(r.topicId))}. Check the explanations below, then follow the recommendation.`;

    main.innerHTML = `
      <div class="page-head"><h1>${esc(title(r.topicId))}: results</h1></div>
      <section class="card">
        <div class="result-hero">
          ${UI.scoreRing(r.pct, r.passed)}
          <div class="grow">
            <span class="badge ${r.passed ? "pass" : "fail"}">${r.passed ? "Passed" : "Not yet"}</span>
            <h2 style="margin-top:8px">${headline}</h2>
            <p style="color:var(--muted);margin:0">${message}</p>
            <p class="hint" style="margin-top:8px">${r.correct} of ${r.total} correct</p>
          </div>
        </div>
      </section>
      ${UI.recommendationCard(rec, course)}
      <h2>Question review</h2>
      ${r.review.map((item, i) => UI.reviewItem(item, i + 1)).join("")}
      <div class="btn-row"><a class="btn secondary" href="dashboard.html">Back to dashboard</a></div>`;
  }

  function renderAssessment() {
    const r = user[kind];
    if (!r) { location.href = kind === "post" ? "diagnostic.html?kind=post" : "diagnostic.html"; return; }
    const isPost = kind === "post";
    const topics = Adaptive.sortedTopics(course);

    const rows = topics.filter((t) => r.byTopic[t.id]).map((t) => {
      const b = r.byTopic[t.id];
      const skipped = (r.testedOut || []).includes(t.id);
      let note = "Included in your path";
      if (user.pathMode === "traditional" && !isPost) note = "Standard order";
      if (skipped) note = '<span class="badge mastered">Skipped (already known)</span>';
      if (isPost) {
        const before = user.diagnostic && user.diagnostic.byTopic[t.id];
        note = before ? `${before.correct}/${before.total} → ${b.correct}/${b.total}` : "—";
      }
      return `<tr><td>${esc(t.title)}</td><td class="num">${b.correct} / ${b.total}</td><td>${note}</td></tr>`;
    }).join("");

    const diff = isPost && user.diagnostic ? r.pct - user.diagnostic.pct : null;
    const skippedCount = (r.testedOut || []).length;

    main.innerHTML = `
      <div class="page-head"><h1>${isPost ? "Final assessment" : "Placement exam"}: results</h1></div>
      <section class="card">
        <div class="result-hero">
          ${UI.scoreRing(r.pct, r.pct >= course.settings.masteryThreshold)}
          <div class="grow">
            <h2>${isPost ? (diff >= 0 ? `+${diff} points since your placement exam` : `${diff} points since your placement exam`) : "Your starting point is set"}</h2>
            <p style="color:var(--muted);margin:0">${isPost
              ? `Placement exam: ${user.diagnostic.pct}% → Final assessment: ${r.pct}%.`
              : skippedCount
                ? `You already know ${skippedCount} topic${skippedCount === 1 ? "" : "s"}, so ${skippedCount === 1 ? "it's" : "they're"} marked as mastered and skipped in your path.`
                : "Your learning path starts from the foundations."}</p>
          </div>
        </div>
      </section>
      ${UI.recommendationCard(rec, course)}
      <section class="card">
        <h2>By topic</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Topic</th><th class="num">Correct</th><th>${isPost ? "Placement → Final" : "Result"}</th></tr></thead>
          <tbody>${rows}</tbody></table></div>
      </section>
      ${r.review && r.review.length ? `<details class="card"><summary style="cursor:pointer;font-weight:600">Review every question</summary>
        <div style="margin-top:16px">${r.review.map((item, i) => UI.reviewItem(item, i + 1)).join("")}</div></details>` : ""}`;
  }
})();
