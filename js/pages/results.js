StudentUI.page({ narrow: true, context: "Results" }, async ({ main, dashboard, view, history }) => {
  const { esc, param, formatDate, message, statusBadge, scoreRing, recommendation } = StudentUI;
  const attempts = await history();
  const requested = param("attempt");
  const legacyKind = { diagnostic: "diagnostic", post: "final" }[param("kind")] || "quiz";
  const attempt = requested === null ? attempts.slice().reverse().find(item => item.kind === legacyKind)
    : attempts.find(item => String(item.attempt_id) === requested);
  if (!attempt) { main.innerHTML = message("No matching attempt was found for this preview profile."); return; }
  const isQuiz = attempt.kind === "quiz";
  const isFinal = attempt.kind === "final";
  const label = isQuiz ? view.title(attempt.topic_id) : isFinal ? "Final assessment" : "Placement exam";
  const quizResult = isQuiz ? attempt.topic_results.find(item => item.topic_id === attempt.topic_id) : null;
  const prior = isFinal ? attempts.slice(0, attempts.indexOf(attempt)).reverse().find(item => item.kind === "diagnostic") : null;
  const summary = quizResult
    ? (quizResult.passed ? "Mastery threshold met." :
      quizResult.state === "mastered" ? "This score was below the threshold, but your earlier mastery is retained." :
        "Review the lesson and retry when you are ready.")
    : isFinal ? (prior ? `Placement score: ${prior.score}%. Final score: ${attempt.score}%.` : "Your final assessment is recorded.")
      : "Your topic results set your starting point.";
  main.innerHTML = `
    <div class="page-head"><h1>${esc(label)}: results</h1><p>${esc(formatDate(attempt.created_at))}</p></div>
    <section class="card"><div class="result-hero">
      ${scoreRing(attempt.score, quizResult?.passed === true)}
      <div class="grow"><h2>${esc(summary)}</h2>
        <p>${attempt.correct_count} of ${attempt.question_count} correct</p>
        ${quizResult ? statusBadge(quizResult.state) : ""}</div></div></section>
    ${attempt.feedback?.length ? `<section class="card"><h2>What to practice next</h2>${attempt.feedback.map(item => `<h3>${esc(view.title(item.topic_id))}</h3><ul>${item.review_outcomes.map(outcome => `<li>${esc(outcome)}</li>`).join('')}</ul><a href="lesson.html?topic=${item.topic_id}">Revisit the examples →</a>`).join('')}<p class="hint">Feedback identifies learning outcomes to review without publishing assessment answer keys.</p></section>` : '<p class="callout success">Every assessed outcome was answered correctly on this attempt.</p>'}
    ${recommendation(dashboard, view)}
    <section class="card"><h2>By topic</h2><div class="table-wrap"><table>
      <thead><tr><th>Topic</th><th class="num">Correct</th><th class="num">Score</th><th>Mastery at submission</th></tr></thead>
      <tbody>${attempt.topic_results.map(item => `<tr><td>${esc(view.title(item.topic_id))}</td>
        <td class="num">${item.correct_count} / ${item.question_count}</td><td class="num">${item.score}%</td>
        <td>${statusBadge(item.state)}</td></tr>`).join("")}</tbody></table></div>
      <p class="hint">Assessment feedback is shown by topic. Individual answer keys are not published.</p></section>
    <div class="btn-row"><a class="btn secondary" href="dashboard.html">Back to dashboard</a>
      <a class="btn secondary" href="progress.html">Attempt history</a></div>`;
});
