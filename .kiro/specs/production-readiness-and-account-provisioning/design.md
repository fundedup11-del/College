# Design Document

## Overview

This design implements the production-readiness pass for Tomorrow College. It is intentionally surgical: it builds on the two completed specs rather than rewriting them. The core changes are:

1. **A single source of truth for authorization** — introduce role-capability helpers (`canAccessAdmin`, `canAccessInstructor`) so that "admin is a superset of instructor" is expressed in exactly one place and reused by middleware, server layout guards, and API routes.
2. **A secure, idempotent owner-provisioning script** — reuse the existing `create_admin.mjs` pattern to provision `mnqobinkosi@gmail.com` as `role = 'admin'` with a runtime-supplied password.
3. **Verification + hardening** — a structured smoke-verification pass over admin and instructor features, configuration documentation, secret hygiene, and build/lint/test health.

The guiding constraint (Requirement 8) is that every change is small, independent, and idempotent, leaving the app in a buildable state after each step so a network interruption cannot corrupt the platform.

## Architecture

### Current authorization flow

```mermaid
flowchart TD
    Req[Request to /dashboard/admin/** or /instructor/**] --> MW[middleware.ts]
    MW -->|getUser| Auth{Authenticated?}
    Auth -->|No| Login[Redirect to login]
    Auth -->|Yes| Role[Read students.role]
    Role --> AdminChk{admin route?}
    AdminChk -->|yes & role != admin| Deny1[Redirect /dashboard]
    Role --> InstrChk{instructor route?}
    InstrChk -->|yes & role != instructor| Deny2[Redirect /dashboard]
    AdminChk -->|allowed| Layout[Server layout guard re-checks role]
    InstrChk -->|allowed| Layout
    Layout --> Page[Render page]
```

The problem today: the instructor checks use `role !== "instructor"`, which rejects an `admin`. An admin owner therefore cannot enter `/instructor/**`. The fix is to centralize the role→capability decision.

### Target authorization flow

```mermaid
flowchart TD
    Req[Request] --> Resolve[resolveUserRole -> role]
    Resolve --> Cap{Capability check}
    Cap -->|admin route| CanAdmin["canAccessAdmin(role) = role === 'admin'"]
    Cap -->|instructor route| CanInstr["canAccessInstructor(role) = role === 'instructor' || role === 'admin'"]
    CanAdmin -->|false| DenyA[Redirect]
    CanInstr -->|false| DenyI[Redirect]
    CanAdmin -->|true| Allow[Render]
    CanInstr -->|true| Allow
```

Both `middleware.ts` and the two server layout guards call the same helpers, so the rule lives in one module.

## Components and Interfaces

### 1. Authorization capability helpers (`src/lib/auth/roles.ts`)

Add two pure functions next to the existing `normalizeRole` / `resolveUserRole`:

```typescript
/** Admin areas require the admin role. */
export function canAccessAdmin(role: UserRole): boolean {
  return role === "admin";
}

/** Instructor areas allow instructors AND admins (admin is a superset). */
export function canAccessInstructor(role: UserRole): boolean {
  return role === "instructor" || role === "admin";
}
```

These are deterministic, trivially unit-testable, and the single definition of the combined-access rule (Requirements 1.1–1.6).

### 2. Middleware (`src/middleware.ts`)

Replace the inline comparisons with the helpers:

```typescript
if (isAdminRoute && !canAccessAdmin(role)) { /* redirect /dashboard */ }
if (isInstructorRoute && !canAccessInstructor(role)) { /* redirect /dashboard */ }
```

No other middleware behavior changes. The matcher stays scoped to `/dashboard/:path*` and `/instructor/:path*`.

### 3. Server layout guards

- `src/app/dashboard/admin/layout.tsx`: `if (!canAccessAdmin(role)) redirect("/dashboard")`.
- `src/app/instructor/layout.tsx`: `if (!canAccessInstructor(role)) redirect("/dashboard")` — this is the change that lets the admin owner open instructor pages.

### 4. Owner provisioning script

Reuse the proven `create_admin.mjs` (service-role, idempotent create-or-reuse + `students` upsert with `role='admin'`). Production-readiness additions:

- Confirm it reads `email` and `password` from argv (already does) and never embeds them.
- Document the exact invocation in the README so the owner can run it with their real password at runtime:
  ```
  set NEXT_PUBLIC_SUPABASE_URL=...
  set SUPABASE_SERVICE_ROLE_KEY=...
  node create_admin.mjs mnqobinkosi@gmail.com "<password>"
  ```
- Because `role='admin'` and the instructor guard now allows admins, this single run satisfies "both admin and instructor" (Requirements 2.1–2.7, 1.x).

No second script or schema change is required for combined access. The `is_staff()` helper already returns true for admin or instructor, so curriculum write policies continue to work for the owner.

