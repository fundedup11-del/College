# Requirements Document

## Introduction

Tomorrow College is a Next.js 14 (App Router, TypeScript) online learning platform backed by Supabase. The application has grown past its original data model: the committed `schema.sql` defines only a handful of tables, while the application code queries many tables and columns that do not exist in that schema. As a result the backend is not correctly integrated, several features are incomplete or non-functional, some pages are missing or broken, and the app surfaces runtime, build, and type errors.

This feature delivers a full corrective and completion pass across three themes:

1. **Backend integration** — establish an authoritative Supabase schema (tables, columns, constraints, RLS, indexes) that matches what the code uses, and wire up correct Supabase clients for browser, server, and privileged (service-role) contexts.
2. **Feature completion** — finish incomplete or non-functional features and missing pages across student, instructor, and admin areas.
3. **Error elimination** — fix all runtime/console/build/type/lint errors and remove dead or conflicting code.

The user will provide Supabase credentials so the live database tables and SQL can be inspected and reconciled with this schema.

## Glossary

- **Student**: An authenticated learner who enrolls in courses, consumes lessons, takes quizzes/exams, submits assignments, and earns certificates.
- **Instructor**: An authenticated user who manages courses, assignments, students, and messages, and grades submissions.
- **Admin**: An authenticated user with full management access (students, courses, assignments, payments, analytics).
- **Curriculum tree**: The nested data structure of Course → Level → Module → Lesson, plus Quizzes, Assignments/Projects, Exams, and Certifications attached at the appropriate level.
- **Enrollment**: A record linking a student to a course with an active/inactive status.
- **Progress**: A student's completed lessons and passed exams per course.
- **Certificate**: A credential issued on level/course completion, downloadable as PDF and publicly verifiable via a verification hash.
- **RLS**: Row Level Security — Supabase/Postgres policies controlling row-level access.
- **Service-role client**: A Supabase client using the service-role key for privileged server-side operations, never exposed to the browser.
- **PeachPayments**: The third-party payment provider integrated for checkout, verification, and webhooks.
- **Schema drift**: The mismatch between `schema.sql` and the tables/columns the application code actually queries.

## Requirements

### Requirement 1: Authoritative Supabase Schema

**User Story:** As a developer, I want a single authoritative SQL schema that matches every table and column the application code uses, so that all queries succeed against the live database.

#### Acceptance Criteria

1. WHEN the schema is applied to a fresh Supabase project THEN the system SHALL create every table referenced by the application code, including `courses`, `course_levels`, `course_modules`, `lessons`, `quizzes`, `quiz_questions`, `assignments`, `exams`, `course_certifications`, `enrollments`, `user_progress`, `quiz_results`, `exam_results`, `submissions`, `certificates`, `notifications`, `messages`, and a profile table.
2. WHEN the application code references a column on any table (for example `lessons.video_url`, `assignments.rubric_json`, `certificates.verification_hash`, `certificates.cert_title`) THEN the schema SHALL define that column with a compatible type.
3. WHERE the code uses a single profile concept inconsistently as both `students` and `profiles` THEN the schema SHALL define one canonical profile table and the code SHALL reference it consistently (resolving the `students` vs `profiles` ambiguity).
4. WHEN the code performs an upsert with an `onConflict` target (for example `student_id, course_id` on `user_progress`, `user_id, assignment_id` on `submissions`, `student_id, level_id` on `certificates`) THEN the schema SHALL define a matching unique constraint or index so the upsert resolves correctly.
5. WHEN curriculum and progress tables reference parent records THEN the schema SHALL define foreign keys with appropriate ON DELETE behavior.
6. WHEN the schema is applied a second time THEN it SHALL be idempotent (safe to re-run) without errors.
7. WHEN the live Supabase database is inspected using the provided credentials THEN the system SHALL reconcile differences between the live tables and this schema and document required migrations.

### Requirement 2: Row Level Security and Access Policies

**User Story:** As a platform owner, I want correct RLS policies on every table, so that users can only access data they are permitted to see and privileged operations are protected.

#### Acceptance Criteria

