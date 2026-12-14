# Database integration contract — expanded platform

The Flask entry point selects SQLRepository when MYSQL_HOST is set. Use a fresh dedicated MySQL 8.4 schema. Run python migrate.py from backend before starting the web process. The migration seeds only an empty course. Never import the original SQL dump over this schema.

The initial migration uses the team’s topics, lessons and lesson_blocks tables as source data, adds the examples to the guided lessons, and freezes that curriculum with 126 questions (90 module, 18 placement and 18 final). Older published snapshots receive the 45 additional module questions on read. Existing assessment sessions retain their original questions and choices. Migration also adds missing questions to the editable draft. Published versions and the editable draft store full JSON documents. Attempts include their per-topic results and feedback. Progress, events, private assessment snapshots and submission receipts use separate rows. The logical records below describe the contents, not a separate table for each field.

For a remote service, set MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE and MYSQL_SSL_CA (trusted CA file path). Use a stable SECRET_KEY and APP_ENV=production behind HTTPS. On Render set MYSQL_MIGRATE_ON_START=1 to initialize a fresh schema at startup. Use a dedicated database and upload its trusted CA as a secret file before setting MYSQL_SSL_CA. A separate hosted database is required for Render. Local Docker data does not automatically move to the public service.

## Atomicity and version scopes

- `transaction(student_id=None)` serializes updates for the same student. Nested calls join the same unit; only the outer transaction commits. Any exception rolls back progress, attempt, event, session-consumption and idempotency-receipt writes together. Registration/bootstrap and curriculum publication also need global uniqueness/serialization.
- `current_version()` and `list_versions()` return published immutable version IDs. `for_version(v)` returns a lightweight repository view sharing accounts/student data/transactions but reading that curriculum snapshot. It must not change global state or depend on thread-local mutable topic pointers.
- Getters return detached dicts/dataclasses; missing get_student/get_topic/get_account returns None. Reads must not accidentally mutate storage.
- Each student has immutable learning_mode and curriculum_version. Publishing never changes an existing enrollment or private assessment session. Do not reuse IDs for different historical entities.

## Logical tables / records

| Record | Required contents |
|---|---|
| accounts | generated account_id PK, case-insensitive unique normalized email, password_hash, name, role student/instructor, optional unique student_id FK, random session_marker/incarnation identifier |
| students | student_id PK, name, created_at UTC, diagnostic_completed, immutable learning_mode and curriculum_version FK |
| curriculum_versions | version PK, publication timestamp; immutable published topics/questions/lesson snapshots |
| topics | composite version/topic_id, title, description, unique order per version, lesson content/blocks/outcomes/reference links |
| prerequisites | version/topic_id/prerequisite_id composite PK, topic FKs; graph validated before publication |
| questions | version/question_id, topic FK, kind quiz/diagnostic/final, prompt, options A–D, private answer label, outcome mapping, optional code snippet |
| curriculum_draft | editable topic/question snapshot independent of published versions |
| progress | student/topic composite PK, state enum, nullable best_score/latest_score, completed/skipped booleans, nullable started_at/completed_at, active_seconds >=0 |
| attempts | generated attempt_id, student FK, kind, topic_id nullable, counts, score, created_at UTC, mode/version snapshots |
| attempt_topic_results | immutable per-attempt topic scores, state-at-submission and passed flag |
| attempt_feedback | immutable topic IDs and review_outcomes, no submitted answer keys in public history |
| events | event_id PK, student, kind, optional topic_id, UTC time, typed details (recommendation, attempt_id, credited_seconds, assessment_kind) |
| assessment_sessions | opaque token PK, student/kind/topic, created_at, versioned private question snapshot, submitted flag; expire after two hours |
| submission_receipts | unique student_id/request_id; payload fingerprint and original public result for idempotent retries |

Passwords are already hashed by the auth service with Werkzeug; never store plaintext or hash twice. Session marker prevents a stale signed cookie attaching to a newly created account with a reused ID after memory reset; preserve it safely in SQL. Production needs stable secret configuration outside SQL/source control. Instructor setup must be atomic so two concurrent requests cannot create two first instructors.

`create_student` accepts name and optional learning_mode (default adaptive), assigns current published version and synthesizes progress for all enrolled topics. `get_progress` returns Progress instances, including not_started defaults. `add_attempt` generates identity and UTC timestamp. Histories order by created_at/attempt_id. `add_event` appends typed details; events support comparison and timing. Recommendation deduplication occurs within student transaction. `get_question_bank` is a private server-only getter used for curriculum validation.

