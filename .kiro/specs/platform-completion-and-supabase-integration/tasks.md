# Implementation Plan: Platform Completion and Supabase Integration

## Overview

This plan completes and corrects the Tomorrow College Next.js 14 + Supabase platform. The work is deliberately broken into many small, self-contained steps so each one can be completed quickly and independently, one at a time, even with intermittent network conditions.

Implementation language: **TypeScript** (Next.js 14 App Router) plus **SQL** for the Supabase schema.

Ordering follows the dependency chain requested: schema first, then Supabase clients/env, then auth/middleware, then per-feature wiring (curriculum, student flows, certificates, community/notifications, admin, instructor, payments), and finally build/lint cleanup. Each task references the requirement clauses it satisfies.

## Tasks

- [x] 1. Author the authoritative, idempotent `schema.sql`
  - [x] 1.1 Define the canonical `students` profile table
    - In `schema.sql`, define `students` with `id UUID PK → auth.users`, `email`, `first_name`, `last_name`, `full_name`, `plan`, `role` (`student|instructor|admin`, default `student`), `status`, `location`, `avatar_url`, `enrolled_at`
    - _Requirements: 1.1, 1.3_

  - [x] 1.2 Define `courses`, `course_levels`, and `course_modules` tables
    - Add `courses` (TEXT PK + metadata columns), `course_levels` (FK → courses, `level_order`, `locked_by_default`), `course_modules` (FK → course_levels, `module_order`)
    - Add foreign keys with appropriate ON DELETE behavior
    - _Requirements: 1.1, 1.5_

  - [x] 1.3 Define `lessons`, `quizzes`, and `quiz_questions` tables
    - `lessons` (FK → course_modules; `video_url`, `pdf_url`, `image_url`, `content`, `mins`, `lesson_order`)
    - `quizzes` (FK → course_modules; `passing_score`), `quiz_questions` (FK → quizzes; `options_json JSONB`, `correct_answer_idx`, `question_order`)
    - _Requirements: 1.1, 1.2, 1.5_

  - [x] 1.4 Define `assignments`, `exams`, and `course_certifications` tables
    - `assignments` (FK → course_levels; `rubric_json JSONB`, `instructions`, `due`, `time_est`)
    - `exams` (FK → course_levels; `duration_mins`, `passing_score`, `attempts_allowed`)
    - `course_certifications` (FK → course_levels; `requirement`, `icon`, `color`)
    - _Requirements: 1.1, 1.2, 1.5_

  - [x] 1.5 Define `enrollments` and `user_progress` tables with unique constraints
    - `enrollments` with `UNIQUE(student_id, course_id)`; `user_progress` with `completed_lessons JSONB`, `passed_exams JSONB`, `overall_percentage`, `UNIQUE(student_id, course_id)`
    - _Requirements: 1.1, 1.4, 1.5_

  - [x] 1.6 Define `quiz_results`, `exam_results`, and `submissions` tables with unique constraints
    - `quiz_results` and `exam_results` (FK → students/courses)
    - `submissions` with `file_url`, `graded`, `grade`, `feedback` and `UNIQUE(user_id, assignment_id)`
    - _Requirements: 1.1, 1.4, 1.5_

  - [x] 1.7 Define `certificates`, `notifications`, and `messages` tables
    - `certificates` with `verification_hash UNIQUE`, `cert_title`, and `UNIQUE(student_id, level_id)`
    - `notifications` (FK → students; `read` default false), `messages` (`sender_id`, nullable `recipient_id` for community channel)
    - _Requirements: 1.1, 1.2, 1.4, 1.5_

  - [x] 1.8 Make the schema idempotent and re-runnable
    - Wrap table creation in `CREATE TABLE IF NOT EXISTS`, use `ADD COLUMN IF NOT EXISTS` for backfilled columns, and `DROP POLICY IF EXISTS` before each policy
    - _Requirements: 1.6_

  - [x] 1.9 Add the `public.is_staff()` SECURITY DEFINER helper
    - Returns whether the current `auth.uid()` has role `admin`/`instructor` by reading `students.role`
    - _Requirements: 2.1_

  - [x] 1.10 Enable RLS and add curriculum read policies
    - Enable RLS on all public tables; add `SELECT USING (true)` reads and `is_staff()`-gated writes for curriculum tables (`courses`, `course_levels`, `course_modules`, `lessons`, `quizzes`, `quiz_questions`, `assignments`, `exams`, `course_certifications`)
    - _Requirements: 2.1, 2.3_

  - [x] 1.11 Add per-user RLS policies
    - For `user_progress`, `quiz_results`, `exam_results`, `submissions`, `enrollments`, `notifications`: `USING (auth.uid() = <owner_col>)` for select/insert/update; deny other users' rows
    - _Requirements: 2.1, 2.2_

  - [x] 1.12 Add `students`, `certificates`, and `messages` RLS policies
    - `students`: select/update own row, staff select-all via helper, insert own row on signup
    - `certificates`: public `SELECT` (verification), owner/service-role insert/update
    - `messages`: select where participant or community, insert where `sender_id = auth.uid()`
    - _Requirements: 2.1, 2.4_

  - [x] 1.13 Reconcile live database and document migrations
    - Inspect the live Supabase tables, diff against `schema.sql`, and write the required migration steps to a `MIGRATIONS.md` document in the spec/project
    - _Requirements: 1.7_

