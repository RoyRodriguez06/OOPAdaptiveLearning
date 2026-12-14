# Validation record

## One-time baseline and quiz-first progression

- 91 pytest tests passed, including one-time baseline enforcement in both paths, exact request replays, stale sessions, two concurrent baseline submissions, and direct quiz-first mastery without a lesson activity event.
- Chromium walkthrough verified that revisiting or refreshing a completed baseline opens the saved result, a second open tab cannot create another baseline result, an adaptive student can master the first topic directly with an 80% quiz score, locked topics have no quiz shortcut, and the traditional fixed sequence remains.
- Dashboard quiz shortcuts fit a 390px viewport. No uncaught browser JavaScript errors occurred.
- Instructor CSV button renamed to “Export results”; export fields and privacy behavior are unchanged.
- This change set is prepared separately from the live deployment; publishing it restarts the temporary-memory service.

## Guided lesson rebuild

- 86 pytest tests passed. The suite covers policy, access, assessment receipt idempotency, publication, resource and practice round trips, and rejection of malformed practice without changing the draft.
- All nine runnable examples compiled with `javac --release 11` and printed exactly the displayed output. A comparison against the repository baseline found no changes to the 81 official questions, learning outcomes, resources, or topic relationships.
- Chromium walkthrough on an isolated localhost preview: at 390px, keyboard input selected answers, submitted a practice response, and opened its hint with no document overflow. At desktop width, the alias practice gave distinct feedback and revealed its worked solution without adding an attempt. Placement back/review preserved selections; a simulated connection failure retained answers and retry recorded one result. A low adaptive quiz score left the next lesson locked; a low traditional score advanced to Constructors. The final and instructor routes remained gated for the adaptive student.
- Instructor browser flow rejected malformed practice JSON, saved reading and video metadata without losing practice, and published a new snapshot. The original learner kept the original reading; a new learner saw the new reading, video embed URL and external fallback link. Third-party video playback was not tested and teammate resources have not been added.
- No SQL integration, deployment, or student learning-effectiveness study was run for the rebuild.

## Earlier platform verification

Local verification on December 13, 2026. These checks validate software behavior, not student learning effectiveness.

- 68 pytest tests: original small-curriculum contract regressions plus full nine-topic session/role, policy, immutable-publication, evaluation, timing, rollback, session-expiry and duplicate-submission tests.
- Served JavaScript files passed Node syntax checks.
- Headless Chrome with separate temporary browser contexts: adaptive placement scored 11.11% (first topic satisfied), Constructors scored 80%, progress showed 2/9 mastered; traditional perfect placement skipped nothing and a failed first quiz advanced the sequence; a separate adaptive student completed the distinct final assessment.
- Instructor signup using the private test setup code, version-separated comparison, topic draft editing and publication of v2 were exercised through the browser. Existing student still saw v1.
- The progress page was checked at 390px for document overflow. Desktop student and instructor comparison screenshots were inspected. No browser JavaScript or console errors remained in the final walkthrough.
- No SQL adapter, real email delivery, actual-user experiment, Render deployment or DNS change was performed. Password recovery and email verification are not present.

The legacy tests deliberately use a separate three-topic fixture; full-platform tests exercise authentication and the actual nine-topic curriculum. Tests do not disable authentication in non-test runtimes. There is no student code execution engine.
