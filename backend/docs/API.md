# Integrated API contract

Base `/api`, same origin as the team frontend. JSON bodies and responses except the instructor CSV endpoint. All timestamps are ISO 8601 UTC. Public questions never contain answer keys. Browser scores, mastery, eligibility, learning modes on submission, and completion flags are never trusted.

## Sessions and roles

1. `GET /auth/session` returns `{user:null|User, csrf_token, preview}` and creates the CSRF session cookie if needed.
2. Every POST sends `Content-Type: application/json`, the session cookie, and `X-CSRF-Token` from the session response. Sign-in/registration rotate the CSRF token; use the returned new token.
3. `POST /auth/register`: `{name,email,password,learning_mode:"adaptive"|"traditional"}` → 201 `{user,csrf_token}`. Password length 10–128; name 1–100. Email unique case-insensitively. Mode is immutable.
4. `POST /auth/login`: `{email,password}` → 200 `{user,csrf_token}`.
5. `POST /auth/logout`: `{}` → 200 and session cleared.
6. `POST /auth/instructor-setup`: `{name,email,password,setup_code}` → 201. Requires the configured private INSTRUCTOR_SETUP_CODE and no existing instructor. Student registration cannot grant roles.

User: `{account_id,name,email,role:"student"|"instructor",student_id:integer|null}`. No password/hash/session marker is returned. Student routes require the owner's session. Instructors can inspect student learning data; management routes require instructor. CSRF is required for login and registration too. No password recovery, email delivery, or verification flow exists in this preview. Temporary accounts are still real server-checked sessions, not browser-profile ID authentication.

## Curriculum retrieval

| GET endpoint | Response |
|---|---|
| /health | `{status:"ok",service:"adaptive-oop-learning"}`; process health |
| /topics | `{curriculum_version,topics:[Topic]}` |
| /topics/{id} | `{topic:Topic}` |
| /topics/{id}/quiz | `{topic_id,topic_title,questions:[Question]}` |
| /diagnostic | `{curriculum_version,questions:[Question]}` |
| /final | `{curriculum_version,questions:[Question]}`; distinct post-assessment items |

A signed-in student sees their immutable enrolled curriculum; unauthenticated visitors and instructors see the current published version. Reading public curriculum does not permit submitting a locked assessment.

Topic: `{topic_id,title,description,order,prerequisites:[id],lesson:{content,format:"plain_text",outcomes:[string],minutes,blocks:[Block],sources:[{title,url}]}}`. Blocks use `h`, `p`, `code`, `label`, `tip`, `list` (string array), `output` (display-only text), or `practice`. Optional `video_url` accepts an HTTPS video link; `minutes` accepts an integer from 1 to 240. Readings, video, duration, and ordered blocks are preserved in published lesson snapshots. All strings are rendered as text; only HTTPS reference URLs are accepted by the instructor API.

A standalone `{practice:{prompt,code?,choices:[{text,feedback}],correct,hint,solution}}` block presents an ungraded check. `correct` is a zero-based integer index into 2–5 distinct choices. The practice index, hint and solution are deliberately public lesson data, never official question keys. Checking a practice answer makes no API submission and does not affect mastery or attempt history.

Question: `{question_id,question,options:{A:text,B:text,C:text,D:text},outcome,code?:string,topic_id?:integer}`. No keys or per-question correctness flags.

## Student records

`GET /students/{id}/dashboard` returns `{student,mastery_threshold:80,progress:[Progress],recommendation,final_unlocked}`. Student includes `{student_id,name,created_at,diagnostic_completed,learning_mode,curriculum_version}`.

`GET /students/{id}/progress` returns the threshold, progress and recommendation subset. `GET /students/{id}/attempts` returns `{attempts:[Attempt]}` ordered oldest first.

Progress: `{topic_id,state:"not_started"|"in_progress"|"mastered",best_score:null|number,latest_score:null|number,completed:boolean,skipped:boolean,unlocked:boolean,started_at:null|timestamp,completed_at:null|timestamp,active_seconds:integer}`.

- Mastery is retained after later low scores. Exactly 80% passes using the unrounded fraction; displayed percentages round to two decimals.
- Adaptive: diagnostic results update competency state and can give placement credit. Topic quizzes enforce prerequisite mastery. Low scores recommend review/retry.
- Traditional: diagnostic is a baseline only. Completing any valid topic quiz satisfies that fixed step, even when below 80%; state still reflects actual mastery. No lesson is skipped by placement. Later topics unlock in course order after earlier steps are completed.
- Final: available after placement and all required adaptive mastery or traditional completed steps. Final attempts do not update topic mastery/scores.

Recommendation: `{action:"take_diagnostic"|"start_topic"|"review"|"completed",topic_id:integer|null,reason:string}`. Dashboard records a recommendation event only when the recommendation changes. GET can therefore append a non-scoring audit event; scores and progress change only through POST submissions/activity.

## Assessment lifecycle

