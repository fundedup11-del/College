# Design Document

## Overview

Five capabilities layered onto the existing platform. The guiding approach mirrors the
prior spec: **extend the schema idempotently, then build typed, RLS-safe features**.
Reuse existing clients (`@/lib/supabase/{client,server,admin}`), the curriculum domain
types, and the `is_staff()` helper.

## Schema Additions (all idempotent in `schema.sql`)

### Discovery / catalog (Req 1)
- `courses.published BOOLEAN DEFAULT true` — only published courses appear in the public
  catalog.
- `courses.category TEXT` — used for category filters.
- `courses.outcomes JSONB` — learning outcomes list for the landing page.
- `lessons.is_preview BOOLEAN DEFAULT false` — preview-able lessons for non-enrolled.

### Video resume & transcripts (Req 2)
- `lesson_progress` table: `id UUID PK`, `student_id → students`, `lesson_id → lessons`,
  `course_id`, `position_seconds INTEGER DEFAULT 0`, `duration_seconds INTEGER`,
  `completed BOOLEAN DEFAULT false`, `updated_at`, `UNIQUE(student_id, lesson_id)`.
- `lessons.transcript TEXT` — optional transcript text.

### Sequential unlocking (Req 3)
- Reuse ordering (`*_order`) + `course_levels.locked_by_default`.
- `course_levels.unlock_exam_id TEXT` (nullable) — if set, the level unlocks only when
  that exam is in the student's passed exams.
- Unlock computation is derived in a pure helper from persisted progress (completed
  lessons, passed exams) + ordering; no new state table required.

### Reviews & ratings (Req 4)
- `course_reviews` table: `id UUID PK`, `student_id → students`, `course_id → courses`,
  `rating INTEGER CHECK (1..5)`, `review_text TEXT`, `created_at`, `updated_at`,
  `UNIQUE(student_id, course_id)`.
- Aggregates computed on read (avg + count). Optional: keep `courses.rating` updated via
  a trigger, but reads compute live to stay simple/correct.

### Peer-graded assignments (Req 5)
- `assignments.peer_reviewed BOOLEAN DEFAULT false`, `assignments.peer_reviews_required
  INTEGER DEFAULT 3`.
- `peer_reviews` table: `id UUID PK`, `submission_id → submissions`, `reviewer_id →
  students`, `scores_json JSONB` (per-criterion), `score INTEGER`, `comments TEXT`,
  `created_at`, `UNIQUE(submission_id, reviewer_id)`.
- Assignment of submissions to reviewers is computed on demand (query submissions for the
  course's assignment that the reviewer hasn't authored or reviewed yet, ordered by
  fewest reviews received, limited to N).

## RLS Strategy
- `course_reviews`: public `SELECT` (so catalog/landing can show them); insert/update/
  delete limited to the owning student (`auth.uid() = student_id`) AND only if enrolled —
  enrollment enforced in the route/handler since RLS can't easily join; policy allows
  owner writes, server validates enrollment.
- `lesson_progress`: per-user (`auth.uid() = student_id`) select/insert/update.
- `peer_reviews`: reviewer may insert/select their own (`auth.uid() = reviewer_id`);
  submission authors may read reviews of their submissions via a policy that checks the
  submission's `user_id = auth.uid()`; staff may read all.
- New `courses`/`lessons`/`assignments` columns inherit existing table policies.

## Components & Interfaces

### Catalog (Req 1)
- `src/app/(catalog)/courses/page.tsx` — public catalog (server component fetches
  published courses; client subcomponent handles search/filter). NOTE: avoid clashing
  with the authenticated `/dashboard/courses`. Public route: `/catalog`.
- `src/app/catalog/page.tsx` (public) + `src/app/catalog/[courseId]/page.tsx` (landing).
- Landing reuses curriculum fetch (levels/modules/lessons) read-only; preview lessons
  open without enrollment.
- `src/lib/catalog.ts` — query helpers (list published, get landing data, enroll).

### Video & transcripts (Req 2)
- `src/components/LessonVideoPlayer.tsx` — HTML5 `<video>` wrapper: seeks to saved
  position on load, throttled `timeupdate` persistence, marks complete at ≥90%.
- `src/lib/lessonProgress.ts` — get/save position (maybeSingle), mark complete.
- Transcript panel with client-side search/highlight + click-to-seek (if timestamps
  present; plain text otherwise).

### Unlocking (Req 3)
- `src/lib/unlock.ts` — pure `computeUnlockState(course, progress)` returning per-level/
  module/lesson locked booleans + reason. Used by learn/course pages and to block nav.
- Wire into `CourseContext` assembly so `locked` reflects real prerequisites.

### Reviews (Req 4)
- `src/lib/reviews.ts` — list reviews + aggregates, upsert own review, delete own.
- `src/components/CourseReviews.tsx` — list + star-rating form (enrolled only).
- Surface aggregates in catalog cards and landing pages.

### Peer review (Req 5)
- `src/lib/peerReview.ts` — fetch review queue (assign N), submit a peer review,
  compute/finalize aggregate when threshold met (server/admin client for finalization),
  fetch received reviews for an author.
- `src/app/dashboard/peer-reviews/page.tsx` — reviewer queue + rubric form.
- Author's submission view shows received scores once finalized.

## Data Models
- Extend `src/lib/types/db.ts` with `LessonProgressRow`, `CourseReviewRow`,
  `PeerReviewRow`, and the new columns on `CourseRow`/`LessonRow`/`AssignmentRow`.

## Error Handling
- All new queries check `error`, use `.maybeSingle()` where appropriate, and surface
  empty/loading/error states.
- Finalization (peer aggregate, completion) uses the service-role client only in route
  handlers, never client bundles.

## Testing Strategy
- Unit tests (Vitest) for the pure helpers: `computeUnlockState`, review aggregate math,
  peer-review assignment selection, and ≥90% completion threshold.
- Build/lint/test gates remain green.
