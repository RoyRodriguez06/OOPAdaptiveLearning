# Validation record

Local verification on December 13, 2026. These checks validate software behavior, not student learning effectiveness.

- 68 pytest tests: original small-curriculum contract regressions plus full nine-topic session/role, policy, immutable-publication, evaluation, timing, rollback, session-expiry and duplicate-submission tests.
- Served JavaScript files passed Node syntax checks.
- Headless Chrome with separate temporary browser contexts: adaptive placement scored 11.11% (first topic satisfied), Constructors scored 80%, progress showed 2/9 mastered; traditional perfect placement skipped nothing and a failed first quiz advanced the sequence; a separate adaptive student completed the distinct final assessment.
- Instructor signup using the private test setup code, version-separated comparison, topic draft editing and publication of v2 were exercised through the browser. Existing student still saw v1.
- The progress page was checked at 390px for document overflow. Desktop student and instructor comparison screenshots were inspected. No browser JavaScript or console errors remained in the final walkthrough.
- No SQL adapter, real email delivery, actual-user experiment, Render deployment or DNS change was performed. Password recovery and email verification are not present.

The legacy tests deliberately use a separate three-topic fixture; full-platform tests exercise authentication and the actual nine-topic curriculum. Tests do not disable authentication in non-test runtimes. There is no student code execution engine.
