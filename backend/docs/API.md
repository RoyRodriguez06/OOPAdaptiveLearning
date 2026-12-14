# Frontend API contract

Base URL: same-origin `/api` (`http://127.0.0.1:5050/api` using the README command). API responses are JSON. Send `Content-Type: application/json` for POST. IDs are positive integers; answer object keys are decimal question IDs as strings. No authentication is implemented: student IDs identify records, not authenticated sessions. Use test names only. Records reset on server restart in memory mode. CORS is not authentication.

## Endpoints

| Method | Path (relative to /api) | Success response | Status |
|---|---|---|---|
| GET | /health | `{"status":"ok","service":"adaptive-oop-learning"}` | 200 |
| GET | /topics | `{"topics":[Topic,...]}` | 200 |
| GET | /topics/{topic_id} | `{"topic":Topic}` | 200 |
| GET | /topics/{topic_id}/quiz | `{"topic_id":1,"topic_title":"Classes and Objects","questions":[Question,...]}` | 200 |
| GET | /diagnostic | `{"questions":[DiagnosticQuestion,...]}` | 200 |
| POST | /students | `{"student":Student}` | 201 |
| GET | /students/{student_id}/dashboard | Dashboard | 200 |
| POST | /students/{student_id}/diagnostic | AssessmentResult | 200 |
| POST | /students/{student_id}/final | AssessmentResult | 200 |
| POST | /students/{student_id}/topics/{topic_id}/quiz | AssessmentResult | 200 |
| GET | /students/{student_id}/progress | ProgressResponse | 200 |
| GET | /students/{student_id}/attempts | `{"attempts":[Attempt,...]}` | 200 |

The root `/` serves the team student frontend, not the old Flask preview site. Existing `/api` endpoints and numeric starter topic/question IDs are unchanged. Topic GET includes the lesson; quiz GET returns public questions even for locked quizzes, but only eligible students can submit. The final assessment reuses the public question set from `GET /diagnostic`.

## Data shapes

```json
{
  "topic_id": 1,
  "title": "Classes and Objects",
  "description": "Learn the basic relationship between classes and objects.",
  "prerequisites": [],
  "lesson": {"content": "Lesson text", "format": "plain_text"}
}
```

`lesson.blocks` (optional) is an ordered list of objects with one of `h`, `p`, `list`, `code` (plus optional `label`), or `tip`. `list` and `lesson.outcomes` are arrays of strings. `lesson.video_url` is an optional HTTPS URL. Display authored text as text, not as HTML. Fall back to `lesson.content` when blocks are absent.

Question: `{"question_id":101,"question":"What is a class?","options":{"A":"A blueprint for creating objects","B":"A loop","C":"A database","D":"An error message"}}`.
DiagnosticQuestion adds `"topic_id":1`. Render option text as text, not HTML. No endpoint returns answer keys or per-question correctness.

Student: `{"student_id":1,"name":"Selina","created_at":"2026-10-03T22:00:00+00:00","diagnostic_completed":false}`.
Dates are ISO 8601 UTC. Student POST accepts exactly `{"name":"Selina"}`; trimmed name length is 1–100 characters. There is no uniqueness restriction on names.

Progress item: `{"topic_id":1,"state":"in_progress","best_score":50.0,"latest_score":50.0,"unlocked":true}`. State is `not_started`, `in_progress`, or `mastered`. Unattempted scores are null. `unlocked` means all prerequisites are mastered; a completed diagnostic is also required to submit quizzes.

Recommendation: `{"action":"review","topic_id":1,"reason":"Review and retry"}`. Actions:

- `take_diagnostic`: topic_id null; diagnostic has not been completed.
- `review`: retry the given eligible topic with prior unsuccessful performance.
- `start_topic`: begin the given eligible topic.
- `completed`: topic_id null; every topic is mastered.

ProgressResponse: `{"mastery_threshold":80,"progress":[ProgressItem,...],"recommendation":Recommendation}`.
Dashboard adds `"student":Student` and `"final_unlocked":false` to ProgressResponse. `final_unlocked` is true only after a completed diagnostic and mastery of every current topic.

Attempt: `{"attempt_id":1,"student_id":1,"kind":"quiz","topic_id":1,"correct_count":2,"question_count":2,"score":100.0,"topic_results":[{"topic_id":1,"state":"mastered","passed":true,"correct_count":2,"question_count":2,"score":100.0}],"created_at":"2026-10-03T22:00:00+00:00"}`.
`diagnostic` and `final` attempts have `topic_id:null` and one result per assessed topic. `state` is the mastery snapshot at submission. `passed` is whether that topic’s **current attempt** met the threshold; it can be false even when mastery was earned earlier. History is sorted oldest first, and records never contain submitted selections or answer keys. For refreshable results, find `attempt_id` in the current student's history, not in local scoring data.

AssessmentResult: `{"attempt":Attempt,"mastery_threshold":80,"progress":[ProgressItem,...],"recommendation":Recommendation}`.

## Submission examples and rules

Quiz request for topic 1:
```json
{"answers":{"101":"C","102":"B"}}
```
Diagnostic request:
```json
{"answers":{"101":"C","102":"B","201":"D","202":"B","301":"B","302":"D"}}
```
These examples follow the supplied starter curriculum. The frontend obtains IDs and available labels from GET responses. It sends selected labels and never an official score or mastery value. The backend requires exactly all question IDs for that assessment and one valid, case-sensitive option label per question. Missing, extra, wrong-type, or invalid options yield 400 with no writes. Extra root fields are rejected. Questions cannot be partially submitted.

Scoring uses correct/total × 100; response percentages round to two decimal places. Mastery compares the unrounded fraction against 80%. Current two-question quizzes can yield only 0%, 50%, or 100%; add questions for finer measurement. Overall diagnostic score is weighted by question count. Topic diagnostic performance is evaluated independently. Diagnostic can establish mastery without prior prerequisites; dependent quizzes still require every prerequisite to be mastered. Unsuccessful diagnostic topics become in_progress. Diagnostic retakes are allowed and append history.

Mastery is retained after later lower scores; latest_score updates and best_score never decreases. The recommendation chooses eligible in_progress topics first, then other eligible unmastered topics, breaking ties by ascending topic ID. This supports new topics with arbitrary acyclic prerequisite lists.

The final assessment is an additional team UI flow. It accepts the same payload as the diagnostic, is gated on `final_unlocked`, and appends a scored attempt without changing progress, mastery, or the recommendation.

## Error contract

```json
{"error":{"code":"prerequisites_not_met","message":"Master prerequisite topics first","details":{"missing_topic_ids":[1]}}}
```

| HTTP | Codes / conditions |
|---|---|
| 400 | invalid_request, invalid_name, invalid_answers, invalid_option; bad_request for malformed JSON |
| 403 | diagnostic_required, prerequisites_not_met, final_locked |
| 404 | student_not_found, topic_not_found; not_found for unknown routes |
| 405 | method_not_allowed |
| 413 | request_entity_too_large (64 KiB request limit) |
| 415 | unsupported_media_type (POST without JSON Content-Type) |
| 500 | internal_error; private error details are not returned |

`details` is optional. invalid_answers details include missing and unknown ID arrays. Student/topic checks precede scoring and prerequisite checks precede answer validation. OPTIONS preflight is supported. Only origins listed in FRONTEND_ORIGINS receive CORS permission; credentials/cookies are currently disabled.

POST retries are not idempotent: a successful repeat creates another attempt. Disable double submission in the UI; agree on idempotency keys before adding automatic retries. No pagination, enrollment, deletion, or assessment versioning is implemented yet.
