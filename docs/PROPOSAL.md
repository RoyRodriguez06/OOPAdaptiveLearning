# Approved-proposal implementation checklist

Reference: the supplied Senior Project Semester 1 Project Plan, Adaptive Learning System for Object-Oriented Programming. This is a software implementation checklist, not a claim that the thesis, evaluation study, or production deployment is finished.

| Proposal section | Implemented software | Remaining team work |
|---|---|---|
| 3.2–3.3 Student flow | Account/session, placement, personalized/fixed paths, lessons, quizzes, feedback, scores, progress/history | Content usability review and participant acceptance testing |
| 3.3 Instructor features | Protected instructor workspace, draft topic/lesson/outcome/prerequisite editing, question bank, student progress | Approve instructors and real content-management workflow |
| 3.4 Adaptation | 80% threshold, mastery retention, prerequisites, placement credit, review recommendations | Advisor review of final rules and practical assessment validity |
| 3.5 Content | Nine OOP units, outcomes, original Java examples, 45 quiz + 18 placement + 18 final questions | Human curriculum review, calibration and approval of scope |
| 3.6 Minimal interface | Shared team design, clear next step, path cards, feedback and responsive student/instructor screens | Broader device and accessibility acceptance review |
| 4.4 SQL storage | Complete expanded repository seam; temporary memory implementation | Teammate's SQL adapter, schema, migrations and persistent integration tests |
| 5.2 Evaluation records | Scores, attempts, completion/mastery, timing estimate, recommendation changes | Persist records and agree on study protocol/retention |
| 5.3 Comparison | Traditional and adaptive policies, version-separated comparison, group sizes and CSV | Approved controlled scenarios and/or participant data |
| 5.4 Semester 2 evaluation | Reporting and controlled software tests | Conduct evaluation, analyze results, write findings and final presentation |

## Scope decisions

Traditional students take all lessons in order; a valid submitted quiz completes each step, with optional retries. Both modes retain the same mastery standard. This is an explicit implementation choice, because the proposal does not dictate failed-quiz progression in the fixed path. Enrollment mode is self-selected in the preview; randomized allocation is not claimed.

Public-facing role checks, cookie sessions, password hashing and CSRF protection are included as necessary engineering support. Accounts are described as future work in the proposal, so they should not displace evaluation work in the thesis narrative. XP, streaks, badges, AI tutoring, code execution and LMS integrations are not required by this implementation. The review/challenge module is optional in the proposal; the separate final assessment provides a course-level check without inventing another required topic.

## What is not yet complete

Persistent database integration, real-user research, validated learning effectiveness, password recovery/email delivery, production operations, final thesis and presentation. Do not describe test fixtures or browser walkthroughs as evidence of actual student learning gains. No merge or live deployment is part of this branch.
