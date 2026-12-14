# Traditional vs. adaptive evaluation protocol

Based on proposal sections 5.1–5.4. A fixed sequence and an adaptive policy use the same published course version, lesson content, quizzes and mastery threshold. Traditional placement never skips instruction; each submitted quiz completes its fixed step regardless of score, while optional retries are available. Adaptive placement can satisfy competencies; later dependent topics require 80% prerequisite mastery. Agree on this fixed-path advancement policy with the advisor before a study.

## Controlled verification before participant testing

1. Create separate adaptive/traditional **test** accounts; choose one published curriculum version.
2. Give both the same pattern of placement competence. Adaptive should credit mastered topics; traditional should start at topic 1.
3. Submit a below-threshold first quiz. Traditional advances in sequence; adaptive recommends review and blocks dependent topics.
4. Submit a four-out-of-five quiz. Both record exactly 80% mastery. Adaptive unlocks eligible dependent topics.
5. Complete required steps and take the final. Verify it uses distinct item IDs/questions and does not rewrite mastery.
6. Leave another enrolled account unfinished. Ensure completion denominators include it and score-gain denominators do not.
7. Export CSV and verify values against attempt history. Treat generated or controlled data as test data; never present it as observed learning gains.

## Metric definitions

- Enrollment: a student account with an immutable mode and course version.
- Baseline/final pair: first submitted diagnostic and first submitted final for that account; later attempts remain visible but do not replace the analysis pair.
- Gain: final percentage minus placement percentage, in percentage points. Report paired n.
- Finished: at least one final submitted. Completion rate = finished / all enrolled, including non-finishers.
- Mastery: percentage threshold met in a permitted assessment; retained after later lower results. Completion is separate.
- Attempts: recorded topic quiz submissions. Placement and final attempts are reported separately.
- Topic timing: first lesson activity, first completion timestamp, bounded active-time estimate. Placement-satisfied topics can have completion without lesson activity; do not interpret these as zero-time learning.
- Active time: visible-page heartbeats following recent interaction, crediting only consecutive gaps of 5–35 seconds. Reading/attention cannot be verified; multiple tabs and backgrounding can affect the estimate.
- Elapsed time: first final timestamp minus first diagnostic timestamp; includes breaks and time away.
- Review recommendations: recorded recommendation changes to review. Repeated dashboard refreshes do not inflate unchanged recommendations.
- Skipped topics: topics credited by adaptive placement, not lessons physically hidden or removed.

Compare within one course version. Current groups are self-selected; avoid causal claims. For participant testing, agree on assignment, equivalent starting levels, permitted assistance, sample size and study procedure with the advisor. Do not have the same person take both conditions with the same items and interpret them as independent learners. Distinct placement/final banks need human review for comparable outcome coverage and difficulty; separation alone does not prove equivalence.

The proposal permits users or sample data/controlled testing when a full study is infeasible. Preserve that distinction in the final report. Do not fabricate efficacy conclusions from a functioning dashboard.
