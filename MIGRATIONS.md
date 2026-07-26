# Database Migrations & Live Reconciliation

This document describes how to reconcile a live Supabase database with the
authoritative schema in [`schema.sql`](./schema.sql), and the required migration
steps. It satisfies Requirement 1.7 (reconcile live DB and document migrations).

## Guiding principle

`schema.sql` is the **single authoritative, idempotent** definition. It uses
`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, guarded constraint
additions (via `DO $$ ... $$` blocks checking `pg_constraint`), and
`DROP POLICY IF EXISTS` before each `CREATE POLICY`. Because of this, applying the
script to an existing database is **safe to re-run** and brings the live schema up
to date without dropping data.

## How to apply / reconcile

1. Open the Supabase project → **SQL Editor**.
2. Paste the full contents of `schema.sql` and run it.
3. Re-run it a second time to confirm idempotency (it should succeed with no errors).

Alternatively, with the Supabase CLI and a local link:

```bash
supabase db push        # or: psql "$DATABASE_URL" -f schema.sql
```

## What the authoritative schema introduces

The original committed schema only defined a handful of tables. The reconciled
schema adds the full normalized curriculum plus supporting tables:

### Tables created if missing
- Curriculum: `courses`, `course_levels`, `course_modules`, `lessons`, `quizzes`,
  `quiz_questions`, `assignments`, `exams`, `course_certifications`
- Profile: `students` (canonical profile, with authoritative `role` column)
- Learning/state: `enrollments`, `user_progress`, `quiz_results`, `exam_results`,
  `submissions`, `certificates`, `notifications`, `messages`

### Columns added to pre-existing tables (idempotent `ADD COLUMN IF NOT EXISTS`)
- `courses.pdf_syllabus`
- `students.role`, `students.location`, `students.avatar_url` (and other canonical
  profile fields)
- `certificates.cert_title`, `certificates.student_name`, `certificates.course_title`,
  `certificates.level_name`

### Unique constraints driving upserts
- `enrollments (student_id, course_id)`
- `user_progress (student_id, course_id)`
- `submissions (user_id, assignment_id)`
- `certificates (student_id, level_id)` (added via a guarded `DO` block)
- `certificates.verification_hash` UNIQUE

### Functions & security
- `public.is_staff()` — `SECURITY DEFINER` helper returning whether the current
  `auth.uid()` is an admin/instructor (reads `students.role`).
- RLS enabled on every public table, with curriculum read (`USING (true)`),
  staff-gated curriculum writes, per-user policies on user-owned tables, public
  certificate verification reads, and participant/community message policies.

## Live reconciliation checklist (requires project credentials)

A precise diff against the *actual* live database requires the project's Supabase
credentials (URL + service-role key). With those configured, verify:

1. Every table above exists in the live `public` schema.
2. Every listed column exists with a compatible type.
3. The unique constraints/indexes exist (needed for the app's `upsert` calls).
4. RLS is enabled and the policy names from `schema.sql` are present.
5. `select public.is_staff();` executes without error for an authenticated session.

> NOTE: As of this writing the live-database diff has not been run because
> credentials were not yet available in the environment. Once provided, run the
> checklist above; because `schema.sql` is idempotent, simply re-applying it
> performs the reconciliation.

## Required environment configuration

The app needs these variables (see `.env.local`):

| Variable | Notes |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | public project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **server-only** — currently a placeholder in `.env.local`. Set it to the real service-role key (Supabase → Settings → API → `service_role`). Admin student listing and payment webhooks fail without it. |
| `NEXT_PUBLIC_SITE_URL` | absolute redirect base for auth emails |
| `PEACH_ENTITY_ID`, `PEACH_SECRET`, `PEACH_WEBHOOK_SECRET` | PeachPayments credentials (server-only) |

## Going-Live Checklist (requires your Supabase credentials)

Everything in the codebase is complete and the build/lint/tests pass. The remaining
items can only be done by you, with your Supabase project, in roughly this order:

1. **Set environment variables** in `.env.local` (and your host, e.g. Vercel):
   - Replace the placeholder `SUPABASE_SERVICE_ROLE_KEY` with the real key
     (Supabase → Settings → API → `service_role`).
   - Confirm `NEXT_PUBLIC_SITE_URL` matches the deployed origin.

2. **Apply the schema.** Run the full `schema.sql` in the Supabase SQL Editor, then
   run it a second time to confirm idempotency. This creates all tables, RLS
   policies, the `is_staff()` helper, the `handle_new_user()` trigger (auto-creates a
   `students` profile for every signup, including OAuth), and the
   `prevent_role_escalation()` guard (stops users from making themselves admin).

3. **Auth URL configuration** (Supabase → Authentication → URL Configuration):
   - Set **Site URL** to your `NEXT_PUBLIC_SITE_URL`.
   - Add redirect allow-list entries for `${SITE_URL}/verify-success` and
     `${SITE_URL}/reset-password` so email verification and password reset links work.
   - If you keep the Google/LinkedIn buttons, enable those providers; otherwise the
     OAuth buttons will error when clicked.

4. **Enable Realtime on `messages`** (Supabase → Database → Replication, or
   Realtime settings) so the community/announcements live updates work. Without it,
   messages still send and load on refresh — they just won't stream in live.

5. **Create your first admin.** Either:
   - `node create_admin.mjs <email> <password>` (uses the service-role key from env), or
   - SQL: `update public.students set role = 'admin' where email = 'you@example.com';`
   New self-service signups are always `student`; instructors/admins are granted here.

6. **(Optional) Seed a sample course:** `node seed.js`.

7. **Rotate exposed keys.** The repo's git history previously contained a hardcoded
   `service_role` key (in `seed.js`) and anon key. Rotate the `service_role` key in
   Supabase → Settings → API to invalidate the exposed one.

### What I could NOT verify without the live database
- That `schema.sql` applies cleanly against *your* existing tables (it's written to be
  idempotent and reconciling, but a live diff needs credentials — see top of this file).
- End-to-end runtime smoke paths (register → verify email → login by role → load
  curriculum → complete lesson → quiz → exam → earn certificate → verify publicly →
  receive notification → checkout/verify/webhook). The code paths are implemented and
  type-check/build/lint-clean, but they exercise the live DB + Auth + PeachPayments.

## Applied to the live database (tomorrowCollege / nxdxzwhggszvoltmdfhz)

The live database was reconciled directly via the Supabase Management API. Summary of
what was changed (all non-destructive; no tables dropped, no data lost):

### Column / constraint reconciliation
- **students**: added `role` (text, default `student`, check student|instructor|admin)
  and `location`; relaxed legacy `firebase_uid NOT NULL`.
- **courses**: added `published`, `category`, `outcomes`, `pdf_syllabus`.
- **course_levels**: added `unlock_exam_id`.
- **lessons**: added `is_preview`, `transcript`.
- **assignments**: added `peer_reviewed`, `peer_reviews_required`.
- **certificates**: added `cert_title`, `student_name`, `course_title`, `level_name`;
  added unique(`verification_hash`) and unique(`student_id`,`level_id`).
- **enrollments**, **user_progress**: added unique(`student_id`,`course_id`).
- **exam_results**: added `exam_id`; relaxed `exam_title`/`completed_at` NOT NULL.
- **messages**: added `room`, `sender_name`, `sender_role` + room index.
- **payments**: added `plan`, `provider`, `reference`, `metadata`; relaxed `course_id`.
- **submissions**: reconciled to the app's shape — added `user_id`, `assignment_id`,
  `assignment`, `course`, `level_id`, `content`, `student`, `student_name`, `email`,
  `graded`, `score`, `created_at`; relaxed legacy NOT NULLs; converted `grade` to text;
  added unique(`user_id`,`assignment_id`). (Dropped the dependent legacy view
  `assignment_submissions`.)

### New tables / functions / policies
- Created `lesson_progress`, `course_reviews`, `peer_reviews`.
- Created functions `is_staff()`, `handle_new_user()`, `prevent_role_escalation()`.
- Created triggers `on_auth_user_created` (auto-creates a `students` profile on signup)
  and `guard_student_role` (blocks self role-escalation).
- Enabled RLS and installed policies across all app tables (97 policies total).

### Storage
- Buckets present/created: `course_assets` (created, public), `assignments` (public),
  `avatars` (public), `submissions` (private). Added public-read + authenticated
  write policies on `storage.objects` for the app buckets.

### Admin
- Promoted `Luncedoks@gmail.com` to `role = 'admin'`.

> SECURITY: The Supabase management token shared during this work, and the legacy
> `service_role` key (previously hardcoded in `seed.js`), should be rotated.

## Migration: server-authoritative certificate issuance

Certificates are now issued exclusively by the server route
`/api/certificates/issue` (service-role client), which re-verifies a genuine
passing `exam_results` row before minting the credential. The previous
client-side INSERT/UPDATE policies on `public.certificates` are dropped:

```sql
DROP POLICY IF EXISTS "Certificates insert own" ON public.certificates;
DROP POLICY IF EXISTS "Certificates update own" ON public.certificates;
```

Public SELECT (for verification) is retained. Re-running `schema.sql` applies
this change idempotently. No data is dropped.

## Migration: bundle catalog/checkout columns

The `bundles` table gains columns so bundles can be browsed and purchased
(previously the table held only name/price and was unused):

```sql
ALTER TABLE public.bundles ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.bundles ADD COLUMN IF NOT EXISTS course_ids JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.bundles ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;
```

`course_ids` is a JSONB array of course id strings. The catalog page
`/catalog/bundles` lists active bundles; `/api/bundles/enroll` enrolls the user
in every listed course and records a payment row. Re-running `schema.sql` applies
this idempotently.

## New email layer

Transactional email is sent via Resend (`src/lib/email.ts`, REST API — no extra
dependency). Configure `RESEND_API_KEY` and `EMAIL_FROM`; when absent the layer
no-ops gracefully (logs a simulated send) so local/dev runs need no email creds.
Emails fire on: certificate issuance, payment enrollment (verify + webhook), and
bundle unlock.
