# OOP Adaptive Learning

An integrated Java OOP learning website for NYIT Senior Project II. The team frontend and Flask backend implement traditional and adaptive paths, competency assessments, instructor content management, and descriptive comparison reporting.

**Preview storage is temporary.** Accounts, passwords (stored as hashes), edits, and learning records disappear on restart. Use test accounts, not real student information. SQLRepository remains an explicit integration seam for the database teammate. Production refuses memory storage.

## Run locally in PyCharm or Terminal

Use Python 3.11+ (verified with the project's Python 3.13 environment). From the project root:

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
export APP_ENV=preview
export FRONTEND_ORIGINS=
export HOST=127.0.0.1
export PORT=5050
# Generate these locally. Do not copy a real value into GitHub or chat.
export SECRET_KEY="$(.venv/bin/python -c 'import secrets; print(secrets.token_hex(32))')"
export INSTRUCTOR_SETUP_CODE="$(.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(24))')"
.venv/bin/python run.py
```

**Simpler local demo:** after installing dependencies, run `.venv/bin/python preview.py` from `backend/`. It binds only to localhost and prints a generated private instructor setup code in your terminal. Keep that code private and use it only for the first instructor account. For a new code after restart, use the code printed by the new process. The shell configuration above remains available for manual setup and mirrors hosting configuration.

Open http://127.0.0.1:5050/. The frontend and API share one origin; no Node install or frontend build is needed. In PyCharm set the interpreter to `backend/.venv/bin/python`, script `backend/run.py`, working directory `backend`, and the environment variables above. `.env.example` is documentation; the application does not load it automatically.

Student: create a test account and choose Traditional or Adaptive. The mode is fixed at enrollment. Sign out to create another account, or use separate browser profiles/private windows for comparison tests.

Instructor: open `/index.html?instructor=1`, choose **First-time instructor setup**, and use the private INSTRUCTOR_SETUP_CODE from your shell environment. If necessary, view it yourself in another terminal where you have set it, or set your own long secret value before starting. This creates the first instructor; subsequent visits use normal sign-in. Public student registration cannot assign an instructor role. No default credentials are shipped. Recovery/email verification is not configured in the preview.

## Learning behavior

- Nine units: Classes and Objects, Constructors, Encapsulation, Methods and Overloading, Inheritance, Polymorphism, Abstract Classes and Interfaces, Exceptions, Collections.
- Each unit has learning outcomes, a short lesson, a worked Java example, a walkthrough, common pitfalls, reference links, five quiz questions, two placement questions and two distinct final questions: 81 questions total.
- **Adaptive:** placement can establish mastery and satisfy topics. Later quizzes need 80%; dependent topics require prerequisite mastery. Weak outcomes link back to the lesson. Mastery is retained after a later lower score.
- **Traditional:** placement measures the baseline but does not skip lessons. Students take all topics in a fixed order. Submitting a valid topic quiz completes that step even below 80%; mastery still requires 80% and retries remain available. This advancement policy is an implementation decision for advisor review, not a rule dictated by the proposal.
- Both modes share the same curriculum version, lessons, question sets, feedback and mastery threshold. Final assessment opens after all required steps are satisfied. It uses a separate question set and does not change topic mastery.
- The curriculum is competency-based conceptual Java practice, not a code execution service. Questions include tracing snippets and choosing valid code. No submitted code is executed.

## Instructor workspace

`/instructor.html` includes Comparison, Student Progress, Topics & Lessons, and Question Bank. Topic editing includes learning outcomes, prerequisites and fixed order. Content edits stay in a draft. Publish validates course order, prerequisite cycles, question counts and outcome mappings and creates a new immutable version for **new** enrollments. Current students retain their original lessons, questions and comparisons. Question keys are visible only to authenticated instructors; public/student assessment responses never expose them. Original mock instructor/browser-grading files remain archived team source and are not served.

## Evaluation

Comparison groups are separated by curriculum version and learning mode. The first placement and first final form each student's score pair. Reports include paired sample sizes, all enrolled students, completion rates including non-finishers, scores/gain, quiz attempts, mastered/skipped topics, review recommendations, estimated active time and elapsed placement-to-final time. CSV export omits names, emails and passwords but still contains pseudonymous student IDs; it is not guaranteed anonymous.

This preview uses self-selected groups and small samples. Results are descriptive and do not establish that adaptation causes better learning. Separate question sets assess similar outcomes but have not been psychometrically validated. Active time is a bounded browser visibility/interaction heartbeat estimate, not verified attention. Elapsed time includes breaks. See [Evaluation protocol](docs/EVALUATION.md).

## Tests

```sh
# From backend/
.venv/bin/python -m pytest -q
```

The original API tests run against an explicit three-topic legacy fixture with authentication disabled **only in isolated tests**. Full-platform integration tests exercise the real nine-topic curriculum and authenticated routes. No runtime environment can disable authentication outside tests. JavaScript can be checked with `node --check` on the served scripts; Node is optional for development.

See [Completion checklist](docs/PROPOSAL.md), [API](backend/docs/API.md), and [SQL contract](backend/docs/DATABASE.md).

## Architecture

| Location | Responsibility |
|---|---|
| Root student HTML, `css/styles.css`, `js/pages/` | Team design, learning flow, feedback and progress |
| `instructor.html`, `js/pages/instructor.js` | Instructor draft editor, students, comparison and CSV link |
| `js/student-api.js` | Cookie-session API client and CSRF transport; no browser grading |
| `js/student-ui.js`, `js/assessment.js` | Shared components, safe text rendering and answer forms |
| `backend/app/__init__.py` | Configuration, security checks, session authorization, rate limits and static-file allowlist |
| `backend/app/routes/` | HTTP routing for learning, accounts and instructor tools |
| `backend/app/services/learning_service.py` | Learning policies, server scoring, feedback and atomic assessment orchestration |
| `backend/app/services/auth_service.py` | Password hashing, registration, sign-in and instructor bootstrap |
| `backend/app/services/instructor_service.py` | Draft validation/publishing and descriptive evaluation |
| `backend/app/repositories/` | SQL-independent storage contract and memory preview |
| `backend/app/models/` | Progress records and UTC timestamps |
| `backend/app/data/curriculum.json` | Preview curriculum and sample server-only keys; replace private operational banks before real examinations |
| `backend/tests/` | Legacy contract regressions and full-platform integration tests |

## Database teammate handoff

Provide the SQL dialect, DDL, migrations, private content seeds, connection environment variables and an implementation of the expanded Repository protocol. It now includes accounts, immutable curricula/drafts, progress, attempts, events, assessment sessions and idempotent submission receipts. Wire the adapter in `run.py`; routes and learning logic must not need rewriting. Run the full suite and add SQL restart, concurrency, uniqueness, isolation and migration tests.

## Render preview deployment

Keep the repository root as Render's root directory:

| Setting | Value |
|---|---|
| Build | `pip install -r backend/requirements.txt` |
| Start | `gunicorn --chdir backend -c backend/gunicorn.conf.py run:app` |
| Health | `/api/health` (process health only) |
| Environment | `APP_ENV=preview`, `FRONTEND_ORIGINS=` (empty), secret `SECRET_KEY`, secret `INSTRUCTOR_SETUP_CODE` |
| Workers | 1 for shared in-memory preview state |

Render supplies PORT and RENDER=true; cookies are Secure on Render and production, HttpOnly and SameSite=Lax. Store secrets through hosting settings, not source. Sessions expire after eight hours; restart clears accounts even if the signing key is unchanged, and incarnation checks invalidate stale sessions.

Before real student use: connect/test SQL, configure durable secrets and instructor enrollment, approve content and assessment validity, choose retention/consent arrangements, and implement operational monitoring/backups plus shared rate limiting when scaling. Password recovery/email verification are not implemented. Switching APP_ENV alone is not a production-readiness assessment. The root render.yaml defines adoption of the existing free preview service, with automatic deployment disabled and platform-generated secrets. Review and approve the Render plan before applying it. Domain and unrelated DNS changes are outside this configuration.