- [x] 2. Build the Supabase client architecture and env validation
  - [x] 2.1 Implement `src/lib/env.ts` env validation
    - Validate presence of `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`; throw a descriptive error if missing; never expose service role via `NEXT_PUBLIC_`
    - _Requirements: 3.4, 3.5_

  - [x] 2.2 Implement the browser client `src/lib/supabase/client.ts`
    - Export `createBrowserSupabase()` (anon key) and a shared `supabase` instance
    - _Requirements: 3.1_

  - [x] 2.3 Implement the server client `src/lib/supabase/server.ts`
    - Export `createServerSupabase()` using auth-helpers bound to request cookies
    - _Requirements: 3.2_

  - [x] 2.4 Implement the admin client `src/lib/supabase/admin.ts`
    - Use `import 'server-only'`; create service-role client with `auth.persistSession: false`
    - _Requirements: 3.3, 3.5_

  - [x] 2.5 Convert `src/lib/supabase.ts` to a backward-compatible re-export
    - `export { supabase } from './supabase/client'` so existing `@/lib/supabase` imports keep working
    - _Requirements: 3.1_

  - [x] 2.6 Add DB row type definitions `src/lib/types/db.ts`
    - Document snake_case/`*_json`/`*_order` row shapes returned by Supabase for use by mapping functions
    - _Requirements: 1.2_

- [x] 3. Checkpoint - schema and clients
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement authentication, roles, and route protection
  - [x] 4.1 Implement `src/middleware.ts`
    - Refresh the Supabase session cookie via `createMiddlewareClient`; guard `/dashboard/**` and `/instructor/**`; scope `matcher` to protected paths
    - _Requirements: 4.5, 4.6_

  - [x] 4.2 Implement role resolution helper `src/lib/auth/roles.ts`
    - Resolve authoritative role from the `students.role` column server-side; provide a typed helper used by guards and redirects
    - _Requirements: 4.7_

  - [x]* 4.3 Write unit test for role resolution helper
    - Test student/instructor/admin resolution and missing-row fallback
    - _Requirements: 4.7_

  - [x] 4.4 Fix role-based redirect on the student login page
    - Route by resolved role (`admin` → `/dashboard/admin`, `instructor` → `/instructor`, else `/dashboard`); fix the bug routing students to `/instructor`
    - _Requirements: 4.2_

  - [x] 4.5 Wire the admin and instructor login pages
    - Authenticate and route `/login/admin` and `/login/instructor` to the correct dashboards using resolved role
    - _Requirements: 4.2_

  - [x] 4.6 Complete registration profile-row creation and email verification
    - On register, create the auth user and a `students` row (role `student`) and handle email verification redirect via `NEXT_PUBLIC_SITE_URL`
    - _Requirements: 4.1_

  - [x] 4.7 Complete forgot-password and reset-password flows
    - Send the reset email and complete the reset on `/forgot-password` and `/reset-password`
    - _Requirements: 4.3_

  - [x] 4.8 Fix `AuthHashHandler` and `/verify-success`
    - Process the auth callback/hash without errors and establish the session
    - _Requirements: 4.4_

  - [x] 4.9 Add server-side role guard to the `/dashboard` layout
    - Redirect unauthenticated users to login using the server client
    - _Requirements: 4.5, 4.6_

  - [x] 4.10 Add server-side role guard to the `/dashboard/admin` layout
    - Deny non-admins and redirect to `/dashboard`
    - _Requirements: 4.6, 9.6_

  - [x] 4.11 Add server-side role guard to the `/instructor` layout
    - Deny non-instructors and redirect to `/dashboard`
    - _Requirements: 4.6, 10.4_

