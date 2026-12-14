window.StudentUI = (() => {
  const $ = (selector) => document.querySelector(selector);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const param = (name) => new URLSearchParams(location.search).get(name);
  const formatDate = (value) => new Date(value).toLocaleString(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
  const labels = { not_started: "Not started", in_progress: "In progress", mastered: "Mastered", locked: "Locked" };
  const statusBadge = (status) => `<span class="badge ${labels[status] ? status : "not_started"}">${labels[status] || "Unknown"}</span>`;
  const progressBar = (percent) => `<div class="progress" aria-label="Topics mastered" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>`;
  const lessonLink = (id) => `lesson.html?topic=${encodeURIComponent(id)}`;
  const quizLink = (id) => `quiz.html?topic=${encodeURIComponent(id)}`;
  const attemptLink = (id) => `results.html?attempt=${encodeURIComponent(id)}`;

  function course(topics, dashboard) {
    const byId = new Map(topics.map((topic) => [topic.topic_id, topic]));
    const progress = new Map(dashboard.progress.map((item) => [item.topic_id, item]));
    const state = (id) => progress.get(id)?.state || "not_started";
    const canRead = (id) => Boolean(progress.get(id)?.unlocked || state(id) === "mastered");
    const canQuiz = (id) => Boolean(dashboard.student.diagnostic_completed && progress.get(id)?.unlocked);
    const title = (id) => byId.get(id)?.title || `Topic ${id}`;
    const mastered = topics.filter((topic) => state(topic.topic_id) === "mastered").length;
    return { topics, byId, progress, state, canRead, canQuiz, title, mastered };
  }

  function shell(options, dashboard, view) {
    const { student } = dashboard;
    const nav = [["dashboard", "Dashboard"], ["progress", "Progress"]].map(([key, name]) =>
      `<a href="${key}.html"${key === options.active ? ' class="active" aria-current="page"' : ""}>${name}</a>`).join("");
    const subjects = view.topics.map(({topic_id, title}) => {
      const state = view.state(topic_id);
      const dot = `<i class="dot ${view.canRead(topic_id) ? state : "locked"}" aria-hidden="true"></i>`;
      return view.canRead(topic_id)
        ? `<li><a href="${lessonLink(topic_id)}"${topic_id === options.topicId ? ' class="active" aria-current="page"' : ""}>${dot}${esc(title)}</a></li>`
        : `<li><span class="locked">${dot}${esc(title)} <span class="sr-only">(locked)</span></span></li>`;
    }).join("");
    const initials = student.name.trim().split(/\s+/).slice(0, 2).map(name => Array.from(name)[0]).join("").toUpperCase();
    $("#app").innerHTML = `
      <a class="skip-link" href="#main">Skip to content</a>
      <header class="topbar">
        <button class="sidebar-toggle" aria-label="Toggle menu" aria-controls="course-sidebar" aria-expanded="false">☰</button>
        <a class="brand" href="dashboard.html">OOP Adaptive Learning</a>
        <div class="context">${esc(options.context || "")}</div>
        <span class="spacer-sm"></span>
        <nav class="topnav" aria-label="Main">${nav}</nav>
        <div class="menu">
          <button class="avatar-btn" aria-expanded="false" aria-controls="profile-menu" aria-label="Account: ${esc(student.name)}">${esc(initials)}</button>
          <div class="menu-panel" id="profile-menu">
            <div class="who"><strong>${esc(student.name)}</strong>${student.learning_mode === "traditional" ? "Traditional path" : "Adaptive path"}</div>
            <a href="progress.html">My progress</a>
            <button type="button" id="signout">Sign out</button>
          </div>
        </div>
      </header>
      <div class="layout">
        <aside class="sidebar" id="course-sidebar" aria-label="Course subjects">
          <a class="sidebar-home" href="dashboard.html">My learning path →</a><div class="sidebar-label">JAVA FOUNDATIONS</div>
          <ul class="side-list">${subjects}</ul>
          <div class="sidebar-label">ASSESSMENTS & PROGRESS</div>
          <ul class="side-list">
            <li><a href="diagnostic.html">${student.diagnostic_completed?"Baseline results":"Baseline assessment"}</a></li>
            ${dashboard.final_unlocked ? '<li><a href="diagnostic.html?kind=post">Final assessment</a></li>' : ""}
            <li><a href="progress.html">Progress</a></li>
          </ul>
        </aside>
        <main class="main ${options.narrow ? "narrow" : ""}" id="main">
          <div id="page-content"><p role="status">Loading…</p></div>
        </main>
      </div>
      <footer class="footer">OOP Adaptive Learning · Java foundations</footer>`;
    $("#signout").addEventListener("click", () => StudentApi.logout().catch(error => alert(error.message)));
    for (const [button, panel] of [[$(".avatar-btn"), $("#profile-menu")], [$(".sidebar-toggle"), $("#course-sidebar")]]) {
      const mobile=matchMedia('(max-width:860px)');
      const sync=()=>{if(panel.id==='course-sidebar')panel.inert=mobile.matches&&!panel.classList.contains('open');};
      const close = () => { panel.classList.remove("open"); button.setAttribute("aria-expanded", "false"); sync(); };
      button.addEventListener("click", () => {button.setAttribute("aria-expanded", panel.classList.toggle("open"));sync();});
      mobile.addEventListener('change',sync);sync();
      document.addEventListener("click", (event) => {
        if (!panel.contains(event.target) && !button.contains(event.target)) close();
      });
      document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
    }
  }

  function message(text) {
    return `<div class="card empty"><p>${esc(text)}</p><a class="btn secondary" href="dashboard.html">Back to dashboard</a></div>`;
  }

  async function page(options, render) {
    try {
      const dashboard = await StudentApi.dashboard();
      if (!dashboard) { location.replace("index.html?profile=expired"); return; }
      const { topics } = await StudentApi.request("/topics");
      const view = course(topics, dashboard);
      shell(options, dashboard, view);
      const studentPath = `/students/${dashboard.student.student_id}`;
      const history = async () => (await StudentApi.request(`${studentPath}/attempts`)).attempts;
      await render({ main: $("#page-content"), dashboard, view, history });
    } catch (error) {
      const main = $("#page-content") || $("#app");
      main.innerHTML = `<div class="main"><div class="callout warn" role="alert">${esc(error.message)}</div>
        <div class="btn-row"><button class="btn" type="button" id="retry-page">Retry</button>
        <a class="btn secondary" href="index.html">Sign in</a></div></div>`;
      $("#retry-page").addEventListener("click", () => location.reload());
    }
  }

  function recommendation(dashboard, view) {
    const { action, topic_id, reason } = dashboard.recommendation;
    const headings = { take_diagnostic: "Start with the baseline assessment", review: "Review before moving on",
      start_topic: "Up next", completed: "Course complete" };
    let links = '<a class="btn" href="progress.html">View progress →</a>';
    if (action === "take_diagnostic") links = '<a class="btn" href="diagnostic.html">Start baseline assessment →</a>';
    if (action === "review" || action === "start_topic") {
      links = `<a class="btn" href="${lessonLink(topic_id)}">${action === "review" ? "Review lesson" : "Start lesson"} →</a>
        <a class="btn secondary" href="${quizLink(topic_id)}">${action === "review" ? "Retry quiz" : "Go to quiz"}</a>`;
    }
    if (action === "completed" && dashboard.final_unlocked) {
      links += ' <a class="btn secondary" href="diagnostic.html?kind=post">Final assessment →</a>';
    }
    return `<section class="card accent" aria-labelledby="rec-title">
      <div class="badge accent">Recommended for you</div>
      <h2 id="rec-title">${headings[action] || "Your next step"}${topic_id ? `: ${esc(view.title(topic_id))}` : ""}</h2>
      <p>${esc(reason)}</p><div class="btn-row">${links}</div></section>`;
  }

  function video(lesson) {
    if (!lesson?.video_url) return null;
    try {
      const url = new URL(lesson.video_url);
      if (url.protocol !== "https:") return null;
      const id = url.hostname === "youtu.be" ? url.pathname.slice(1) :
        ["youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com"].includes(url.hostname)
          ? (url.pathname==='/watch'?url.searchParams.get('v'):/^\/(embed|shorts)\//.test(url.pathname)?url.pathname.split('/')[2]:null) : null;
      return { url: url.href, youtube: /^[\w-]{11}$/.test(id || "") ? id : null };
    } catch { return null; }
  }

  function locked(topic, dashboard, view) {
    const missing = topic.prerequisites.filter(id => view.state(id) !== "mastered");
    return `<div class="page-head"><h1>${esc(topic.title)}</h1></div>
      <div class="callout warn"><strong>Locked.</strong>
      ${!dashboard.student.diagnostic_completed ? '<a href="diagnostic.html">Complete the baseline assessment</a> before taking quizzes.' : ""}
      ${missing.length ? `Master ${missing.map(id => esc(view.title(id))).join(" and ")} first.` : ""}</div>
      <a class="btn secondary" href="dashboard.html">Back to dashboard</a>`;
  }

  const KEYWORDS = /\b(public|private|protected|class|interface|extends|implements|abstract|static|final|void|new|return|this|super|if|else|for|while|try|catch|finally|throw|throws|import|package)\b/g;
  const TYPES = /\b(int|double|boolean|char|long|float|String|List|ArrayList|Set|HashSet|Map|HashMap|Integer|Object|System|Math)\b/g;

  function highlight(code) {
    // Find strings and comments first so keywords inside them don't get colored.
    const parts = [];
    const re = /("(?:[^"\\]|\\.)*")|(\/\/[^\n]*)/g;
    let last = 0;
    let m;
    while ((m = re.exec(code))) {
      parts.push({ t: "code", v: code.slice(last, m.index) });
      parts.push({ t: m[1] ? "str" : "com", v: m[0] });
      last = re.lastIndex;
    }
    parts.push({ t: "code", v: code.slice(last) });
    return parts.map((p) => {
      const e = esc(p.v);
      if (p.t !== "code") return `<span class="${p.t}">${e}</span>`;
      return e
        .replace(KEYWORDS, '<span class="kw">$1</span>')
        .replace(TYPES, '<span class="type">$1</span>')
        .replace(/(^|[^#\w])(\d+(?:\.\d+)?)\b/g, '$1<span class="num">$2</span>');
    }).join("");
  }

  function codeBlock(code, label) {
    return `<div class="code"><div class="code-bar"><span>${esc(label || "Java example")}</span><button type="button" class="copy-code" aria-label="Copy code">Copy</button></div><pre><code>${highlight(code)}</code></pre></div>`;
  }

  function scoreRing(pct, passed) {
    const r = 54, c = 2 * Math.PI * r;
    const color = passed ? "var(--success)" : pct >= 50 ? "var(--warn)" : "var(--danger)";
    return `<svg class="score-ring" viewBox="0 0 128 128" role="img" aria-label="Score ${pct} percent">
      <circle class="track" cx="64" cy="64" r="${r}"></circle>
      <circle class="bar" cx="64" cy="64" r="${r}" stroke="${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"></circle>
      <text x="64" y="64">${pct}%</text></svg>`;
  }

  // prerequisite map (drawn as an SVG)

  function prereqMap(view, highlightId) {
    const topics = view.topics.map(topic => ({ id: topic.topic_id, title: topic.title }));
    if (!topics.length) return '<p class="empty">No topics yet.</p>';
    const level = {};
    const depth = (id, seen) => {
      if (level[id] !== undefined) return level[id];
      if (seen.has(id)) return 0;
      seen.add(id);
      const reqs = view.byId.get(id).prerequisites;
      level[id] = reqs.length ? 1 + Math.max(...reqs.map((r) => depth(r, seen))) : 0;
      return level[id];
    };
    topics.forEach((t) => depth(t.id, new Set()));
    const columns = [];
    topics.forEach((t) => { (columns[level[t.id]] = columns[level[t.id]] || []).push(t); });

    const W = 150, H = 44, GX = 60, GY = 18, PAD = 10;
    const maxRows = Math.max(...columns.map((c) => c.length));
    const width = PAD * 2 + columns.length * W + (columns.length - 1) * GX;
    const height = PAD * 2 + maxRows * H + (maxRows - 1) * GY;
    const pos = {};
    columns.forEach((col, ci) => {
      const colH = col.length * H + (col.length - 1) * GY;
      const top = PAD + (height - PAD * 2 - colH) / 2;
      col.forEach((t, ri) => { pos[t.id] = { x: PAD + ci * (W + GX), y: top + ri * (H + GY) }; });
    });

    const edges = view.topics.flatMap(topic => topic.prerequisites.map(requiresId => ({topicId: topic.topic_id, requiresId}))).filter((p) => pos[p.topicId] && pos[p.requiresId]).map((p) => {
      const a = pos[p.requiresId], b = pos[p.topicId];
      const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x - 6, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
      return `<path class="edge" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" marker-end="url(#arrow)"></path>`;
    }).join("");

    const nodes = topics.map((t) => {
      const p = pos[t.id];
      const st = view.state(t.id);
      const cls = t.id === highlightId ? "recommended" : st;
      const label = t.title.length > 22 ? t.title.replace(" & ", " &\n") : t.title;
      const lines = label.split("\n");
      const text = lines.map((l, i) => `<tspan x="${p.x + W / 2}" dy="${i === 0 ? (lines.length > 1 ? -7 : 0) : 14}">${esc(l)}</tspan>`).join("");
      return `<g class="node ${cls}"><title>${esc(t.title)}</title><rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="8"></rect><text x="${p.x + W / 2}" y="${p.y + H / 2}">${text}</text></g>`;
    }).join("");

    return `<div class="prereq-map"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Topic prerequisite map">
      <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--faint)"></path></marker></defs>
      ${edges}${nodes}</svg></div>`;
  }



  document.addEventListener("click", async (event) => {
    const button=event.target.closest(".copy-code");
    if (!button) return;
    try {
      await navigator.clipboard.writeText(button.closest(".code").querySelector("code").textContent);
      button.textContent="Copied";
    } catch { button.textContent="Select code to copy"; }
    setTimeout(() => { button.textContent="Copy"; }, 2200);
  });

  return { $, esc, param, formatDate, statusBadge, progressBar, lessonLink, quizLink, attemptLink,
    page, message, recommendation, locked, codeBlock, scoreRing, prereqMap, video };
})();