`POST /students/{id}/assessments` with `{kind:"diagnostic"|"quiz"|"final",topic_id?:integer}`. Only quiz uses topic_id. Returns 201 `{session_id,questions:[Question],expires_in_seconds:7200}` after eligibility checks. Session stores the private versioned question set server-side. Baseline/diagnostic submission is one-time per enrollment in both learning modes. After it is recorded, starting or submitting another diagnostic returns 409 `diagnostic_already_completed`. This includes a second session opened before the first submission. An exact retry of an accepted request ID still returns its original receipt. Unsubmitted or expired baseline sessions may be restarted before completion. Module quiz sessions draw five questions, favoring unseen and least recently attempted items, and shuffle the answer choices. Module quizzes remain available for eligible topics without requiring a lesson-reading event; adaptive mastery at 80% can satisfy a module directly.

Then POST to the matching endpoint:

- `/students/{id}/diagnostic`
- `/students/{id}/topics/{topic_id}/quiz`
- `/students/{id}/final`

```json
{"answers":{"101":"B","102":"D"},"session_id":"server-issued-token","request_id":"unique-client-submission-id"}
```

These IDs/options are illustrative; use actual question responses. Submit exactly all question IDs in the session with valid case-sensitive option labels. No extra root fields. Request ID must be 8–100 characters; use a UUID. Preserve it when retrying a failed network request. Same student + request ID + identical payload returns the original result atomically. Reusing it with changed payload returns 409. A submitted assessment session cannot be resubmitted with a new request ID. Expired sessions require a new assessment. Session/student/kind/topic must match.

Success response: `{attempt,mastery_threshold,progress,recommendation}`.

Attempt: `{attempt_id,student_id,kind,topic_id:null|integer,correct_count,question_count,score,created_at,curriculum_version,learning_mode,topic_results:[{topic_id,state,passed,correct_count,question_count,score}],feedback:[{topic_id,review_outcomes:[string]}]}`. Feedback guides review by learning outcome without exposing private keys. It is not a per-question answer reveal. Topic state is a snapshot at submission, separate from passed on this particular attempt.

`POST /students/{id}/topics/{topic_id}/activity` with `{}`: records visible-page study activity and returns `{active_seconds}`. Consecutive same-topic event gaps of 5–35 seconds are credited; larger gaps receive no credit. Calls are authenticated/rate-limited. This is an estimate, not verified attention or a grading input.

The old name-only `POST /students` is retained only for isolated legacy tests. Live clients must register through `/auth/register`.

## Instructor endpoints

All require instructor sessions. Answers are intentionally available to authorized content authors, never public/student routes.

| Endpoint | Contract |
|---|---|
| GET /admin/curriculum | `{version,topics:[Topic],questions:[PrivateQuestion]}` from editable draft; questions include topic_id, assessment and private answer |
| POST /admin/topics | Create draft topic; returns 201 `{topic_id,message}` |
| POST /admin/topics/{id} | Update draft; returns `{topic_id,message}` |
| POST /admin/questions | Create draft item; returns 201 `{question_id,message}` |
| POST /admin/questions/{id} | Update draft item |
| POST /admin/publish | `{}` → `{version,message}`; validates and publishes immutable version |
| GET /admin/comparison | `{groups,students,versions,methodology}` |
| GET /admin/comparison.csv | Pseudonymous student rows; names, email and credentials omitted; IDs are not guaranteed anonymous |

Topic save body: `{title,description,order,prerequisites:[integer],lesson:{content,format,outcomes:[string],blocks:[Block],sources:[{title,url}],video_url?:string,minutes?:integer}}`. Outcome and lesson text required. Reading URLs and video links must use HTTPS. An empty video string removes the optional link. Question body: `{topic_id,assessment:"quiz"|"diagnostic"|"final",question,options:{A,B,C,D},answer:"A"|"B"|"C"|"D",outcome,code?:string}`. Outcome must exactly match one draft topic outcome; four distinct options required. Publishing requires unique order, acyclic valid prerequisites preceding dependents, unique question IDs, and at least 5 quiz, 2 diagnostic and 2 final items per topic with valid mappings. Invalid drafts do not alter published versions.

Comparison student rows include mode/version, baseline_score, final_score, gain, quiz_attempts, topic_count, completed_topics, mastered_topics, skipped_topics, review_recommendations, active_seconds, elapsed_seconds, finished, and progress. Groups contain enrolled, finished, completion_rate, paired, mean_gain, mean_baseline, mean_final, mean_quiz_attempts, mean_active_minutes, mean_elapsed_minutes, mean_mastered and mean_skipped. Empty metrics are null. See `docs/EVALUATION.md` for denominators and limitations.

## Errors and limits

`{"error":{"code":"...","message":"...","details":{}}}`; details optional.

400 invalid input or missing assessment session; 401 sign-in required/invalid credentials; 403 CSRF, ownership, instructor, setup or prerequisite failure; 404 unknown route/entity; 405 method; 409 duplicate account/setup, expired/already-submitted session or request conflict; 413 over 128 KiB; 415 missing JSON media type; 429 rate limited; 500 generic internal error without private details.

Default per-process limits: 20 authentication POST requests per minute/IP; 120 other API POSTs per minute/IP. Retry-After: 60 on 429. These preview limits require a shared store and proxy-aware policy before scaling. Cookies are HttpOnly, SameSite=Lax, Secure on Render/production. Student, auth and instructor responses are no-store. Only allowlisted assets are served; private seeds and archived browser graders are not web assets.