- [x] 5. Checkpoint - authentication and route protection
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Repair curriculum loading in `CourseContext`
  - [x] 6.1 Replace the stray `profiles` reference with `students`
    - Fix `supabase.from("profiles")` lookup to use the canonical `students` table
    - _Requirements: 1.3_

  - [x] 6.2 Implement DB-row → domain-type mapping functions
    - Translate snake_case rows to the camelCase Course/Level/Module/Lesson/Quiz/Assignment/Exam/Certification shapes
    - _Requirements: 5.1, 5.4_

  - [x]* 6.3 Write unit tests for the mapping functions
    - Cover ordering fields and `*_json` parsing edge cases
    - _Requirements: 5.1, 5.4_

  - [x] 6.4 Fetch and assemble the curriculum tree in defined order
    - Fetch courses, levels, modules, lessons, quizzes, questions, assignments, exams, certifications and assemble ordered by `*_order`
    - _Requirements: 5.1, 5.4_

  - [x] 6.5 Add `loadError` state plus empty/loading handling
    - Capture errors per fetch group, expose `loadError`, and render empty/loading states instead of crashing
    - _Requirements: 5.2, 5.3_

  - [x] 6.6 Guard `certification` updates against undefined
    - Only spread `certification` when defined; remove the unsafe non-null assertion
    - _Requirements: 5.1_

- [x] 7. Implement student learning flows
  - [x] 7.1 Fix and persist lesson progress
    - Replace `.single()` with `.maybeSingle()` in `updateLessonProgress`; upsert to `user_progress` on `student_id, course_id`; reflect in UI
    - _Requirements: 6.1, 6.5_

  - [x] 7.2 Record quiz results
    - Persist score, pass/fail, and answers to `quiz_results`; update module completion state
    - _Requirements: 6.2_

  - [x] 7.3 Record exam results and certification eligibility
    - Persist to `exam_results`, update `passed_exams`, and recompute certification eligibility
    - _Requirements: 6.3_

  - [x] 7.4 Persist assignment/project submissions
    - Upsert to `submissions` on `user_id, assignment_id` (text or file URL); reflect pending/submitted/graded status
    - _Requirements: 6.4_

  - [x] 7.5 Display accurate progress percentages on the progress page
    - Derive completion percentages from persisted `user_progress`
    - _Requirements: 6.6_

- [x] 8. Checkpoint - curriculum and student flows
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement certificates
  - [x] 9.1 Issue certificates with a unique verification hash
    - On level/course completion, upsert to `certificates` on `student_id, level_id` with a generated `verification_hash`
    - _Requirements: 7.1, 7.5_

  - [x]* 9.2 Write unit test for certificate hash generation
    - Verify uniqueness/stability of the hash for given inputs
    - _Requirements: 7.1_

  - [x] 9.3 Create a certificate-earned notification
    - Persist a `notifications` row for the student when a certificate is issued
    - _Requirements: 7.1, 8.3_

  - [x] 9.4 List issued certificates on the certificates page
    - Query and render the signed-in student's certificates
    - _Requirements: 7.2_

  - [x] 9.5 Implement certificate PDF/image download
    - Generate a downloadable PDF/image from the certificate record
    - _Requirements: 7.3_

  - [x] 9.6 Implement the public verification page `/certificates/verify/[id]`
    - Look up by id/hash and render valid details or a clear not-found/invalid state
    - _Requirements: 7.4_

- [x] 10. Implement community and notifications
  - [x] 10.1 Load community messages
    - Load public-channel messages and direct messages the user participates in
    - _Requirements: 8.1_

  - [x] 10.2 Send community/direct messages
    - Persist a message with `sender_id = auth.uid()` and display per policy
    - _Requirements: 8.2_

  - [x] 10.3 List notifications and allow marking read
    - Render the user's notifications and implement read-marking
    - _Requirements: 8.4_

- [x] 11. Implement admin features
  - [x] 11.1 Switch the admin students API to the service-role client
    - Use `supabaseAdmin`, verify caller via server client and authoritative `students.role`, select existing columns; deny non-admins
    - _Requirements: 9.1, 2.5, 9.6_

  - [x] 11.2 Wire the admin students management page
    - List all students from the privileged route and enable management actions
    - _Requirements: 9.1_

  - [x] 11.3 Wire admin course management
    - Persist create/update/delete to the curriculum tables and reflect in the app
    - _Requirements: 9.2_

  - [x] 11.4 Wire admin assignment management
    - Persist assignment changes so they appear for students
    - _Requirements: 9.3_

  - [x] 11.5 Wire admin analytics
    - Display metrics derived from real data without query errors
    - _Requirements: 9.4_

  - [x] 11.6 Wire the admin payments page
    - Display payment/enrollment records from the database
    - _Requirements: 9.5_

