# Requirements Document

## Introduction

Tomorrow College is a Next.js 14 (App Router, TypeScript) online learning platform backed by Supabase. Two prior specs are complete: `platform-completion-and-supabase-integration` (authoritative schema, Supabase clients, auth/roles/route protection, curriculum, student flows, certificates, community/notifications, admin, instructor, PeachPayments, build/lint health) and `coursera-experience-enhancements` (catalog, video resume/transcripts, sequential unlocking, reviews/ratings, peer-graded assignments).

This feature is a **production-readiness pass** that prepares the platform for public, real-world use. It focuses on four outcomes:

1. **Account provisioning** — provision a designated owner account (`mnqobinkosi@gmail.com`) that has both administrative and instructor capabilities, with credentials set securely and never hardcoded in committed source.
2. **Role model for combined admin + instructor access** — reconcile the single-`role` model so an admin account can reach and operate every instructor area in addition to all admin areas.
3. **End-to-end functional verification** — confirm every admin and instructor feature works against the live database with no errors and no missing functionality, and that core student flows still work.
4. **Public-launch hardening** — error-free build/lint/runtime, complete and documented configuration, secure access control (RLS, service-role protection, route guards), and graceful failure handling so intermittent network issues never corrupt state.

The work is intended to be executed as small, independent, resumable tasks so that a network interruption during any single step cannot damage the rest of the platform.

## Glossary

- **Owner account**: The designated account `mnqobinkosi@gmail.com`, provisioned with combined admin + instructor capabilities.
- **Admin**: A user with full management access (students, courses, assignments, payments, analytics).
- **Instructor**: A user who manages courses, assignments, students, and messages, and grades submissions.
- **Combined access**: The property that an admin account is also authorized for all instructor routes and features (admin is a superset of instructor).
- **Provisioning script**: A server-side, idempotent script run with the service-role key that creates/updates the owner auth user and its profile role.
- **Service-role client**: A Supabase client using the service-role key for privileged server-side operations, never exposed to the browser.
- **RLS**: Row Level Security — Postgres policies controlling row-level access.
- **Smoke verification**: A documented manual/automated pass confirming each role's key pages and actions load and operate without errors.

## Requirements

### Requirement 1: Combined Admin + Instructor Role Model

**User Story:** As the platform owner, I want a single account that can perform every admin and instructor action, so that I can fully operate the platform from one login.

#### Acceptance Criteria

1. WHEN a user's authoritative role is `admin` THEN the system SHALL authorize that user for all instructor routes and features in addition to all admin routes and features.
2. WHEN the `/instructor/**` route guard evaluates a request THEN it SHALL grant access to users whose role is `instructor` OR `admin`, and SHALL deny all other users.
3. WHEN the `/dashboard/admin/**` route guard evaluates a request THEN it SHALL grant access only to users whose role is `admin`, and SHALL deny all other users.
4. WHEN an admin user logs in THEN the system SHALL route them to the admin dashboard while still permitting navigation into instructor areas without an access-denied error.
5. WHERE existing role-resolution and `is_staff()` logic is used THEN combined access SHALL be derived from the authoritative `students.role` column and SHALL remain consistent across middleware, server guards, and API routes.
6. IF the role model change affects student access THEN students SHALL continue to be denied both admin and instructor routes.

### Requirement 2: Secure Owner Account Provisioning

**User Story:** As the platform owner, I want my account (`mnqobinkosi@gmail.com`) created with admin + instructor access and a known password, so that I can sign in and manage the platform immediately.

#### Acceptance Criteria

1. WHEN the provisioning script is run with valid service-role credentials THEN the system SHALL create a confirmed auth user for `mnqobinkosi@gmail.com` if it does not exist, or reuse the existing auth user if it does.
2. WHEN the provisioning script runs THEN the system SHALL set the owner account password to the value supplied via argument or environment variable, and SHALL NOT hardcode the password in committed source.
3. WHEN the provisioning script runs THEN the system SHALL upsert the owner's `students` profile row with `role = 'admin'` and `status = 'active'` so the account has combined admin + instructor access per Requirement 1.
4. WHEN the provisioning script is run more than once THEN it SHALL be idempotent and SHALL NOT create duplicate users or fail on an already-existing account.
5. WHEN required environment variables are missing THEN the provisioning script SHALL exit with a clear, descriptive error rather than partially provisioning.
6. WHEN the owner account is provisioned THEN the owner SHALL be able to log in via the login page and reach the admin dashboard, and SHALL be able to open instructor pages without an access-denied error.
7. WHERE the credential is documented THEN it SHALL be referenced by variable/placeholder in committed files, and the real password SHALL only be passed at runtime.

### Requirement 3: Admin Feature Verification

**User Story:** As an admin, I want every admin feature to work end-to-end with no errors, so that I can operate the platform in production.

#### Acceptance Criteria

