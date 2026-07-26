# Design Document

## Overview

This design corrects and completes the Tomorrow College platform across three fronts: (1) reconciling the Supabase backend so the database matches what the application code actually queries, (2) introducing a correct Supabase client architecture with role-based route protection, and (3) completing/repairing features and pages while eliminating build, type, lint, and runtime errors.

The guiding principle is **align the database to the code, then harden the code**. The application already contains a rich client-side data layer (`CourseContext`) that expects a normalized curriculum schema (courses → levels → modules → lessons, plus quizzes, assignments, exams, certifications) and several supporting tables (enrollments, progress, results, submissions, certificates, notifications, messages). The committed `schema.sql` only defines a fraction of these, which is the root cause of the broken integration. We replace `schema.sql` with a complete, idempotent schema and migration script, then fix the code paths that diverge from it.

### Key Decisions

- **Canonical profile table = `students`.** The code uses `students` in registration and the admin API, and only one stray reference uses `profiles`. We standardize on `students` and fix the single `profiles` reference. A `role` column is added to `students` as the authoritative role source, mirrored into `auth.users.user_metadata.role` for fast client-side checks.
- **Three Supabase clients.** A browser client (anon key), a server client (auth-helpers, reads request cookies), and an admin client (service-role key, server-only).
- **Route protection via Next.js middleware** plus per-layout server-side role checks for `/dashboard`, `/dashboard/admin`, and `/instructor`.
- **Remove `firebase`** dependency (unused, conflicts conceptually with Supabase auth).
- **Idempotent SQL** using `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, and `DROP POLICY IF EXISTS` before `CREATE POLICY`, so the script can be re-run safely against the live database.

## Architecture

```mermaid
graph TD
    subgraph Browser["Browser (Client Components)"]
        UI[Pages & Components]
        CC[CourseContext]
        BC[supabaseBrowser]
    end

    subgraph Server["Next.js Server (App Router)"]
        MW[middleware.ts<br/>session refresh + guard]
        SL[Server Layouts<br/>role checks]
        RH[Route Handlers<br/>/api/*]
        SC[supabaseServer<br/>cookie-bound]
        AC[supabaseAdmin<br/>service role]
    end

    subgraph Supabase["Supabase"]
        AUTH[(auth.users)]
        DB[(Postgres + RLS)]
    end

    UI --> CC --> BC --> AUTH
    BC --> DB
    MW --> SC --> AUTH
    SL --> SC --> DB
    RH --> SC
    RH --> AC --> DB
    AC --> AUTH
```

### Client Responsibilities

| Client | File | Key | Used by | RLS |
|--------|------|-----|---------|-----|
| Browser | `src/lib/supabase/client.ts` | anon (`NEXT_PUBLIC_*`) | client components, `CourseContext` | enforced |
| Server | `src/lib/supabase/server.ts` | anon + request cookies | server components, layouts, route handlers acting as user | enforced |
| Admin | `src/lib/supabase/admin.ts` | service role (server-only) | privileged route handlers (admin students, payment webhooks) | bypassed |

`src/lib/supabase.ts` is kept as a thin re-export of the browser client for backward compatibility so existing imports (`@/lib/supabase`) keep working.

### Environment Variables

| Variable | Scope | Purpose |
|----------|-------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only | privileged operations |
| `PEACHPAYMENTS_*` | server-only | checkout/verify/webhook credentials |
| `NEXT_PUBLIC_SITE_URL` | public | absolute redirect base for auth emails |

A small `src/lib/env.ts` validates presence of required vars and throws a descriptive error if missing (Req 3.4, 3.5).

## Database Schema

The new `schema.sql` is the authoritative, idempotent definition. Summary of tables:

```mermaid
erDiagram
    students ||--o{ enrollments : has
    students ||--o{ user_progress : has
    students ||--o{ quiz_results : has
    students ||--o{ exam_results : has
    students ||--o{ submissions : has
    students ||--o{ certificates : earns
    students ||--o{ notifications : receives
    courses ||--o{ course_levels : contains
    course_levels ||--o{ course_modules : contains
    course_modules ||--o{ lessons : contains
    course_modules ||--o{ quizzes : has
    quizzes ||--o{ quiz_questions : has
    course_levels ||--o{ assignments : has
    course_levels ||--o{ exams : has
    course_levels ||--o{ course_certifications : has
```

### Tables and Key Columns

- **students** (canonical profile): `id UUID PK → auth.users`, `email`, `first_name`, `last_name`, `full_name`, `plan`, `role` (`student|instructor|admin`, default `student`), `status`, `location`, `avatar_url`, `enrolled_at`.
- **courses**: `id TEXT PK`, `code`, `title`, `subtitle`, `price`, `duration`, `icon`, `color`, `cover_image`, `pdf_syllabus`, `enrolled`, `rating`, `instructor`, `created_at`. (Drops reliance on `levels_data` JSONB in favor of normalized tables; column retained nullable for backward compatibility.)
- **course_levels**: `id TEXT PK`, `course_id → courses`, `name`, `description`, `level_order`, `locked_by_default`.
- **course_modules**: `id TEXT PK`, `level_id → course_levels`, `title`, `module_order`.
- **lessons**: `id TEXT PK`, `module_id → course_modules`, `title`, `mins`, `lesson_order`, `video_url`, `pdf_url`, `image_url`, `content`.
- **quizzes**: `id TEXT PK`, `module_id → course_modules`, `title`, `mins`, `passing_score`.
- **quiz_questions**: `id TEXT PK`, `quiz_id → quizzes`, `type`, `question`, `options_json JSONB`, `correct_answer_idx`, `question_order`.
- **assignments**: `id TEXT PK`, `level_id → course_levels`, `title`, `type`, `due`, `time_est`, `instructions`, `rubric_json JSONB`.
- **exams**: `id TEXT PK`, `level_id → course_levels`, `title`, `duration_mins`, `questions_count`, `passing_score`, `date_str`, `attempts_allowed`.
- **course_certifications**: `id TEXT PK`, `level_id → course_levels`, `title`, `requirement`, `icon`, `color`.
- **enrollments**: `id UUID PK`, `student_id → students`, `course_id → courses`, `status` (`active|inactive`), `enrolled_at`, `UNIQUE(student_id, course_id)`.
- **user_progress**: `id UUID PK`, `student_id → students`, `course_id → courses`, `completed_lessons JSONB`, `passed_exams JSONB`, `overall_percentage`, `last_accessed`, `UNIQUE(student_id, course_id)`.
- **quiz_results**: `id UUID PK`, `student_id → students`, `course_id`, `quiz_id`, `score`, `passed`, `answers JSONB`, `attempted_at`.
- **exam_results**: `id UUID PK`, `student_id → students`, `course_id`, `exam_id`, `score`, `passed`, `created_at`.
- **submissions**: `id UUID PK`, `user_id → students`, `student`, `student_name`, `email`, `assignment`, `assignment_id`, `course`, `course_id`, `level_id`, `content`, `file_url`, `graded`, `grade`, `feedback`, `created_at`, `UNIQUE(user_id, assignment_id)`.
- **certificates**: `id UUID PK`, `student_id → students`, `course_id`, `level_id`, `cert_title`, `student_name`, `course_title`, `level_name`, `verification_hash UNIQUE`, `issued_date`, `UNIQUE(student_id, level_id)`.
- **notifications**: `id UUID PK`, `user_id → students`, `title`, `message`, `type`, `link`, `read` (default false), `created_at`.
- **messages**: `id UUID PK`, `sender_id → auth.users`, `recipient_id` (nullable = community channel), `content`, `created_at`.

### Constraints Driving Upserts (Req 1.4)

| Upsert in code | onConflict | Constraint added |
|----------------|-----------|------------------|
| `user_progress` | `student_id, course_id` | `UNIQUE(student_id, course_id)` |
| `submissions` | `user_id, assignment_id` | `UNIQUE(user_id, assignment_id)` |
| `certificates` | `student_id, level_id` | `UNIQUE(student_id, level_id)` |
| `enrollments` | `student_id, course_id` | `UNIQUE(student_id, course_id)` |

### RLS Policy Strategy (Req 2)

- **Curriculum tables** (`courses`, `course_levels`, `course_modules`, `lessons`, `quizzes`, `quiz_questions`, `assignments`, `exams`, `course_certifications`): `SELECT USING (true)` for read; write restricted to `admin`/`instructor` via a `is_staff()` SQL helper that checks `students.role`.
- **Per-user tables** (`user_progress`, `quiz_results`, `exam_results`, `submissions`, `enrollments`, `notifications`): `USING (auth.uid() = <owner_col>)` for select/insert/update.
- **students**: select/update own row; staff may select all (helper). Insert own row on signup.
- **certificates**: public `SELECT` (for verification); insert/update limited to owner or service role.
- **messages**: select where participant or community; insert where `sender_id = auth.uid()`.
- A `SECURITY DEFINER` helper `public.is_staff()` returns whether the current `auth.uid()` has role admin/instructor, used in write policies. Privileged admin listing still uses the service-role client (Req 2.5).

## Components and Interfaces

### 1. Supabase Clients (`src/lib/supabase/*`)

```ts
// client.ts — browser
export const createBrowserSupabase = () => createClientComponentClient();
export const supabase = createBrowserSupabase(); // shared instance

// server.ts — cookie-bound (server components / route handlers)
export const createServerSupabase = () =>
  createServerComponentClient({ cookies });

// admin.ts — service role, server-only
import 'server-only';
export const supabaseAdmin = createClient(url, serviceRoleKey, { auth: { persistSession: false }});
```

`src/lib/supabase.ts` becomes `export { supabase } from './supabase/client'`.

### 2. Middleware (`src/middleware.ts`)

- Refreshes the Supabase session cookie on every request (auth-helpers `createMiddlewareClient`).
- Guards route groups: unauthenticated access to `/dashboard/**` or `/instructor/**` → redirect to the matching login. Authenticated users lacking the role for `/dashboard/admin/**` or `/instructor/**` → redirect to `/dashboard`.
- `matcher` scoped to protected paths to avoid touching static/public routes.

### 3. Role Resolution

- Authoritative role lives in `students.role`. On registration, the row is created with role `student`. Admin/instructor roles are assigned out-of-band (SQL or admin tool) and mirrored to `user_metadata.role`.
- Server guards read role from the `students` row via the server client. Client-only quick checks may read `user_metadata.role`, but security decisions happen server-side.
- Fixes the login page bug where students and instructors are both routed to `/instructor`: route by resolved role (`admin` → `/dashboard/admin`, `instructor` → `/instructor`, else `/dashboard`).

### 4. CourseContext Fixes (`src/context/CourseContext.tsx`)

- Replace the stray `supabase.from("profiles")` lookup with `students`.
- Replace `.single()` in `updateLessonProgress` with `.maybeSingle()` (Req 6.5) to prevent crashes on zero/multiple rows.
- Ensure `saveExamResult`'s `user_progress` upsert provides `completed_lessons` default-safe behavior (column has DB default; upsert only sets known columns).
- Wrap each fetch group with error capture and expose a `loadError` state for the UI (Req 5.3).
- Guard `certification` updates against `undefined` (current `l.certification!` non-null assertion can throw) — only spread when defined.

### 5. Admin Students API (`src/app/api/admin/students/route.ts`)

- Switch privileged query to `supabaseAdmin` (service role) instead of conditionally falling back to anon key.
- Verify caller via server client/token and authoritative role from `students.role` (not solely `user_metadata`).
- Select columns that now exist in schema (`location`, `avatar_url` added).

### 6. PeachPayments Routes (`src/app/api/peachpayments/*`)

- `checkout`: validate required `PEACHPAYMENTS_*` env vars; return descriptive error if missing (Req 11.4). Create checkout with server-only credentials.
- `verify`: confirm payment status with provider, then update `students.plan` and create/activate `enrollments` row via `supabaseAdmin`.
- `webhook`: validate signature/authenticity before mutating state (Req 11.5); idempotent on repeated deliveries.

### 7. Pages to Complete/Repair

Audited route groups and the work each needs:

- **Auth**: `/login`, `/login/admin`, `/login/instructor`, `/register`, `/forgot-password`, `/reset-password`, `/verify-success`, `AuthHashHandler` — fix role-based redirects, ensure profile row creation, complete reset flow.
- **Student dashboard**: `/dashboard`, `/courses`, `/learn` (QuizEngine), `/exams` (ExamEngine), `/assignments`, `/progress`, `/certificates`, `/community`, `/notifications`, `/pricing`, `/profile` — verify data wiring against new schema, add loading/empty/error states, implement notification read-marking and certificate PDF download.
- **Admin**: `/dashboard/admin` + `analytics`, `assignments`, `courses`, `payments`, `students` — wire to real tables, add server-side role guard.
- **Instructor**: `/instructor` + `assignments`, `courses`, `messages`, `students` — wire data, implement grading writes to `submissions`.
- **Certificate verification**: `/certificates/verify/[id]` — look up by id/hash, render valid/invalid states.

Each page audit follows: load → confirm queries match schema → handle empty/error → confirm no `.single()` misuse → confirm types compile.

## Data Models

The TypeScript domain types in `src/context/initialCourses.ts` remain the canonical app-side shapes (Course/Level/Module/Lesson/Quiz/Assignment/Exam/Certification). A new `src/lib/types/db.ts` documents row shapes returned by Supabase and the mapping functions in `CourseContext` translate DB rows → domain types. This keeps the DB column naming (`snake_case`, `*_json`, `*_order`) isolated from the camelCase domain model.

## Error Handling

- **Env validation**: `env.ts` throws on missing required vars at module load (server) with a clear message.
- **Query errors**: every Supabase call in data paths checks `error` and either surfaces a UI state or logs with context; no silent `catch` swallowing.
- **`.single()` → `.maybeSingle()`** wherever zero/multiple rows are possible.
- **Route handlers**: consistent JSON error envelopes `{ error, status }`; 401/403 for auth/role failures, 400 for bad input, 500 for unexpected.
- **Client UI**: loading spinners, empty states, and error banners for dashboard data (Req 5.2, 5.3).
- **Build health**: remove `firebase`; resolve type errors; ensure `npm run build` and `npm run lint` pass (Req 12).

## Testing Strategy

Given this is primarily an integration/repair effort on a Next.js app without an existing test harness, testing emphasizes verification gates over a large unit suite:

1. **Schema apply check**: run the new `schema.sql` against a scratch Supabase project (or `supabase db` locally) and confirm it applies cleanly and is re-runnable (idempotent).
2. **Schema-vs-code reconciliation**: a script/checklist mapping every `supabase.from("<table>")` and column reference in the codebase to a schema definition; CI-style grep audit ensures no orphan table/column references remain.
3. **Build & lint gates**: `npm run build` and `npm run lint` must pass with zero errors (Req 12.1, 12.2).
4. **Auth/role manual matrix**: verify each role reaches the correct area and is blocked from others (student/instructor/admin × dashboard/admin/instructor routes).
5. **Critical-path smoke tests**: register → login → load curriculum → complete lesson → take quiz → take exam → earn certificate → verify certificate publicly → receive notification. Each step confirms the corresponding table is written/read correctly.
6. **Payments**: exercise checkout/verify/webhook in sandbox with a valid and a tampered payload; confirm plan/enrollment updates only on valid, signed events.

Where lightweight unit tests add value (e.g., the DB-row → domain-type mapping functions, certificate hash generation, role resolution), add focused tests using the ecosystem's standard runner; otherwise rely on the verification gates above.