1. WHEN RLS is enabled on every public table THEN the schema SHALL define policies covering the SELECT/INSERT/UPDATE/DELETE operations the application performs on each table.
2. WHEN a student reads or writes their own progress, quiz results, exam results, submissions, enrollments, or notifications THEN the policies SHALL allow it AND SHALL deny access to other students' rows.
3. WHEN curriculum data (courses, levels, modules, lessons, quizzes, questions, assignments, exams, certifications) is read THEN the policies SHALL allow public/authenticated read access as appropriate.
4. WHEN certificate verification is performed by an unauthenticated visitor THEN the policies SHALL allow reading the minimum fields needed to verify a certificate by its hash.
5. WHERE an operation requires privileged access (for example admin listing of all students) THEN it SHALL be performed through a server-side service-role client and SHALL NOT rely on the anon client bypassing RLS.

### Requirement 3: Supabase Client Architecture

**User Story:** As a developer, I want correct Supabase clients for browser, server, and privileged contexts, so that authentication and data access work in every part of the App Router.

#### Acceptance Criteria

1. WHEN client components access Supabase THEN the system SHALL use a browser client configured with the public URL and anon key.
2. WHEN server components, route handlers, or server actions access Supabase on behalf of the signed-in user THEN the system SHALL use a server client wired to the request's auth cookies via the auth-helpers.
3. WHEN a route handler performs a privileged operation THEN the system SHALL use a service-role client that is never imported into client bundles.
4. IF a required Supabase environment variable is missing at startup THEN the system SHALL fail with a clear, descriptive error rather than a silent undefined value.
5. WHEN the service-role key is used THEN it SHALL only be read from server-only environment variables and SHALL never be exposed via a `NEXT_PUBLIC_` variable.

### Requirement 4: Authentication, Roles, and Route Protection

**User Story:** As a user, I want to register, log in, reset my password, and verify my email according to my role, so that I reach the correct area of the app with appropriate access.

#### Acceptance Criteria

1. WHEN a visitor registers THEN the system SHALL create an auth user and a corresponding profile row, and SHALL handle email verification.
2. WHEN a user logs in via the student, instructor, or admin login pages THEN the system SHALL authenticate them and route them to the correct dashboard for their role.
3. WHEN a user requests a password reset THEN the system SHALL send a reset email and the reset/forgot-password pages SHALL complete the flow successfully.
4. WHEN an auth callback/hash is returned to the app THEN the `AuthHashHandler` SHALL process it without errors and establish the session.
5. IF an unauthenticated user requests a protected dashboard, admin, or instructor route THEN the system SHALL redirect them to the appropriate login page.
6. IF an authenticated user lacks the role required for a route (for example a student accessing admin) THEN the system SHALL deny access and redirect them.
7. WHEN a user's role is determined THEN it SHALL be derived from a reliable source (profile role column or equivalent) consistently across the app.

### Requirement 5: Curriculum Loading

**User Story:** As a student, I want courses and their full curriculum to load correctly, so that I can browse and study the material.

#### Acceptance Criteria

1. WHEN the dashboard loads THEN the system SHALL fetch courses, levels, modules, lessons, quizzes, questions, assignments, exams, and certifications and assemble them into the curriculum tree without query errors.
2. WHEN curriculum data is missing or empty THEN the system SHALL render an empty/loading state rather than crashing.
3. WHEN a query fails THEN the system SHALL surface a user-visible error state and log diagnostic detail.
4. WHEN lessons, modules, and levels are ordered THEN the system SHALL display them in their defined order.

### Requirement 6: Student Learning Flows

**User Story:** As a student, I want to track lesson progress, take quizzes and exams, and submit assignments, so that my learning is recorded and reflected in the app.

#### Acceptance Criteria

1. WHEN a student marks a lesson complete or incomplete THEN the system SHALL persist the change to `user_progress` and reflect it in the UI.
2. WHEN a student completes a quiz THEN the system SHALL record the result (score, pass/fail, answers) and update module completion state.
3. WHEN a student completes an exam THEN the system SHALL record the result, update passed exams, and update certification eligibility.
4. WHEN a student submits an assignment or project (text or file URL) THEN the system SHALL persist the submission and reflect its status (pending/submitted/graded).
5. WHEN progress-related queries return multiple or zero rows THEN the system SHALL handle them safely without `.single()` runtime crashes.
6. WHEN a student views the progress page THEN the system SHALL display accurate completion percentages derived from persisted data.

### Requirement 7: Certificates

**User Story:** As a student, I want to earn, download, and share verifiable certificates, so that I can prove my achievements.