1. WHEN an admin opens the students management page THEN the system SHALL list all students via the privileged server-side route and SHALL allow the available management actions without errors.
2. WHEN an admin creates, updates, or deletes a course THEN the system SHALL persist the change to the curriculum tables and SHALL reflect it in the app.
3. WHEN an admin manages assignments THEN the system SHALL persist changes and they SHALL appear for students.
4. WHEN an admin opens analytics THEN the system SHALL display metrics derived from real data without query errors.
5. WHEN an admin opens payments THEN the system SHALL display payment/enrollment records from the database without errors.
6. IF any admin page or admin API encounters a data or network error THEN the system SHALL render a clear error state rather than crashing or leaving the UI blank.
7. IF a non-admin requests any admin route or admin API THEN the system SHALL deny access.

### Requirement 4: Instructor Feature Verification

**User Story:** As an instructor (including the admin owner), I want every instructor feature to work end-to-end with no errors, so that I can teach effectively.

#### Acceptance Criteria

1. WHEN an instructor opens their courses, assignments, students, or messages pages THEN the system SHALL load the relevant data without query errors.
2. WHEN an instructor grades a submission THEN the system SHALL persist the grade/feedback and mark the submission graded, and the student SHALL see the updated status.
3. WHEN an instructor sends a message to a student THEN the system SHALL persist and deliver it per the messaging policies.
4. WHEN the admin owner navigates to any instructor page THEN the system SHALL load it successfully under combined access (Requirement 1).
5. IF any instructor page encounters a data or network error THEN the system SHALL render a clear error state rather than crashing.
6. IF a student requests any instructor route THEN the system SHALL deny access.

### Requirement 5: Access Control and Security Hardening

**User Story:** As a platform owner, I want access control and secrets to be secure before launch, so that the platform is safe for public use.

#### Acceptance Criteria

1. WHEN any privileged operation is performed (for example admin listing of all students, role assignment, payment updates) THEN it SHALL execute through a server-side service-role client and SHALL NOT rely on the anon client bypassing RLS.
2. WHEN the service-role key is referenced THEN it SHALL only be read from server-only environment variables and SHALL never be exposed via a `NEXT_PUBLIC_` variable or shipped in a client bundle.
3. WHEN RLS is evaluated on every public table THEN the policies SHALL permit each role only the operations it requires and SHALL deny cross-user access to per-user data.
4. WHEN an unauthenticated user requests a protected dashboard, admin, or instructor route THEN the system SHALL redirect them to the appropriate login page.
5. IF a user attempts to escalate their own role via a client-side write THEN the system SHALL prevent it (role changes occur only via service-role/privileged paths).
6. WHEN secrets or environment files are committed THEN no real secret values (service-role key, owner password, payment credentials) SHALL be present in version-controlled source.

### Requirement 6: Configuration and Deployment Readiness

**User Story:** As an operator, I want all configuration documented and validated, so that I can deploy the platform reliably.

#### Acceptance Criteria

1. WHEN the application starts and a required environment variable is missing THEN the system SHALL fail with a clear, descriptive error identifying the missing variable.
2. WHEN an operator reads the project documentation THEN it SHALL list every required environment variable (Supabase URL/anon/service-role, site URL, PeachPayments credentials) with a description and example placeholder.
3. WHEN the database schema is applied to a fresh or existing Supabase project THEN `schema.sql` SHALL apply idempotently without errors and SHALL match every table/column the code references.
4. WHEN an operator follows the documented setup steps THEN they SHALL be able to provision the owner account and reach a running, functional app.
5. WHERE deployment configuration exists (for example Vercel) THEN the documentation SHALL describe the required environment variables for the deployed environment.

### Requirement 7: Error Elimination and Build Health

**User Story:** As a developer, I want the app free of build, type, lint, and runtime errors, so that it runs and deploys reliably for public use.

#### Acceptance Criteria

1. WHEN `npm run build` is executed THEN it SHALL complete successfully with no type or build errors.
2. WHEN `npm run lint` is executed THEN it SHALL report no errors.
3. WHEN `npm test` is executed THEN existing tests SHALL pass.
4. WHEN any public, student, admin, or instructor page is loaded THEN it SHALL render without uncaught runtime exceptions or unhandled promise rejections.
5. WHERE a page depends on data that may be empty or fail to load THEN it SHALL render a safe empty/loading/error state rather than crashing.
6. WHEN dead, conflicting, or stray debug files/dependencies are found THEN they SHALL be removed or properly integrated so they do not cause confusion or runtime conflicts.

### Requirement 8: Resilient, Resumable Execution

**User Story:** As the platform owner, I want the production-readiness work performed in small independent steps, so that a network interruption during any step does not damage the rest of the platform.

#### Acceptance Criteria

1. WHEN the implementation plan is authored THEN each task SHALL be small, self-contained, and independently completable.
2. WHEN a single task is executed and interrupted (for example by a network failure) THEN the platform SHALL remain in a consistent, buildable state and prior completed tasks SHALL be unaffected.
3. WHEN a data-provisioning or migration step is performed THEN it SHALL be idempotent so it can be safely re-run after an interruption.
4. WHEN a task completes THEN its result SHALL be independently verifiable (build/lint/test or a documented smoke check) before the next task begins.

## Non-Functional / Cross-Cutting

- All new or changed Supabase table/column references in code SHALL exist in `schema.sql`.
- `npm run build`, `npm run lint`, and `npm test` SHALL remain green.
- No real secret values SHALL be committed to version control.
- Changes SHALL preserve the existing student learning flows and the capabilities delivered by the two prior specs.
