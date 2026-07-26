# Launch Checklist — Tomorrow College

Use this checklist to take the platform from code-complete to publicly live. Steps are
ordered; complete each before moving on. Most steps are idempotent and safe to re-run
after a network interruption.

## 0. Prerequisites (local machine)

- [ ] Install Node.js 18+ (includes `npm`). Verify: `node -v` and `npm -v`.
- [ ] From the project root, install dependencies: `npm install`.

## 1. Configure environment

Create `.env.local` in the project root (git-ignored) with real values:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>      # server-only, never NEXT_PUBLIC_
NEXT_PUBLIC_SITE_URL=http://localhost:3000        # or your production URL
PEACH_ENTITY_ID=<entity-id>                        # only if using payments
PEACH_SECRET=<secret>                              # rotate the previously-exposed one
PEACH_WEBHOOK_SECRET=<webhook-secret>
```

- [ ] All four required Supabase/site vars set.
- [ ] **Rotate the PeachPayments secret** — the old value was previously committed in
      `deploy.bat` and must be considered compromised. Generate a new one in the
      PeachPayments dashboard and use it here.

## 2. Apply the database schema

- [ ] In Supabase → SQL Editor, run the contents of `schema.sql`. It is idempotent and
      safe to re-run. This creates all tables, the `is_staff()` helper, the
      `prevent_role_escalation()` trigger, and all RLS policies.
- [ ] Confirm no errors in the SQL Editor output.

## 3. Provision the owner / admin account

The owner account has combined admin + instructor access (admin is a superset of
instructor). Run with the password supplied at run time (never committed):

```bash
# Windows PowerShell
$env:NEXT_PUBLIC_SUPABASE_URL="https://<project>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
node create_admin.mjs mnqobinkosi@gmail.com "<password>"
```

- [ ] Script prints "✅ mnqobinkosi@gmail.com is now an admin."
- [ ] Re-running the script does not create a duplicate (idempotent).

## 4. Build, lint, and test (must all pass)

```bash
npm run lint     # expect: no errors
npm test         # expect: all tests pass (includes role capability tests)
npm run build    # expect: compiles with no type/build errors
```

- [ ] `npm run lint` clean
- [ ] `npm test` green
- [ ] `npm run build` succeeds

## 5. Auth + access smoke test (run `npm run dev`, open the site)

- [ ] Sign in as `mnqobinkosi@gmail.com` → lands on `/dashboard/admin`.
- [ ] From the admin account, open `/instructor` → loads WITHOUT an access-denied redirect.
- [ ] Register a brand-new test student → lands on `/dashboard` (student area).
- [ ] As the test student, visiting `/dashboard/admin` and `/instructor` → redirected away (denied).
- [ ] Sign out → protected routes redirect to the correct login page.

## 6. Admin feature verification (as the owner account)

| Page | Expected result |
|------|-----------------|
| [ ] Students (`/dashboard/admin/students`) | Lists all students; shows a clear error+retry state if the API fails; empty state when none |
| [ ] Courses (`/dashboard/admin/courses`) | Create/edit/delete a course persists and reappears after refresh |
| [ ] Assignments (`/dashboard/admin/assignments`) | Pending/Reviewed tabs load; grading saves |
| [ ] Analytics (`/dashboard/admin/analytics`) | KPIs load from live data; no console query errors |
| [ ] Payments (`/dashboard/admin/payments`) | Revenue tab loads real payment records; empty state when none |

## 7. Instructor feature verification (as the owner account)

| Page | Expected result |
|------|-----------------|
| [ ] Courses (`/instructor/courses`) | Loads course list; delete works |
| [ ] Students (`/instructor/students`) | Loads students; search works; no crash on the filter button |
| [ ] Assignments (`/instructor/assignments`) | Submissions load; grading persists; student sees updated status |
| [ ] Messages (`/instructor/messages`) | Channels load; sending a message persists and appears |

## 8. Student flow spot check (as the test student)

- [ ] Browse `/catalog`, open a course, enroll.
- [ ] Open a lesson, mark complete → progress persists after refresh.
- [ ] Take a quiz/exam → result recorded.
- [ ] Submit an assignment → appears as pending for the instructor/admin.
- [ ] Earn and view a certificate; verify it on the public verification page.

## 9. Payments (only if enabled)

- [ ] `/api/peachpayments/checkout` returns a valid session with real credentials.
- [ ] A completed payment updates the student's plan/enrollment.
- [ ] Webhook signature validation rejects tampered/unsigned requests.

## 10. Production deploy (Vercel)

```bash
set PEACH_ENTITY_ID=...
set PEACH_SECRET=...
set NEXT_PUBLIC_SUPABASE_ANON_KEY=...
set SUPABASE_SERVICE_ROLE_KEY=...
deploy.bat YOUR_VERCEL_TOKEN
```

- [ ] All env vars present in Vercel (server-only ones marked `encrypted`).
- [ ] `NEXT_PUBLIC_SITE_URL` matches the deployed origin.
- [ ] Repeat the auth + admin + instructor smoke tests against the live URL.

---

### Notes
- If `npm run build` reports an error, fix it before launching — it is the single most
  important gate.
- The combined admin+instructor access is enforced in one place
  (`canAccessAdmin` / `canAccessInstructor` in `src/lib/auth/roles.ts`) and reused by
  the middleware and both server layout guards.
