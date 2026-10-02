/* =========================================================
   Shared UI helpers: page shell (top bar + sidebar), small
   DOM utilities, code highlighting, question rendering.
   ========================================================= */

window.UI = (function () {
  // ---------- tiny helpers ----------

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function param(name) {
    return new URLSearchParams(location.search).get(name);
  }

  function formatDate(ts) {
    if (!ts) return "—";
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function formatDuration(seconds) {
    if (!seconds && seconds !== 0) return "—";
    const s = Math.round(seconds);
    if (s < 60) return s + "s";
    const m = Math.floor(s / 60);
    if (m < 60) return m + "m " + (s % 60) + "s";
    const h = Math.floor(m / 60);
    if (h < 48) return h + "h " + (m % 60) + "m";
    return Math.round(h / 24) + " days";
  }

  function initials(name) {
    return String(name || "?").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  }

  let toastTimer = null;
  function toast(message) {
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  const STATUS_LABEL = { mastered: "Mastered", in_progress: "In progress", not_started: "Not started", locked: "Locked" };

  function statusBadge(status) {
    return `<span class="badge ${status}">${STATUS_LABEL[status] || status}</span>`;
  }

  function progressBar(pct, cls) {
    return `<div class="progress ${cls || ""}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>`;
  }

  // ---------- Java syntax highlighting (small, good enough for lessons) ----------

  const KEYWORDS = /\b(public|private|protected|class|interface|extends|implements|abstract|static|final|void|new|return|this|super|if|else|for|while|try|catch|finally|throw|throws|import|package)\b/g;
  const TYPES = /\b(int|double|boolean|char|long|float|String|List|ArrayList|Set|HashSet|Map|HashMap|Integer|Object|System|Math)\b/g;

  function highlight(code) {
    // Tokenize strings and comments first so keywords inside them aren't coloured.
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
    return `<div class="code"><div class="code-bar"><span>${esc(label || "code snippet")}</span></div><pre><code>${highlight(code)}</code></pre></div>`;
  }

  // ---------- page shell ----------

  const STUDENT_NAV = [
    { href: "dashboard.html", label: "Dashboard", key: "dashboard" },
    { href: "progress.html", label: "Progress", key: "progress" },
  ];
  const ADMIN_NAV = [
    { href: "admin.html", label: "Overview", key: "admin" },
    { href: "admin-topics.html", label: "Topics", key: "topics" },
    { href: "admin-prerequisites.html", label: "Prerequisites", key: "prerequisites" },
    { href: "admin-outcomes.html", label: "Learning Outcomes", key: "outcomes" },
    { href: "admin-questions.html", label: "Question Bank", key: "questions" },
    { href: "admin-students.html", label: "Student Progress", key: "students" },
  ];

  /**
   * Checks the session, then draws the top bar + sidebar.
   * Resolves to { user, course, main } or redirects.
   * opts: { role: "student"|"admin", active, context, sidebar: true|false, activeTopic }
   */
  async function mountShell(opts) {
    const user = await Api.me();
    if (!user) { location.href = "index.html"; return new Promise(() => {}); }
    if (opts.role === "admin" && user.role !== "admin") { location.href = "dashboard.html"; return new Promise(() => {}); }
    if (opts.role === "student" && user.role === "admin") { location.href = "admin.html"; return new Promise(() => {}); }

    const course = await Api.getCourse();
    const isAdmin = user.role === "admin";
    const nav = isAdmin ? ADMIN_NAV : STUDENT_NAV;
    const showSidebar = opts.sidebar !== false;

    const app = $("#app");
    app.innerHTML = `
      <header class="topbar">
        ${showSidebar ? '<button class="sidebar-toggle" aria-label="Toggle menu" aria-expanded="false">☰</button>' : ""}
        <a class="brand" href="${isAdmin ? "admin.html" : "dashboard.html"}">OOP Learning</a>
        <div class="context">${esc(opts.context || "")}</div>
        <span class="spacer-sm"></span>
        ${isAdmin ? "" : `<nav class="topnav" aria-label="Main">${nav.map((n) =>
          `<a href="${n.href}" class="${n.key === opts.active ? "active" : ""}">${n.label}</a>`).join("")}</nav>`}
        <div class="menu">
          <button class="avatar-btn" aria-haspopup="true" aria-expanded="false" title="${esc(user.displayName)}">${esc(initials(user.displayName))}</button>
          <div class="menu-panel" role="menu">
            <div class="who"><strong>${esc(user.displayName)}</strong>${isAdmin ? "Instructor" : "Student"}</div>
            ${isAdmin ? "" : '<a href="progress.html" role="menuitem">My progress</a>'}
            <button type="button" data-action="logout" role="menuitem">Sign out</button>
          </div>
        </div>
      </header>
      <div class="layout">
        ${showSidebar ? `<aside class="sidebar" aria-label="${isAdmin ? "Instructor menu" : "Course subjects"}">${isAdmin ? adminSidebar(opts.active) : studentSidebar(course, user, opts.activeTopic)}</aside>` : ""}
        <main class="main ${opts.narrow ? "narrow" : ""}" id="main"></main>
      </div>
      <footer class="footer">Curriculum adapted from course materials and textbooks · Senior Project, NYIT · Prototype</footer>`;

    wireShell();
    return { user, course, main: $("#main") };
  }

  function studentSidebar(course, user, activeTopic) {
    const items = Adaptive.sortedTopics(course).map((t) => {
      const unlocked = Adaptive.isUnlocked(course, user, t.id) || Adaptive.isMastered(user, t.id);
      const status = Adaptive.status(user, t.id);
      if (!unlocked) {
        return `<li><span class="locked" title="Finish the prerequisites first"><i class="dot locked"></i>${esc(t.title)}<svg class="lock" viewBox="0 0 12 12" aria-label="locked"><rect x="2" y="5.5" width="8" height="5.5" rx="1.2" fill="currentColor"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></span></li>`;
      }
      return `<li><a href="lesson.html?topic=${encodeURIComponent(t.id)}" class="${t.id === activeTopic ? "active" : ""}"><i class="dot ${status}" title="${STATUS_LABEL[status]}"></i>${esc(t.title)}</a></li>`;
    }).join("");
    return `
      <div class="sidebar-label">Course Subjects</div>
      <ul class="side-list">${items}</ul>
      <div class="sidebar-label">Assessments</div>
      <ul class="side-list">
        <li><a href="diagnostic.html">Placement exam</a></li>
        <li><a href="progress.html">Progress</a></li>
      </ul>`;
  }

  function adminSidebar(active) {
    return `
      <div class="sidebar-label">Instructor</div>
      <ul class="side-list">${ADMIN_NAV.map((n) =>
        `<li><a href="${n.href}" class="${n.key === active ? "active" : ""}">${n.label}</a></li>`).join("")}</ul>`;
  }

  function wireShell() {
    const avatar = $(".avatar-btn");
    const panel = $(".menu-panel");
    avatar.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = panel.classList.toggle("open");
      avatar.setAttribute("aria-expanded", open);
    });
    document.addEventListener("click", () => { panel.classList.remove("open"); avatar.setAttribute("aria-expanded", "false"); });
    $("[data-action=logout]").addEventListener("click", async () => {
      await Api.logout();
      location.href = "index.html";
    });

    const toggle = $(".sidebar-toggle");
    const sidebar = $(".sidebar");
    if (toggle && sidebar) {
      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = sidebar.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open);
      });
      document.addEventListener("click", (e) => {
        if (!sidebar.contains(e.target)) { sidebar.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
      });
    }
  }

  // ---------- questions (shared by diagnostic + quiz) ----------

  function renderQuestion(q, number) {
    const head = `<div class="qnum">Question ${number}${q.type === "order" ? ' <span class="badge accent">Drag to order</span>' : ""}</div>
      <div class="prompt" id="p-${q.id}">${esc(q.prompt)}</div>
      ${q.code ? codeBlock(q.code) : ""}`;
    if (q.type === "order") {
      const items = q.items.map((it) => `
        <li class="order-item" draggable="true" data-i="${it.i}">
          <span class="grip" aria-hidden="true">⠿</span>
          <span class="line">${esc(it.text)}</span>
          <span class="moves">
            <button type="button" data-move="-1" aria-label="Move line up">▲</button>
            <button type="button" data-move="1" aria-label="Move line down">▼</button>
          </span>
        </li>`).join("");
      return `<fieldset class="question" data-qid="${q.id}" data-type="order" style="border:1px solid var(--border)">${head}
        <ol class="order-list" aria-labelledby="p-${q.id}">${items}</ol></fieldset>`;
    }
    const opts = q.options.map((o, i) => `
      <label class="option"><input type="radio" name="${q.id}" value="${i}"><span>${esc(o)}</span></label>`).join("");
    return `<fieldset class="question" data-qid="${q.id}" data-type="mcq" style="border:1px solid var(--border)">
      <legend class="sr-only">Question ${number}</legend>${head}
      <div class="options">${opts}</div></fieldset>`;
  }

  /** Enables drag-and-drop + up/down buttons on every order question inside root. */
  function wireOrderQuestions(root, onChange) {
    $$(".order-list", root).forEach((list) => {
      let dragged = null;
      list.addEventListener("dragstart", (e) => {
        dragged = e.target.closest(".order-item");
        if (dragged) { dragged.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; }
      });
      list.addEventListener("dragend", () => {
        if (dragged) dragged.classList.remove("dragging");
        $$(".order-item", list).forEach((li) => li.classList.remove("over"));
        dragged = null;
        list.dataset.touched = "1";
        if (onChange) onChange();
      });
      list.addEventListener("dragover", (e) => {
        e.preventDefault();
        const over = e.target.closest(".order-item");
        if (!dragged || !over || over === dragged) return;
        $$(".order-item", list).forEach((li) => li.classList.toggle("over", li === over));
        const rect = over.getBoundingClientRect();
        const after = e.clientY > rect.top + rect.height / 2;
        list.insertBefore(dragged, after ? over.nextSibling : over);
      });
      list.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-move]");
        if (!btn) return;
        const li = btn.closest(".order-item");
        if (btn.dataset.move === "-1" && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
        if (btn.dataset.move === "1" && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
        btn.focus();
        list.dataset.touched = "1";
        if (onChange) onChange();
      });
    });
  }

  /** Reads answers from rendered questions: { questionId: index | [order] } */
  function collectAnswers(root) {
    const answers = {};
    $$(".question", root).forEach((fs) => {
      const id = fs.dataset.qid;
      if (fs.dataset.type === "order") {
        answers[id] = $$(".order-item", fs).map((li) => Number(li.dataset.i));
      } else {
        const checked = $("input:checked", fs);
        if (checked) answers[id] = Number(checked.value);
      }
    });
    return answers;
  }

  /** Counts answered questions (order questions count once the student has moved a line). */
  function countAnswered(root) {
    return $$(".question", root).filter((fs) =>
      fs.dataset.type === "order" ? $(".order-list", fs).dataset.touched === "1" : !!$("input:checked", fs)).length;
  }

  function reviewItem(r, number) {
    const answer = (text, isCode) => isCode ? `<pre style="margin:4px 0 0;white-space:pre-wrap">${esc(text)}</pre>` : esc(text);
    const isOrder = r.type === "order";
    return `<div class="question review-item ${r.correct ? "right" : "wrong"}">
      <div class="qnum">Question ${number} ${r.correct ? '<span class="badge pass">Correct</span>' : '<span class="badge fail">Incorrect</span>'}</div>
      <div class="prompt">${esc(r.prompt)}</div>
      ${r.code ? codeBlock(r.code) : ""}
      <div class="your">Your answer: ${answer(r.yourAnswer, isOrder)}</div>
      ${r.correct ? "" : `<div class="your">Correct answer: <span style="color:var(--success)">${answer(r.correctAnswer, isOrder)}</span></div>`}
      ${r.explanation ? `<div class="explain">${esc(r.explanation)}</div>` : ""}
    </div>`;
  }

  // ---------- score ring ----------

  function scoreRing(pct, passed) {
    const r = 54, c = 2 * Math.PI * r;
    const color = passed ? "var(--success)" : pct >= 50 ? "var(--warn)" : "var(--danger)";
    return `<svg class="score-ring" viewBox="0 0 128 128" role="img" aria-label="Score ${pct} percent">
      <circle class="track" cx="64" cy="64" r="${r}"></circle>
      <circle class="bar" cx="64" cy="64" r="${r}" stroke="${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"></circle>
      <text x="64" y="64">${pct}%</text></svg>`;
  }

  // ---------- prerequisite map (layered DAG drawn as SVG) ----------

  function prereqMap(course, user, highlightId) {
    const topics = Adaptive.sortedTopics(course);
    if (!topics.length) return '<p class="empty">No topics yet.</p>';
    const level = {};
    const depth = (id, seen) => {
      if (level[id] !== undefined) return level[id];
      if (seen.has(id)) return 0;
      seen.add(id);
      const reqs = Adaptive.prereqsOf(course, id);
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

    const edges = course.prerequisites.filter((p) => pos[p.topicId] && pos[p.requiresId]).map((p) => {
      const a = pos[p.requiresId], b = pos[p.topicId];
      const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x - 6, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
      return `<path class="edge" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" marker-end="url(#arrow)"></path>`;
    }).join("");

    const nodes = topics.map((t) => {
      const p = pos[t.id];
      const st = user ? Adaptive.status(user, t.id) : "not_started";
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

  // ---------- recommendation card (dashboard + results) ----------

  const REC_TITLE = {
    diagnostic: "Start with the placement exam",
    learn: "Up next",
    review: "Review before moving on",
    prerequisite: "Go back to a prerequisite",
    post: "Final assessment",
    complete: "Course complete",
  };

  function recommendationCard(rec, course) {
    const topic = rec.topicId ? Adaptive.topicById(course, rec.topicId) : null;
    const t = topic ? encodeURIComponent(topic.id) : "";
    let actions = "";
    switch (rec.type) {
      case "diagnostic": actions = `<a class="btn" href="diagnostic.html">Start placement exam →</a>`; break;
      case "learn": actions = `<a class="btn" href="lesson.html?topic=${t}">Start lesson →</a><a class="btn secondary" href="quiz.html?topic=${t}">Skip to quiz</a>`; break;
      case "review": actions = `<a class="btn" href="lesson.html?topic=${t}">Review lesson →</a><a class="btn secondary" href="quiz.html?topic=${t}">Retake quiz</a>`; break;
      case "prerequisite": actions = `<a class="btn" href="lesson.html?topic=${t}">Review ${esc(topic.title)} →</a>`; break;
      case "post": actions = `<a class="btn" href="diagnostic.html?kind=post">Take final assessment →</a>`; break;
      default: actions = `<a class="btn" href="progress.html">View progress →</a>`;
    }
    return `<section class="card accent" aria-labelledby="rec-title">
      <div class="badge accent" style="margin-bottom:10px">Recommended for you</div>
      <h2 id="rec-title" style="margin-bottom:4px">${REC_TITLE[rec.type]}${topic ? `: ${esc(topic.title)}` : ""}</h2>
      <p style="color:var(--muted)">${esc(rec.reason)}</p>
      <div class="btn-row">${actions}</div>
    </section>`;
  }

  return {
    recommendationCard,
    $, $$, esc, param, formatDate, formatDuration, initials, toast,
    statusBadge, progressBar, highlight, codeBlock, STATUS_LABEL,
    mountShell, renderQuestion, wireOrderQuestions, collectAnswers, countAnswered, reviewItem,
    scoreRing, prereqMap,
  };
})();