#### Acceptance Criteria

1. WHEN a student meets the completion requirement for a level/course THEN the system SHALL issue a certificate record with a unique verification hash and notify the student.
2. WHEN a student opens the certificates page THEN the system SHALL list their issued certificates.
3. WHEN a student downloads a certificate THEN the system SHALL generate a PDF/image of the certificate.
4. WHEN a visitor opens the public verification page with a verification id/hash THEN the system SHALL display the certificate's validity and core details, or a clear "not found/invalid" state.
5. WHEN a certificate is issued more than once for the same student and level THEN the system SHALL upsert rather than create duplicates.

### Requirement 8: Community and Notifications

**User Story:** As a user, I want community messaging and notifications, so that I can communicate and stay informed.

#### Acceptance Criteria

1. WHEN a user opens the community page THEN the system SHALL load messages for the public channel and any direct messages they participate in.
2. WHEN a user sends a message THEN the system SHALL persist it and display it according to the messaging policies.
3. WHEN a notification is generated (for example a certificate earned) THEN the system SHALL persist it to `notifications` for the target user.
4. WHEN a user opens the notifications page THEN the system SHALL list their notifications and allow marking them read.

### Requirement 9: Admin Features

**User Story:** As an admin, I want to manage students, courses, assignments, payments, and analytics, so that I can operate the platform.

#### Acceptance Criteria

1. WHEN an admin opens the students management page THEN the system SHALL list all students via a privileged server-side route and allow management actions.
2. WHEN an admin manages courses (create/update/delete) THEN the system SHALL persist changes to the curriculum tables and reflect them in the app.
3. WHEN an admin manages assignments THEN the system SHALL persist changes and they SHALL appear for students.
4. WHEN an admin opens analytics THEN the system SHALL display metrics derived from real data without query errors.
5. WHEN an admin opens payments THEN the system SHALL display payment/enrollment records from the database.
6. IF a non-admin requests any admin route or admin API THEN the system SHALL deny access.

### Requirement 10: Instructor Features

**User Story:** As an instructor, I want to manage my courses, assignments, students, and messages and grade submissions, so that I can teach effectively.

#### Acceptance Criteria

1. WHEN an instructor opens their courses/assignments/students/messages pages THEN the system SHALL load the relevant data without query errors.
2. WHEN an instructor grades a submission THEN the system SHALL persist the grade and mark the submission graded, and the student SHALL see the updated status.
3. WHEN an instructor sends a message to a student THEN the system SHALL persist and deliver it per the messaging policies.
4. IF a non-instructor requests an instructor route THEN the system SHALL deny access.

### Requirement 11: Payments (PeachPayments)

**User Story:** As a student, I want to purchase a plan/course via PeachPayments, so that my enrollment and plan reflect my payment.

#### Acceptance Criteria

1. WHEN a student initiates checkout THEN the `/api/peachpayments/checkout` route SHALL create a valid checkout session with the configured credentials.
2. WHEN payment is completed THEN the `/api/peachpayments/verify` and `/api/peachpayments/webhook` routes SHALL verify the payment and update the student's plan and/or enrollment in the database.
3. IF payment verification fails or is tampered with THEN the system SHALL reject it and SHALL NOT grant access.
4. WHEN payment configuration is missing THEN the routes SHALL fail with a clear error rather than processing an invalid transaction.
5. WHERE webhooks are received THEN the system SHALL validate their authenticity before acting.

### Requirement 12: Error Elimination and Build Health

**User Story:** As a developer, I want the app free of build, type, lint, and runtime errors, so that it runs and deploys reliably.

#### Acceptance Criteria

1. WHEN `npm run build` is executed THEN it SHALL complete successfully with no type or build errors.
2. WHEN `npm run lint` is executed THEN it SHALL report no errors.
3. WHEN any page in the app is loaded THEN it SHALL render without uncaught runtime exceptions or unhandled promise rejections in the console.
4. WHERE dead or conflicting dependencies exist (for example an unused `firebase` dependency) THEN the system SHALL remove or properly integrate them so they do not cause confusion or conflicts.
5. WHEN environment variables are required THEN the project SHALL document them (for example in `.env.local`/README) so the app can be configured correctly.
6. WHEN a previously broken or missing page is requested THEN the system SHALL serve a complete, functional page.
