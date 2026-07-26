# Implementation Plan: Production Readiness and Account Provisioning

## Overview

This plan prepares Tomorrow College for public use. It is deliberately decomposed into many small, self-contained, idempotent steps so that each can be completed and verified independently, and an interruption (e.g., a network failure) during any single step leaves the app in a consistent, buildable state.

Implementation language: **TypeScript** (Next.js 14 App Router), plus **JavaScript** for the provisioning script and **Markdown** for documentation.

Ordering: first the centralized authorization helpers and the route/guard changes that enable combined admin + instructor access; then owner-account provisioning; then per-area feature verification and error-state hardening; then security/secret and configuration hardening; finally build/lint/test health and a launch checklist. Each task references the requirement clauses it satisfies.

## Tasks

- [x] 1. Centralize authorization capability helpers
  - [x] 1.1 Add `canAccessAdmin` and `canAccessInstructor` to `src/lib/auth/roles.ts`
    - Add two pure functions: `canAccessAdmin(role)` returns `role === "admin"`; `canAccessInstructor(role)` returns `role === "instructor" || role === "admin"`
    - Export both; keep existing `normalizeRole`, `resolveUserRole`, `dashboardPathForRole` unchanged
    - _Requirements: 1.1, 1.2, 1.3, 1.5_

  - [x] 1.2 Write unit tests for the capability helpers
    - Cover all three roles for both helpers; assert admin is granted instructor access (Property 1), student is denied both (Property 2), admin exclusivity (Property 3)
    - _Requirements: 1.1, 1.2, 1.3, 1.6_

- [x] 2. Apply combined-access rule across guards
  - [x] 2.1 Update `src/middleware.ts` to use the capability helpers
    - Replace inline `role !== "instructor"` / `role !== "admin"` checks with `!canAccessInstructor(role)` / `!canAccessAdmin(role)`; import the helpers; leave matcher and redirect behavior unchanged
    - _Requirements: 1.2, 1.3, 1.5, 5.4_

  - [x] 2.2 Update `src/app/instructor/layout.tsx` to allow admins
    - Replace `if (role !== "instructor")` with `if (!canAccessInstructor(role))`; this lets the admin owner open instructor pages
    - _Requirements: 1.1, 1.2, 4.4_

  - [x] 2.3 Update `src/app/dashboard/admin/layout.tsx` to use the helper
    - Replace `if (role !== "admin")` with `if (!canAccessAdmin(role))`; behavior unchanged (admin-only)
    - _Requirements: 1.3, 3.7_

  - [x] 2.4 Verify build after guard changes
    - Run `npm run build` and confirm it completes with no type/build errors
    - _Requirements: 7.1, 8.2_

- [ ] 3. Checkpoint - authorization
  - Confirm combined-access helpers and guards are consistent; ask the user if questions arise.

