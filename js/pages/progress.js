StudentUI.page({ active: "progress" }, async ({ main, dashboard, view, history }) => {
  const { esc, formatDate, lessonLink, attemptLink, statusBadge, progressBar, prereqMap } = StudentUI;
  const attempts = await history();
  const quizAttempts = attempts.filter(attempt => attempt.kind === "quiz");
  const latest = kind => attempts.slice().reverse().find(item => item.kind === kind);
  const placement = latest("diagnostic");
  const final = latest("final");
  const assessmentScore = attempt => attempt ? `${attempt.score}%` : "—";
  const percent = view.topics.length ? Math.round(100 * view.mastered / view.topics.length) : 0;
  const rows = view.topics.map(topic => {
    const id = topic.topic_id;
    const item = view.progress.get(id);
    const state = view.state(id);
    const name = view.canRead(id) ? `<a href="${lessonLink(id)}">${esc(topic.title)}</a>` : esc(topic.title);
    const count = quizAttempts.filter(attempt => attempt.topic_id === id).length;
    return `<tr><td>${name}</td><td>${statusBadge(state)}${item?.skipped ? ' <span class="badge">Placement credit</span>' : item?.completed ? ' <span class="badge">Step complete</span>' : ""}${item?.unlocked === false ? ' <span class="badge locked">Quiz locked</span>' : ""}</td>
      <td class="num">${item?.best_score == null ? "—" : `${item.best_score}%`}</td>
      <td class="num">${item?.latest_score == null ? "—" : `${item.latest_score}%`}</td><td class="num">${count}</td></tr>`;
  }).join("");
  const label = attempt => attempt.kind === "quiz" ? view.title(attempt.topic_id) : attempt.kind === "final" ? "Final assessment" : "Placement exam";
  const attemptRows = attempts.slice().reverse().map(attempt => `
    <tr><td>${esc(formatDate(attempt.created_at))}</td><td>${esc(label(attempt))}</td>
      <td class="num">${attempt.score}%</td><td><a href="${attemptLink(attempt.attempt_id)}">View results<span class="sr-only"> for ${esc(label(attempt))}</span></a></td></tr>`).join("");
  main.innerHTML = `
    <div class="page-head"><h1>Your progress</h1><p>Track your mastery, scores, and assessment history.</p></div>
    <div class="grid cols-4 progress-stats">
      <div class="stat"><div class="label">Topics mastered</div><div class="value">${view.mastered} / ${view.topics.length}</div>${progressBar(percent)}</div>
      <div class="stat"><div class="label">Quiz attempts</div><div class="value">${quizAttempts.length}</div></div>
      <div class="stat"><div class="label">Placement score</div><div class="value">${assessmentScore(placement)}</div></div>
      <div class="stat"><div class="label">Final score</div><div class="value">${assessmentScore(final)}</div></div>
    </div>
    <section class="card"><h2>Learning path</h2>
      <p class="hint">Arrows point from prerequisites to the topics that build on them.</p>
      ${prereqMap(view, dashboard.recommendation.topic_id)}
    </section>
    <p class="callout">${dashboard.student.learning_mode === 'traditional' ? 'Traditional mode follows every lesson in order. Completing a quiz advances the sequence; mastery still requires 80%.' : 'Adaptive mode uses placement credit and prerequisite mastery to decide what is required next.'} Completion and mastery are measured separately.</p>
    <section class="card"><h2>Topics</h2>
      ${rows ? `<div class="table-wrap"><table><thead><tr><th>Topic</th><th>Status</th><th>Best</th><th>Latest</th><th>Quiz attempts</th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : '<p class="empty">No topics are available yet.</p>'}
    </section>
    <section class="card"><h2>Attempt history</h2>
      ${attemptRows ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Assessment</th><th>Score</th><th>Results</th></tr></thead>
        <tbody>${attemptRows}</tbody></table></div>` : '<p class="empty">No attempts yet.</p>'}
    </section>`;
});
