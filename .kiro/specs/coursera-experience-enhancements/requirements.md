# Requirements Document

## Introduction

This feature elevates Tomorrow College toward a Coursera-grade experience by adding five
capabilities on top of the existing platform (curriculum tree, enrollments, progress,
quizzes/exams, assignments, certificates, payments, roles):

1. **Course catalog & discovery** — a public browse/search experience and per-course
   landing pages that drive enrollment.
2. **Video playback with resume & transcripts** — accurate per-lesson video progress,
   auto-completion, and searchable transcripts.
3. **Sequential unlocking / prerequisites** — gate levels, modules, and lessons until
   prior content is completed/passed.
4. **Reviews & ratings** — enrolled students rate and review courses; aggregates feed
   the catalog.
5. **Peer-graded assignments** — submissions distributed to peers for rubric-based review.

All work builds on the existing Supabase schema and Next.js App Router architecture, and
must keep `npm run build`, `npm run lint`, and `npm test` green.

## Requirements

### Requirement 1: Course Catalog & Discovery

**User Story:** As a visitor or student, I want to browse, search, and filter courses and
view a rich landing page, so that I can decide what to enroll in.

#### Acceptance Criteria
1. WHEN a visitor opens the public catalog page THEN the system SHALL list published
   courses with title, subtitle, instructor, rating, duration, price, and cover image.
2. WHEN a user types in the catalog search box THEN the system SHALL filter courses by
   title/subtitle/code/instructor without a full page reload.
3. WHEN a user selects a category and/or level filter THEN the system SHALL narrow the
   list accordingly, and combine filters with search.
4. WHEN a user opens a course landing page THEN the system SHALL display the syllabus
   (levels/modules), learning outcomes, instructor info, aggregate rating, enrollment
   count, and a list of preview-able lessons.
5. WHEN an unauthenticated visitor clicks "Enroll" THEN the system SHALL route them to
   register/login and return them to enrollment afterward.
6. WHEN an authenticated user enrolls from the landing page (free course) THEN the
   system SHALL create an active enrollment and route them into the course.
7. WHEN a course has no data THEN the catalog and landing pages SHALL render safe
   empty/loading/error states.

### Requirement 2: Video Playback with Resume & Transcripts

**User Story:** As a student, I want videos to remember where I stopped and offer
transcripts, so that I can learn efficiently across sessions.

#### Acceptance Criteria
1. WHEN a student plays a lesson video THEN the system SHALL periodically persist the
   playback position for that (student, lesson).
2. WHEN a student reopens a lesson THEN the system SHALL resume from the saved position.
3. WHEN a student watches at least ~90% of a lesson video THEN the system SHALL mark the
   lesson complete in `user_progress`.
4. WHERE a lesson has a transcript THEN the system SHALL display it alongside the video
   and allow text search/jump within it.
5. WHEN playback position queries return zero/multiple rows THEN the system SHALL handle
   them safely (no `.single()` crashes).
6. WHEN a lesson has no video THEN the player area SHALL degrade gracefully to existing
   content (pdf/image/text).

### Requirement 3: Sequential Unlocking & Prerequisites

**User Story:** As a learner on a structured path, I want content to unlock as I progress,
so that I follow the intended sequence.

#### Acceptance Criteria
1. WHEN a course defines ordered levels/modules/lessons THEN the system SHALL lock items
   whose prerequisites are not yet satisfied.
2. WHEN a student completes the required items of a module THEN the system SHALL unlock
   the next module; likewise for levels.
3. WHERE a level requires passing an exam THEN the next level SHALL remain locked until
   that exam is passed.
4. WHEN a locked item is displayed THEN the UI SHALL clearly indicate it is locked and
   why (the unmet prerequisite), and SHALL prevent navigation into it.
5. WHEN an admin/instructor marks an item as always-unlocked THEN the gating SHALL be
   bypassed for that item.
6. WHEN unlock state is computed THEN it SHALL derive from persisted progress, not only
   client memory.

### Requirement 4: Reviews & Ratings

**User Story:** As an enrolled student, I want to rate and review a course, so that others
can judge its quality and instructors get feedback.

#### Acceptance Criteria
1. WHEN an enrolled student submits a rating (1–5) and optional text review THEN the
   system SHALL persist one review per (student, course), upserting on repeat.
2. WHEN reviews exist for a course THEN the system SHALL compute and display the average
   rating and review count on the landing and catalog pages.
3. WHEN a user views a course landing page THEN the system SHALL list recent reviews with
   author display name, rating, and date.
4. IF a non-enrolled user attempts to submit a review THEN the system SHALL deny it.
5. WHEN a student edits or deletes their own review THEN the system SHALL update the
   aggregates accordingly.
6. WHEN review queries fail THEN the system SHALL show a safe empty/error state.

### Requirement 5: Peer-Graded Assignments

**User Story:** As a student, I want my open-ended assignment reviewed by peers against a
rubric, and to review others, so that non-auto-gradable work can be assessed at scale.

#### Acceptance Criteria
1. WHERE an assignment is marked peer-reviewed THEN after a student submits, the system
   SHALL make that submission available for review by other enrolled students.
2. WHEN a student opens the peer-review queue THEN the system SHALL assign them up to N
   submissions (excluding their own) that they have not yet reviewed.
3. WHEN a reviewer scores a submission against the rubric criteria and adds comments THEN
   the system SHALL persist one peer review per (reviewer, submission).
4. WHEN a submission has received the required number of peer reviews THEN the system
   SHALL compute its aggregate score and mark it graded, reflecting status to the author.
5. WHEN a student views their submission THEN the system SHALL show received peer scores
   and feedback once grading completes.
6. IF a student attempts to review their own submission or review the same submission
   twice THEN the system SHALL prevent it.
7. WHEN peer-review RLS applies THEN reviewers SHALL only access submissions assigned for
   review, and authors SHALL only read aggregated results of their own submissions.

## Non-Functional / Cross-Cutting
- All new tables SHALL have RLS policies consistent with the existing model and be added
  idempotently to `schema.sql`.
- All new Supabase column/table references in code SHALL exist in `schema.sql`.
- `npm run build`, `npm run lint`, and `npm test` SHALL remain green.
