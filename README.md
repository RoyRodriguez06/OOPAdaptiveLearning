# OOP Adaptive Learning

Senior Project II: learn Java object-oriented programming through a placement exam, lessons, quizzes, and an adaptive learning path. This repository is the integration home for the team’s HTML/CSS/JavaScript frontend and Flask JSON API.

**Working preview only.** Use test names and answers. A preview profile is not an account, a student ID is not authorization, and progress and attempts disappear when the server restarts. Do not use this preview with real student records.

## Run locally

From the repository root, use Python 3.11 or newer (tested with Python 3.13). No frontend package install or build is required.

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
APP_ENV=preview FRONTEND_ORIGINS= HOST=127.0.0.1 PORT=5050 .venv/bin/python run.py
```

Open `http://127.0.0.1:5050/`. The health endpoint is `http://127.0.0.1:5050/api/health`. Flask serves the team pages and the API on the same origin, so there is no frontend port or API URL to configure. Do not open the student HTML pages with `file://`. `backend/.env.example` is a reference for shell or PyCharm environment variables; the application does not load an `.env` file automatically. In PyCharm use `backend/.venv/bin/python`, script `backend/run.py`, working directory `backend`, and the same four environment variables.

## Test

```sh
# From the repository root
(cd backend && .venv/bin/python -m pytest -q)
for file in js/*.js js/pages/*.js; do node --check "$file" || exit; done
```

Node is optional and only used for syntax checks. With the server running, create a test profile, complete all placement questions, open the recommended lesson, submit its quiz, and check Progress and Attempt History. Refresh a results page to confirm it shows the same saved attempt. Open a locked topic quiz and the final assessment directly to check both gates. At a narrow viewport, check the sidebar, lesson code blocks, and progress tables.

## What is integrated

- The student pages keep the team’s layout, colors, topic sidebar, step-by-step placement exam, Java code examples, prerequisite map, and lesson video support. The preview seeds Classes and Objects, Constructors, and Encapsulation, in that dependency order.
- Flask validates answers and owns scoring, mastery, prerequisites, recommendations, and history. The final assessment opens after mastery of all topics; it records a separate attempt without changing mastery or topic scores.
- `js/student-api.js` uses relative `/api` URLs. The browser remembers one current preview profile and checks it against the server before reuse. It doesn’t store grades, answers, or passwords. Starting another profile replaces that browser’s selection, not the existing server record.
- The instructor prototype, alternate path mode, ordering questions, and extra curriculum remain team source for future work. Flask does **not** serve the old instructor pages, mocked API, browser grading code, or answer-bank scripts. Per-question answer review and pretend logins are not part of the integrated student UI. Do not deploy this repository as a generic static site.

| Location | Purpose |
|---|---|
| Root student `.html` files, `css/styles.css`, `js/pages/` | Team pages, design, and page controllers |
| `js/student-api.js`, `js/student-ui.js`, `js/assessment.js` | HTTP client, shared shell, answer form |
| `backend/app/routes/`, `backend/app/services/` | Flask HTTP routes and adaptive decisions |
| `backend/app/repositories/`, `backend/app/models/` | Storage contract, memory preview, SQL seam and progress model |
| `backend/app/data/` | Preview-only curriculum, lesson content, and private server-side scoring data |
| `backend/tests/`, `backend/docs/` | Regression tests, [API](backend/docs/API.md), and [SQL integration contract](backend/docs/DATABASE.md) |

## What the team supplies next

- **SQL teammate:** provide the schema and migrations, driver, connection settings, private seed/mapping, and a `SQLRepository` implementation with integration tests. Follow the [repository contract](backend/docs/DATABASE.md), including per-student concurrency and atomic attempt/progress updates. No SQL dialect or final schema has been selected here.
- **Frontend teammate:** review the integrated screens and approve the next curriculum content, video links, instructor workflows, and desired question formats. Wire new screens to the [API contract](backend/docs/API.md); keep official scores and state changes on the server. The instructor UI needs authenticated admin APIs, not the local prototype stores.
- **Backend and team:** agree on student/instructor authentication, authorization on every student and management route, assessment versioning, and secure handling of real question keys and student data. Add rate limits and the operational controls required for public use. The starter answer data and test fixtures are for preview, not a private production assessment bank.

## Render preview deployment (instructions only)

Keep the repository root as the Render root directory, because Flask reads the team HTML, CSS, and scripts alongside `backend/`.

| Setting | Value |
|---|---|
| Build command | `pip install -r backend/requirements.txt` |
| Start command | `gunicorn --chdir backend -c backend/gunicorn.conf.py run:app` |
| Health check | `/api/health` |
| Environment | `APP_ENV=preview`, `FRONTEND_ORIGINS=` (empty, same origin), Render-provided `PORT` |
| Workers | 1, configured in `backend/gunicorn.conf.py`; memory state is process-local |

Use a temporary preview and test-only profiles. Do not switch to multiple workers in memory mode. `APP_ENV=production` rejects memory storage; passing that guard alone will not make the app safe for real students. Before approving a deployment, verify the linked repository, branch, commands, environment, health check, and auto-deploy setting in Render. No Render service or DNS changes were made. Leave `learn.selinaki.com`, the root domain, and unrelated DNS records unchanged unless separately approved.

