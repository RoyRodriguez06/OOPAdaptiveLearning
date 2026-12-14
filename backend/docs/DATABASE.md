# Database integration contract

Implement the Python `Repository` protocol in `backend/app/repositories/base.py`. The team branches did not contain an implemented schema, migration, or adapter at integration time. `backend/app/repositories/sql_repository.py` deliberately raises `NotImplementedError`; no vendor or schema has been chosen. Configure construction in `backend/run.py` and pass the adapter to `create_app(repository=...)`. Routes and `LearningService` do not change. Set `persistent=True` only for shared durable storage. Keep credentials in environment configuration and never log them.

## Records and methods

| Method | Contract |
|---|---|
| transaction(student_id=None) | Context manager; atomic commit on success, rollback on any exception; serialize concurrent updates for the same student. Must support nested calls (dashboard/progress inside assessment). Nested contexts join the same transaction, never commit independently. |
| get_topics() | All topics sorted by topic_id, each a dict with topic_id, title, description, prerequisites (list of integer IDs), lesson (content/format dict with optional public blocks, outcomes, video_url; see API.md). |
| get_topic(topic_id) | Same dict or None. |
| get_questions(topic_id) | List of private question dicts: question_id, question, options label-to-text dict, answer valid label. |
| get_diagnostic_questions() | Same question dicts plus topic_id; initial diagnostic uses every quiz question. Always nonempty and IDs unique. |
| create_student(name) | Atomically create student with generated integer ID, name, ISO UTC created_at, diagnostic_completed=False; return its dict. |
| get_student(student_id) | Student dict or None. |
| mark_diagnostic_completed(student_id) | Set diagnostic_completed=True inside current transaction. |
| get_progress(student_id) | Return a Progress dataclass for every current topic; synthesize not_started/null scores if no row exists. |
| update_progress(student_id, progress) | Upsert one topic's Progress within current transaction. |
| add_attempt(student_id, attempt) | Append an immutable attempt and topic results atomically. Generate a unique positive integer attempt_id and UTC created_at (ISO 8601); return the full record with student_id. Input includes kind (`quiz`, `diagnostic`, `final`), nullable topic_id, correct_count, question_count, score, and topic_results (topic_id, correct_count, question_count, score, state, passed). |
| get_attempts_for_student(student_id) | All attempts ordered by created_at then attempt_id, oldest first. |

Return detached records so callers cannot accidentally mutate stored data. Service validates student existence before progress/attempt operations. Repository failures propagate to a generic 500; never leak connection strings or SQL details. Student creation must remain safe across workers; use database-generated IDs. Use connection pooling supported by the chosen database library, parameterized queries, migrations, and foreign keys.

## Invariants to map to your schema

Use unique positive integer IDs; preserve starter topic IDs `1`–`3` and question IDs `101`–`302` from the server seed. Require valid topic/student references, one progress row per student/topic, unique prerequisite edges, valid option labels and private answer labels, valid states, scores in 0–100, and `0 <= correct_count <= question_count` with a positive question count. An attempt's assessment kind and nullable topic must agree. Index history lookup by student and creation order. Store state and `passed` independently so mastery retained from an earlier attempt is not confused with passing this attempt. Keep quiz/prerequisite and diagnostic/progress updates in one unit of work, including any transactional reads used to determine the next recommendation. Do not expose answer keys in public views. Agree on assessment versioning before using changing content with real students.

## SQL teammate handoff checklist

Provide the SQL dialect and server version, complete DDL/schema, primary/foreign keys and constraints, migration and seed scripts, the ORM/driver choice, a schema-to-record mapping, local database setup instructions, and secure environment variable names for connection details. Include curriculum/questions/options/private answer seeds with the existing IDs and the complete prerequisite graph. Explain transaction isolation, student locking, nested transaction behavior, pooling, backup/restore, and test database provisioning. Share credentials securely outside source control.

Deliver the adapter in `backend/app/repositories/sql_repository.py`, any driver requirement in `backend/requirements.txt`, your migration and seed files (with a documented location and private seed setup), configuration names in `backend/.env.example`, and SQL integration tests in `backend/tests/`. Test restart persistence, per-student isolation, migration, concurrent submissions from separate connections, and rollback after a failure between progress and attempt writes. The existing API/MemoryRepository tests provide the baseline behavior. Integrate repository construction in `backend/run.py`; do not add SQL to routes or service methods. Authentication and authorization need a separate team agreement before production use.
