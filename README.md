# OOP Learning: Frontend

The frontend for **Adaptive Learning System for Object-Oriented Programming** (CSCI 456 Senior Project, NYIT).
It's plain HTML, CSS and JavaScript with no build step, and the styling follows the team's Figma (dark navy with a purple accent).

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

- Any username + password signs in. A new name creates a **student**.
- Sign in as **`admin`** to open the **instructor** side.
- All data is saved in the browser's localStorage for now. To start over, use **Instructor → Overview → Reset demo data**.
- Three sample students (Alex, Jordan, Sam) are seeded so the instructor pages have data on first load.

## Pages (plan §3.6)

| Student | File |
|---|---|
| Start / Login | `index.html` |
| Diagnostic Assessment (placement exam, 3 steps) | `diagnostic.html` (final assessment: `diagnostic.html?kind=post`) |
| Learning Path Dashboard | `dashboard.html` |
| Topic Lesson | `lesson.html?topic=<id>` |
| Topic Quiz | `quiz.html?topic=<id>` |
| Quiz Results & Feedback | `results.html` (`?kind=diagnostic` / `?kind=post` for assessments) |
| Progress Tracking | `progress.html` |

| Instructor / Admin | File |
|---|---|
| Admin Dashboard (settings + adaptive vs. traditional comparison) | `admin.html` |
| Manage Topics | `admin-topics.html` |
| Manage Prerequisites (with loop detection) | `admin-prerequisites.html` |
| Manage Learning Outcomes | `admin-outcomes.html` |
| Manage Question Bank (multiple choice + drag-to-order) | `admin-questions.html` |
| View Student Progress (+ CSV export) | `admin-students.html` |

## Code layout

```
css/styles.css     All styling. Colors are CSS variables at the top.
js/data.js         Seed content: 9 topics, prerequisites, outcomes, 45 questions, lessons
js/adaptive.js     The rule-based adaptive logic (pure functions, no storage)
js/api.js          Data layer. The ONLY file that touches storage.
js/ui.js           Shared layout (top bar, sidebar), question rendering, helpers
js/pages/*.js      One script per page
```

## Adaptive rules (`js/adaptive.js`, plan §3.4)

1. No placement exam yet → take the placement exam.
2. Placement exam: if a student answers every question on a topic correctly, that topic is marked mastered and skipped (adaptive group only).
3. A topic unlocks when all of its prerequisites are mastered.
4. A quiz score ≥ the mastery threshold (default **80%**, changeable in admin) marks the topic as mastered → the student is sent to the next unlocked topic.
5. A score below the threshold → review that lesson and retake the quiz.
6. Two or more failures → go back to the **weakest prerequisite** (the one with the lowest score), then return to the topic.
7. Everything mastered → final assessment (same questions as the placement exam, so the two scores can be compared).

**Traditional mode** (the comparison group, plan §5.3): the same topic order for everyone, and students move on after any attempt. Set the default for new students in `admin.html`, or switch one student's mode in `admin-students.html`.

## Connecting the Python backend

Every page gets its data through `window.Api` in `js/api.js`, and every function there already returns a Promise.
To switch to the backend, replace each function body with a `fetch`. A suggested endpoint is written above each function, for example:

```js
/** POST /api/topics/:id/quiz  { answers, seconds } → result + next recommendation */
function submitQuiz(topicId, answers, seconds) {
  return fetch(`/api/topics/${topicId}/quiz`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers, seconds }),
  }).then((r) => r.json());
}
```

The page files don't need to change. The rules in `adaptive.js` can be ported to Python one function at a time.

### Data that needs SQL tables (plan §4.4)

- `users`: username, display_name, role, path_mode
- `topics`: id, title, summary, order, video_url
- `prerequisites`: topic_id, requires_id
- `outcomes`: id, topic_id, text
- `questions`: id, topic_id, type, prompt, code, options (JSON), answer, lines (JSON), explanation, diagnostic
- `quiz_attempts`: user, topic_id, date, correct, total, pct, passed, seconds
- `topic_progress`: user, topic_id, started_at, mastered, mastered_at, via (`quiz` / `diagnostic`), prereq_reviewed_at
- `assessments`: user, kind (`diagnostic` / `post`), date, correct, total, pct, per-topic breakdown

These cover every metric in plan §5.2: placement vs. final score, attempts per topic, time to complete topics, completion rate, number of review recommendations, and mastered topics per student.

## Not done yet

- Real authentication and Google sign-in (both are mocked in `api.js`)
- Lesson text editing in the admin (lessons are in `js/data.js` for now)
- Videos: instructors can attach a URL per topic in Manage Topics, and placeholders show until they do

## How this was built

This frontend prototype was generated with [Claude Code](https://claude.com/claude-code) (Anthropic's AI coding assistant) from the team's Senior Project I plan, then reviewed and tested in a browser.