- [x] 12. Implement instructor features
  - [x] 12.1 Wire instructor courses/students/messages pages
    - Load relevant data without query errors
    - _Requirements: 10.1_

  - [x] 12.2 Implement submission grading
    - Persist grade/feedback and mark `submissions.graded`; reflect updated status to the student
    - _Requirements: 10.2_

  - [x] 12.3 Implement instructor messaging to students
    - Persist and deliver direct messages per policy
    - _Requirements: 10.3_

- [x] 13. Implement PeachPayments routes
  - [x] 13.1 Harden the checkout route
    - Validate required `PEACHPAYMENTS_*` env vars and return a descriptive error if missing; create the checkout session with server-only credentials
    - _Requirements: 11.1, 11.4_

  - [x] 13.2 Implement payment verification
    - Confirm status with the provider, then update `students.plan` and create/activate the `enrollments` row via `supabaseAdmin`; reject failed/tampered payments
    - _Requirements: 11.2, 11.3_

  - [x] 13.3 Implement the webhook route
    - Validate signature/authenticity before mutating state; make handling idempotent on repeated deliveries
    - _Requirements: 11.2, 11.5_

- [x] 14. Checkpoint - features wired
  - Ensure all tests pass, ask the user if questions arise.

- [x] 15. Error elimination and build health
  - [x] 15.1 Remove the unused `firebase` dependency
    - Remove `firebase` from `package.json` and any stray imports
    - _Requirements: 12.4_

  - [x] 15.2 Resolve type and runtime errors so `npm run build` passes
    - Fix type errors and uncaught runtime exceptions across repaired pages; ensure previously broken/missing pages render completely
    - _Requirements: 12.1, 12.3, 12.6_

  - [x] 15.3 Resolve lint errors so `npm run lint` passes
    - Fix lint errors with zero remaining errors
    - _Requirements: 12.2_

  - [x] 15.4 Document required environment variables
    - Document all required vars in `.env.local`/`README` for correct configuration
    - _Requirements: 12.5_

- [x] 16. Final checkpoint - build, lint, and smoke paths
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional (unit tests) and can be skipped for a faster MVP.
- The design has no formal "Correctness Properties" section, so this plan uses focused unit tests plus the build/lint verification gates rather than property-based tests.
- Each task references specific requirement clauses for traceability.
- Schema sub-tasks (1.1–1.12) all edit `schema.sql`, so they are scheduled in separate waves to avoid write conflicts.
- `CourseContext.tsx` sub-tasks are likewise serialized across waves for the same reason.
- Checkpoints ensure incremental validation between major phases.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "2.2"] },
    { "id": 2, "tasks": ["1.3", "2.3"] },
    { "id": 3, "tasks": ["1.4", "2.4"] },
    { "id": 4, "tasks": ["1.5", "2.5"] },
    { "id": 5, "tasks": ["1.6", "2.6"] },
    { "id": 6, "tasks": ["1.7", "4.2"] },
    { "id": 7, "tasks": ["1.8", "4.1"] },
    { "id": 8, "tasks": ["1.9", "4.3"] },
    { "id": 9, "tasks": ["1.10", "4.4"] },
    { "id": 10, "tasks": ["1.11", "4.5"] },
    { "id": 11, "tasks": ["1.12", "1.13", "4.6"] },
    { "id": 12, "tasks": ["4.7", "6.1", "11.1", "13.1"] },
    { "id": 13, "tasks": ["4.8", "6.2", "11.2", "11.3", "12.1", "13.2"] },
    { "id": 14, "tasks": ["4.9", "6.4", "11.4", "11.5", "12.2", "13.3"] },
    { "id": 15, "tasks": ["4.10", "6.5", "11.6", "12.3"] },
    { "id": 16, "tasks": ["4.11", "6.3", "6.6"] },
    { "id": 17, "tasks": ["7.1", "7.5", "9.4", "9.6"] },
    { "id": 18, "tasks": ["7.2", "9.5", "10.1", "10.3"] },
    { "id": 19, "tasks": ["7.3", "10.2"] },
    { "id": 20, "tasks": ["7.4"] },
    { "id": 21, "tasks": ["9.1"] },
    { "id": 22, "tasks": ["9.2", "9.3"] },
    { "id": 23, "tasks": ["15.1", "15.4"] },
    { "id": 24, "tasks": ["15.2"] },
    { "id": 25, "tasks": ["15.3"] }
  ]
}
```