`get_draft` returns `{topics:{int:dict},questions:{int:list[dict]}}`; `save_draft` replaces the draft atomically; `publish_draft` adds an immutable version and returns its ID. Validation belongs to InstructorService/shared curriculum validator; SQL still enforces keys, references and uniqueness.

Getters for accounts/session/receipt return None when missing; `create_account` must reject duplicate normalized email. `get_receipt` returns `{fingerprint,result}`. `get_assessment_session` returns the entire private assessment session record, not an API response.

## Constraints, indexes, operations

Enforce valid state/mode/role/kind enums, score 0–100, positive question_count, correct_count between 0 and total, nonnegative active time, unique normalized emails, unique course orders, and unique receipt keys. Index student histories/events by student/time/id; account email; sessions by student/expiry. Use database-generated IDs, parameterized queries, connection pooling and versioned migrations. Never expose private questions through a public database view.

Provide a retention policy and safe cleanup job for expired sessions/receipts/events; choose a retry retention window before deleting submission receipts. Plan backups, restore tests, UTC handling, transaction isolation and multi-worker behavior. Limits in this preview are process-local; production scaling needs shared rate limiting and appropriate reverse-proxy configuration.

## What the SQL teammate supplies

1. SQL dialect/version, complete DDL/ERD, migrations and seed scripts.
2. Record-to-schema mapping for every protocol method, including JSON vs normalized options/blocks/results.
3. Driver/ORM choice, required dependencies, local/test database setup, environment-variable names. Credentials shared securely outside Git/chat.
4. Private validated curriculum seeds with consistent topic/question IDs, outcomes, assessment kinds, prerequisite graph and versions. Public starter keys are demonstration material, not a secret examination bank.
5. Transaction/nesting/locking design, uniqueness race handling, pooling, backup/restore and migration instructions.
6. Tested SQLRepository with repository conformance, restart persistence, concurrent registration/submission, idempotency, rollback, curriculum-snapshot isolation and authorization integration tests.

Production startup rejects MemoryRepository. Do not merely set persistent=True to bypass that guard. Authentication passing tests with memory does not prove safe SQL authorization/storage; rerun all tests against the real adapter and verify failure/restart scenarios.

## Lesson readings and video handoff

The database teammate will supply the assigned readings (including W3Schools links) and video resources. Keep them separate from assessment questions. The nine guided lessons work without external media.

A lesson snapshot must preserve these existing API fields through every save/read/publish cycle:

- `content`: the introduction or original lesson summary, rendered as plain text.
- `outcomes`: the topic's learning outcomes. Questions map to these exact values.
- `sources`: ordered `{title, url}` reading links. Use the assigned resource title and its full HTTPS URL. The student page opens the reading in a new tab; it does not fetch or rehost external articles.
- `video_url`: optional HTTPS video URL. YouTube watch, short, and embed links use the privacy-enhanced player; other video providers open through an external link.
- `minutes`: integer estimate from 1 to 240.
- `blocks`: optional ordered headings, explanations, code examples, expected output, tips, lists and nested practice records using the [API block contract](API.md#curriculum-retrieval). Preserve the nested structure, array order and numeric practice indexes when editing metadata. These records belong to the lesson snapshot, not a second question bank or an attempt table.

The instructor editor accepts reading links and a video without source-code changes. Published resources belong to the student's curriculum version, just like the questions; replacing a live URL's external content is outside the app's version control. Test resource preservation, valid/invalid URLs, publishing, and old-enrollment isolation in the SQL adapter. Do not put database credentials or answer keys in student-facing resource fields.

When authoring in `backend/app/data/curriculum.json`, use one `h` block per section, keep explanatory blocks short, and label code either `Runnable Java · Filename.java` or `Java snippet · context`. Put a separate `output` block immediately after a runnable example. Practice feedback should explain the mistake each distractor represents; hints should give a next step without simply naming the answer. Existing practice can also be edited as JSON in the instructor topic editor. Preserve outcomes and IDs unless intentionally revising the matched assessments. For persistent storage, publish changes as a new snapshot, never reseed an existing enrolled version in place.


## One-time baseline and quiz-first progression

Baseline completion is one-time per enrollment for both paths. Enforce the completed check and submission in the same student-scoped transaction. Different baseline sessions opened concurrently must not create two completed attempts. Exact receipt replays must succeed without a second write; check the receipt before the completion guard. Persist this policy across process restarts in the SQL adapter. Existing legacy histories may retain earlier baseline records; reporting continues to use the first baseline.

Module quizzes do not require a lesson-activity event. Prerequisite eligibility is still mandatory. Passing an eligible module's quiz can establish adaptive mastery without reading its lesson; traditional progression remains in its existing fixed order.