### 5. Verification harness

Two complementary layers:

- **Automated**: a unit test for `canAccessAdmin` / `canAccessInstructor` covering all three roles, plus the existing `resolveUserRole` tests. Keep `npm run build`, `npm run lint`, `npm test` green.
- **Documented smoke checks**: a `LAUNCH_CHECKLIST.md` enumerating each admin page (students, courses, assignments, analytics, payments) and each instructor page (courses, students, assignments, messages, grading) with the expected result and the data prerequisites, used to satisfy Requirements 3 and 4 against the live DB.

### 6. Error-state audit

Audit each admin/instructor page for unsafe data access and ensure each has an empty/loading/error branch (Requirements 3.6, 4.5, 7.5). Most pages already have this from the prior specs; this is a verification + gap-fill step, not a rewrite.

## Data Models

No schema changes are required for combined access — it is purely an application-layer authorization decision derived from the existing `students.role` column.

Verification touches existing tables only (`students`, `courses`/curriculum, `submissions`, `payments`/`enrollments`, `messages`, `notifications`). Any column the verification reveals as missing is reconciled in `schema.sql` per Requirement 6.3, but no new tables are introduced by this spec.

## Configuration and Secrets

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Browser/anon client key |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only | Privileged operations & provisioning |
| `NEXT_PUBLIC_SITE_URL` | public | Auth redirect base URL |
| `PEACHPAYMENTS_*` | server-only | Payment provider credentials |

Hardening rules (Requirement 5, 6):
- `src/lib/env.ts` already validates presence and throws on missing vars; verify it covers the full list.
- `.env.local` must be git-ignored; committed examples use placeholders only.
- Audit the repo for any committed real secrets or owner password and scrub them.

## Error Handling

- **Provisioning script**: exits non-zero with a descriptive message when env vars are missing or Supabase calls fail; idempotent so re-runs after a network failure are safe (Requirements 2.4, 2.5, 8.3).
- **Pages**: each data-fetching admin/instructor page renders a clear error state on query/network failure rather than crashing (Requirements 3.6, 4.5, 7.5).
- **Authorization**: deny-by-default — any role that is not explicitly granted is redirected (Requirements 1.6, 3.7, 4.6, 5.4).

## Correctness Properties

These invariants must hold for the platform to be production-ready. They are validated by unit tests and the build/lint/test gates rather than property-based testing, consistent with the convention of the prior specs.

### Property 1: Admin superset
For every role `r`, if `canAccessAdmin(r)` is true then `canAccessInstructor(r)` is also true. An admin can always reach instructor areas.

**Validates: Requirements 1.1, 1.2, 1.4**

### Property 2: Student denial
For `r = "student"`, both `canAccessAdmin(r)` and `canAccessInstructor(r)` are false.

**Validates: Requirements 1.6, 3.7, 4.6**

### Property 3: Admin exclusivity
`canAccessAdmin(r)` is true if and only if `r === "admin"`.

**Validates: Requirements 1.3**

### Property 4: Single source of truth
Every authorization decision in middleware and server guards is derived from `canAccessAdmin` / `canAccessInstructor`; no route compares roles inline.

**Validates: Requirements 1.5**

### Property 5: Provisioning idempotence
Running the provisioning script `n ≥ 1` times yields exactly one owner auth user and exactly one `students` row with `role = 'admin'`, regardless of `n`.

**Validates: Requirements 2.3, 2.4, 8.3**

### Property 6: Secret hygiene
No committed, version-controlled file contains a real service-role key, owner password, or payment credential.

**Validates: Requirements 2.7, 5.2, 5.6**

### Property 7: Buildable after every task
After any single completed task, `npm run build` succeeds.

**Validates: Requirements 7.1, 8.2, 8.4**

## Testing Strategy

The original specs used focused unit tests plus build/lint/test gates rather than property-based testing; this spec follows the same convention.

1. **Unit tests** — `canAccessAdmin` / `canAccessInstructor` for all roles; confirm admin is granted instructor access and student is denied both.
2. **Build/lint/test gates** — `npm run build`, `npm run lint`, `npm test` must pass after each phase (Requirement 7).
3. **Provisioning verification** — run `create_admin.mjs` against the live project, then confirm login routes to admin dashboard and instructor pages open without denial (Requirements 2.6, 4.4).
4. **Smoke checklist** — execute `LAUNCH_CHECKLIST.md` items for admin and instructor features against live data (Requirements 3, 4).

## Resilience and Resumability

Each implementation task edits a single file or performs a single idempotent action and ends with the app in a buildable state (Requirement 8):
- Helper addition, middleware edit, and each guard edit are independent single-file changes.
- The provisioning script is idempotent (create-or-reuse, upsert).
- Documentation tasks touch only markdown.
- No task leaves a half-applied migration; schema edits remain idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`).
