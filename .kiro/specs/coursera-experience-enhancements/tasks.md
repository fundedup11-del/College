# Implementation Plan: Coursera Experience Enhancements

Built feature-by-feature (1 → 5). Each feature finishes (schema → lib → UI → verify)
before the next begins. Tasks are small so each completes quickly.

## Feature 1 — Course Catalog & Discovery

- [x] 1.1 Add catalog schema columns to `schema.sql`
  - `courses.published`, `courses.category`, `courses.outcomes JSONB`, `lessons.is_preview` (idempotent `ADD COLUMN IF NOT EXISTS`)
  - _Requirements: 1.1, 1.3, 1.4_
- [x] 1.2 Extend DB types in `src/lib/types/db.ts`
  - Add new columns to `CourseRow`/`LessonRow`
  - _Requirements: 1.1_
- [x] 1.3 Implement `src/lib/catalog.ts` query helpers
  - listPublishedCourses, getCourseLanding(courseId), enrollInCourse(courseId)
  - _Requirements: 1.1, 1.4, 1.6_
- [x] 1.4 Build public catalog page `src/app/catalog/page.tsx` (+ client search/filter)
  - List cards; search by title/subtitle/code/instructor; category + level filters; empty/error states
  - _Requirements: 1.1, 1.2, 1.3, 1.7_
- [x] 1.5 Build course landing page `src/app/catalog/[courseId]/page.tsx`
  - Syllabus, outcomes, instructor, rating/enrollment count, preview lessons, Enroll CTA
  - _Requirements: 1.4, 1.5, 1.6, 1.7_
- [x] 1.6 Verify Feature 1 (build/lint)

## Feature 2 — Video Playback with Resume & Transcripts

- [x] 2.1 Add `lesson_progress` table + `lessons.transcript` to `schema.sql` (+ RLS)
  - _Requirements: 2.1, 2.2, 2.3, 2.4_
- [x] 2.2 Extend DB types with `LessonProgressRow` + `lessons.transcript`
  - _Requirements: 2.1_
- [x] 2.3 Implement `src/lib/lessonProgress.ts` (get/save position via maybeSingle, mark complete)
  - _Requirements: 2.1, 2.2, 2.3, 2.5_
- [x]* 2.4 Unit test the ≥90% completion threshold helper
  - _Requirements: 2.3_
- [x] 2.5 Build `src/components/LessonVideoPlayer.tsx` (resume, throttled save, ≥90% complete, graceful no-video)
  - _Requirements: 2.1, 2.2, 2.3, 2.6_
- [x] 2.6 Add transcript panel with search + click-to-seek
  - _Requirements: 2.4_
- [x] 2.7 Wire the player into the learn page
  - _Requirements: 2.1, 2.2, 2.6_
- [x] 2.8 Verify Feature 2 (build/lint/test)

## Feature 3 — Sequential Unlocking & Prerequisites

- [x] 3.1 Add `course_levels.unlock_exam_id` to `schema.sql`
  - _Requirements: 3.3, 3.5_
- [x] 3.2 Implement pure `src/lib/unlock.ts` `computeUnlockState(course, progress)`
  - _Requirements: 3.1, 3.2, 3.3, 3.6_
- [x]* 3.3 Unit test `computeUnlockState`
  - _Requirements: 3.1, 3.2, 3.3_
- [x] 3.4 Apply unlock state in `CourseContext` assembly (set `locked` from prerequisites)
  - _Requirements: 3.1, 3.2, 3.6_
- [x] 3.5 Reflect locked state + reason in learn/course UI and block navigation
  - _Requirements: 3.4, 3.5_
- [x] 3.6 Verify Feature 3 (build/lint/test)

## Feature 4 — Reviews & Ratings

- [x] 4.1 Add `course_reviews` table to `schema.sql` (+ RLS: public read, owner write)
  - _Requirements: 4.1, 4.2, 4.3, 4.4_
- [x] 4.2 Extend DB types with `CourseReviewRow`
  - _Requirements: 4.1_
- [x] 4.3 Implement `src/lib/reviews.ts` (list+aggregate, upsert own w/ enrollment check, delete own)
  - _Requirements: 4.1, 4.2, 4.4, 4.5, 4.6_
- [x]* 4.4 Unit test the aggregate (avg/count) math
  - _Requirements: 4.2_
- [x] 4.5 Build `src/components/CourseReviews.tsx` (list + star form, enrolled-only)
  - _Requirements: 4.1, 4.3, 4.4, 4.5_
- [x] 4.6 Surface aggregate rating in catalog cards + landing page
  - _Requirements: 4.2_
- [x] 4.7 Verify Feature 4 (build/lint/test)

## Feature 5 — Peer-Graded Assignments

- [x] 5.1 Add `assignments.peer_reviewed`/`peer_reviews_required` + `peer_reviews` table (+ RLS)
  - _Requirements: 5.1, 5.3, 5.7_
- [x] 5.2 Extend DB types with `PeerReviewRow` + new assignment columns
  - _Requirements: 5.1_
- [x] 5.3 Implement `src/lib/peerReview.ts` (queue assignment, submit review, finalize aggregate, fetch received)
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_
- [x]* 5.4 Unit test the queue-selection logic (exclude own/already-reviewed, limit N)
  - _Requirements: 5.2, 5.6_
- [x] 5.5 Build reviewer queue page `src/app/dashboard/peer-reviews/page.tsx` (rubric form)
  - _Requirements: 5.2, 5.3, 5.6_
- [x] 5.6 Finalize grading route + show received scores on the author's submission view
  - _Requirements: 5.4, 5.5_
- [x] 5.7 Verify Feature 5 (build/lint/test)

## Notes
- `*` tasks are optional unit tests.
- Schema edits are idempotent; apply the updated `schema.sql` to Supabase after each
  feature that changes it.