- [x] 4. Owner account provisioning
  - [x] 4.1 Review and confirm `create_admin.mjs` provisioning logic
    - Verify it reads email/password from argv, creates-or-reuses the auth user with `email_confirm: true`, and upserts the `students` row with `role='admin'`, `status='active'`; confirm no credentials are hardcoded
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.7_

  - [x] 4.2 Add missing-env guard verification to the provisioning script
    - Confirm the script exits non-zero with a descriptive message when `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is absent; add the check if missing
    - _Requirements: 2.5, 6.1_

  - [x] 4.3 Document the owner-provisioning command in the README
    - Add a "Provision the owner/admin account" section showing how to set env vars and run `node create_admin.mjs mnqobinkosi@gmail.com "<password>"`, noting the password is supplied at runtime only
    - _Requirements: 2.6, 2.7, 6.4_

- [x] 5. Admin feature verification and hardening
  - [x] 5.1 Verify and harden the admin students page
    - Confirm `src/app/dashboard/admin/students` lists students via the privileged route; ensure a clear error state renders on fetch/network failure
    - _Requirements: 3.1, 3.6_

  - [x] 5.2 Verify and harden admin course management
    - Confirm create/update/delete persist to curriculum tables and reflect in the app; ensure error state on failure
    - _Requirements: 3.2, 3.6_

  - [x] 5.3 Verify and harden admin assignment management
    - Confirm assignment changes persist and appear for students; ensure error state on failure
    - _Requirements: 3.3, 3.6_

  - [x] 5.4 Verify and harden admin analytics
    - Confirm metrics derive from real data without query errors; ensure empty/error state when data is missing
    - _Requirements: 3.4, 3.6_

  - [x] 5.5 Verify and harden admin payments page
    - Confirm payment/enrollment records load from the DB; ensure empty/error state when none exist
    - _Requirements: 3.5, 3.6_

- [ ] 6. Instructor feature verification and hardening
  - [x] 6.1 Verify and harden instructor courses/students/messages pages
    - Confirm each loads relevant data without query errors; ensure clear error state on failure; confirm admin owner can open them
    - _Requirements: 4.1, 4.4, 4.5_

  - [x] 6.2 Verify and harden submission grading
    - Confirm grade/feedback persist and mark `submissions.graded`; confirm the student sees the updated status
    - _Requirements: 4.2, 4.5_

  - [x] 6.3 Verify and harden instructor messaging
    - Confirm instructor→student messages persist and deliver per policy; ensure error state on failure
    - _Requirements: 4.3, 4.5_

- [ ] 7. Checkpoint - feature verification
  - Confirm all admin and instructor features load and operate without errors; ask the user if questions arise.

- [ ] 8. Security and secret hardening
  - [ ] 8.1 Verify env validation coverage in `src/lib/env.ts`
    - Confirm it validates `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL` and throws descriptively when any is missing; service-role key never via `NEXT_PUBLIC_`
    - _Requirements: 5.2, 6.1_

  - [x] 8.2 Audit privileged operations use the service-role client
    - Confirm admin/role/payment writes go through the server-side service-role client and never the anon client; confirm `admin.ts` is `server-only`
    - _Requirements: 5.1, 5.2_

  - [ ] 8.3 Confirm role self-escalation is prevented
    - Verify `students` RLS prevents a user from changing their own `role` via the anon/client path; role changes only via service-role
    - _Requirements: 5.5_

  - [ ] 8.4 Scrub committed secrets and confirm gitignore
    - Search the repo for real secret values (service-role key, owner password, PeachPayments credentials); ensure `.env.local` is git-ignored and committed files use placeholders only
    - _Requirements: 5.6, 2.7_

- [x] 9. Configuration and deployment readiness
  - [x] 9.1 Document all required environment variables
    - In the README, list every required var (Supabase URL/anon/service-role, site URL, PeachPayments) with description and placeholder example
    - _Requirements: 6.2, 6.5_

  - [x] 9.2 Verify schema idempotence against the live project
    - Confirm `schema.sql` applies idempotently and matches code references; document any reconciling migration in `MIGRATIONS.md`
    - _Requirements: 6.3_

  - [x] 9.3 Remove stray debug/dead files
    - Identify and remove stray debug scripts (e.g., `fix.js`, `fix2.js`, `fontFix.js`, `dev.log`) if unused, or document their purpose; ensure removal does not break build
    - _Requirements: 7.6_

- [x] 10. Build, lint, and test health
  - [x] 10.1 Resolve any type/build errors so `npm run build` passes
    - Run `npm run build`; fix any type or build errors surfaced
    - _Requirements: 7.1, 7.4_

  - [x] 10.2 Resolve lint errors so `npm run lint` passes
    - Run `npm run lint`; fix all reported errors
    - _Requirements: 7.2_

  - [x] 10.3 Run the test suite so `npm test` passes
    - Run `npm test`; fix or update tests as needed so the suite is green
    - _Requirements: 7.3_

- [x] 11. Launch checklist
  - [x] 11.1 Author `LAUNCH_CHECKLIST.md`
    - Enumerate each admin page (students, courses, assignments, analytics, payments) and instructor page (courses, students, assignments, messages, grading) with expected result, data prerequisites, and the owner-login smoke steps (admin dashboard reachable + instructor pages open without denial)
    - _Requirements: 3.1-3.5, 4.1-4.4, 8.4_

- [ ] 12. Final checkpoint - production readiness
  - Confirm build/lint/test are green, owner account is provisioned, and the launch checklist passes; ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional (unit tests) and can be skipped for a faster path.
- Each task edits a single file or performs a single idempotent action and ends with the app in a buildable state, so a network interruption never corrupts the platform (Requirement 8).
- The combined admin + instructor access is an application-layer decision derived from `students.role`; no schema change is required for it.
- The owner password is supplied at runtime to `create_admin.mjs` and is never committed.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["2.4"] },
    { "id": 3, "tasks": ["4.1", "4.2"] },
    { "id": 4, "tasks": ["4.3", "5.1", "5.2", "5.3", "5.4", "5.5"] },
    { "id": 5, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 6, "tasks": ["8.1", "8.2", "8.3", "8.4"] },
    { "id": 7, "tasks": ["9.1", "9.2", "9.3"] },
    { "id": 8, "tasks": ["10.1"] },
    { "id": 9, "tasks": ["10.2", "10.3"] },
    { "id": 10, "tasks": ["11.1"] }
  ]
}
```
