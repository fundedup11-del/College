-- ==========================================
-- TOMORROW COLLEGE FULL SUPABASE SCHEMA
-- ==========================================

-- 1. COURSES TABLE
CREATE TABLE IF NOT EXISTS public.courses (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT,
    price TEXT,
    duration TEXT,
    icon TEXT,
    color TEXT,
    cover_image TEXT,
    pdf_syllabus TEXT,
    enrolled INTEGER DEFAULT 0,
    rating NUMERIC DEFAULT 0,
    instructor TEXT,
    levels_data JSONB, -- Retained nullable for backward compatibility; curriculum is now normalized below
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Backward-compatible column reconciliation for existing `courses` tables
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS pdf_syllabus TEXT;
-- Catalog & discovery columns
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS outcomes JSONB;

-- 1a. COURSE LEVELS TABLE (normalized curriculum: course -> levels)
CREATE TABLE IF NOT EXISTS public.course_levels (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    level_order INTEGER,
    locked_by_default BOOLEAN DEFAULT false
);
-- Sequential unlocking: if set, this level unlocks only when the given exam is passed.
ALTER TABLE public.course_levels ADD COLUMN IF NOT EXISTS unlock_exam_id TEXT;

-- 1b. COURSE MODULES TABLE (normalized curriculum: level -> modules)
CREATE TABLE IF NOT EXISTS public.course_modules (
    id TEXT PRIMARY KEY,
    level_id TEXT NOT NULL REFERENCES public.course_levels(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    module_order INTEGER
);

-- 1c. LESSONS TABLE (normalized curriculum: module -> lessons)
CREATE TABLE IF NOT EXISTS public.lessons (
    id TEXT PRIMARY KEY,
    module_id TEXT NOT NULL REFERENCES public.course_modules(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    mins INTEGER,
    lesson_order INTEGER,
    video_url TEXT,
    pdf_url TEXT,
    image_url TEXT,
    content TEXT
);
-- Catalog: allow some lessons to be previewable without enrollment
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS is_preview BOOLEAN DEFAULT false;
-- Video transcript text (optional)
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS transcript TEXT;

-- 1c-i. LESSON PROGRESS TABLE (per-lesson video position + completion)
CREATE TABLE IF NOT EXISTS public.lesson_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
    course_id TEXT,
    position_seconds INTEGER DEFAULT 0,
    duration_seconds INTEGER,
    completed BOOLEAN DEFAULT false,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(student_id, lesson_id)
);

-- 1d. QUIZZES TABLE (normalized curriculum: module -> quizzes)
CREATE TABLE IF NOT EXISTS public.quizzes (
    id TEXT PRIMARY KEY,
    module_id TEXT NOT NULL REFERENCES public.course_modules(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    mins INTEGER,
    passing_score INTEGER
);

-- 1e. QUIZ QUESTIONS TABLE (normalized curriculum: quiz -> questions)
CREATE TABLE IF NOT EXISTS public.quiz_questions (
    id TEXT PRIMARY KEY,
    quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    type TEXT,
    question TEXT NOT NULL,
    options_json JSONB,
    correct_answer_idx INTEGER,
    question_order INTEGER
);

-- 1f. ASSIGNMENTS TABLE (normalized curriculum: level -> assignments)
CREATE TABLE IF NOT EXISTS public.assignments (
    id TEXT PRIMARY KEY,
    level_id TEXT NOT NULL REFERENCES public.course_levels(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    type TEXT,
    due TEXT,
    time_est TEXT,
    instructions TEXT,
    rubric_json JSONB
);
-- Peer review settings for an assignment
ALTER TABLE public.assignments ADD COLUMN IF NOT EXISTS peer_reviewed BOOLEAN DEFAULT false;
ALTER TABLE public.assignments ADD COLUMN IF NOT EXISTS peer_reviews_required INTEGER DEFAULT 3;

-- 1g. EXAMS TABLE (normalized curriculum: level -> exams)
CREATE TABLE IF NOT EXISTS public.exams (
    id TEXT PRIMARY KEY,
    level_id TEXT NOT NULL REFERENCES public.course_levels(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    duration_mins INTEGER,
    questions_count INTEGER,
    passing_score INTEGER,
    date_str TEXT,
    attempts_allowed INTEGER
);

-- 1g-i. EXAM QUESTIONS TABLE (normalized curriculum: exam -> questions)
CREATE TABLE IF NOT EXISTS public.exam_questions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    type TEXT,
    question TEXT NOT NULL,
    options_json JSONB,
    correct_answer_idx INTEGER,
    question_order INTEGER
);

-- 1h. COURSE CERTIFICATIONS TABLE (normalized curriculum: level -> certifications)
CREATE TABLE IF NOT EXISTS public.course_certifications (
    id TEXT PRIMARY KEY,
    level_id TEXT NOT NULL REFERENCES public.course_levels(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    requirement TEXT,
    icon TEXT,
    color TEXT
);

-- 2. STUDENTS (CANONICAL PROFILE) TABLE
-- The single authoritative profile table for every authenticated user.
-- `role` is the authoritative role source (mirrored into auth.users.user_metadata.role).
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    first_name TEXT,
    last_name TEXT,
    full_name TEXT,
    plan TEXT DEFAULT 'free',
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'instructor', 'admin')),
    status TEXT DEFAULT 'active',
    location TEXT,
    avatar_url TEXT,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3. USER PROGRESS TABLE
CREATE TABLE IF NOT EXISTS public.user_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    completed_lessons JSONB DEFAULT '[]'::jsonb, -- Array of lesson IDs
    passed_exams JSONB DEFAULT '[]'::jsonb, -- Array of exam IDs
    overall_percentage INTEGER DEFAULT 0,
    last_accessed TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(student_id, course_id)
);

-- 3a. ENROLLMENTS TABLE
-- Links a student to a course they are enrolled in. One row per (student, course).
CREATE TABLE IF NOT EXISTS public.enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(student_id, course_id)
);

-- 3b. QUIZ RESULTS TABLE
-- One row per quiz attempt by a student.
CREATE TABLE IF NOT EXISTS public.quiz_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id TEXT,
    quiz_id TEXT,
    score INTEGER,
    passed BOOLEAN,
    answers JSONB,
    attempted_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3c. EXAM RESULTS TABLE
-- One row per exam attempt by a student.
CREATE TABLE IF NOT EXISTS public.exam_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id TEXT,
    exam_id TEXT,
    score INTEGER,
    passed BOOLEAN,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3d. SUBMISSIONS TABLE
-- Assignment submissions by a student. One row per (user, assignment).
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    student TEXT,
    student_name TEXT,
    email TEXT,
    assignment TEXT,
    assignment_id TEXT,
    course TEXT,
    course_id TEXT,
    level_id TEXT,
    content TEXT,
    file_url TEXT,
    graded BOOLEAN DEFAULT false,
    score INTEGER,
    grade TEXT,
    feedback TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(user_id, assignment_id)
);

-- Backward-compatible reconciliation for existing `submissions` tables
ALTER TABLE public.submissions ADD COLUMN IF NOT EXISTS score INTEGER;

-- 4. CERTIFICATES TABLE
CREATE TABLE IF NOT EXISTS public.certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    level_id TEXT NOT NULL,
    cert_title TEXT,
    student_name TEXT,
    course_title TEXT,
    level_name TEXT,
    issued_date TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    verification_hash TEXT UNIQUE NOT NULL,
    UNIQUE(student_id, level_id)
);

-- Backward-compatible column reconciliation for existing `certificates` tables
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS cert_title TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS student_name TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS course_title TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS level_name TEXT;

-- Guarded addition of the (student_id, level_id) uniqueness constraint (drives certificate upserts)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'certificates_student_id_level_id_key'
    ) THEN
        ALTER TABLE public.certificates
            ADD CONSTRAINT certificates_student_id_level_id_key UNIQUE (student_id, level_id);
    END IF;
END$$;

-- 4a. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    title TEXT,
    message TEXT,
    type TEXT,
    link TEXT,
    read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 4b. PAYMENTS TABLE
-- Records payment transactions (e.g. PeachPayments). Written by privileged
-- server routes (service role); read by admins.
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
    course_id TEXT,
    amount NUMERIC DEFAULT 0,
    currency TEXT DEFAULT 'ZAR',
    plan TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
    provider TEXT DEFAULT 'peachpayments',
    reference TEXT, -- provider checkout/transaction reference (idempotency)
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_reference ON public.payments (reference) WHERE reference IS NOT NULL;

-- 4c. COURSE REVIEWS TABLE (one rating/review per student per course)
CREATE TABLE IF NOT EXISTS public.course_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(student_id, course_id)
);

-- 4d. PEER REVIEWS TABLE (one review per reviewer per submission)
CREATE TABLE IF NOT EXISTS public.peer_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    scores_json JSONB,
    score INTEGER,
    comments TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(submission_id, reviewer_id)
);

-- 5. MESSAGES & COMMUNITY TABLE
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    recipient_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL means public/community channel
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- The community UI organizes messages into named channels ("rooms") and denormalizes
-- the sender's display name/role for fast rendering. Added idempotently so existing
-- deployments are reconciled.
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS room TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS sender_name TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS sender_role TEXT;
CREATE INDEX IF NOT EXISTS idx_messages_room_created_at ON public.messages (room, created_at);

-- ==========================================
-- T-COINS ECONOMY (gamified, payment-free)
-- Balances are server-authoritative: a DB trigger blocks clients from editing
-- their own t_coins; only the service-role (API routes) may change balances.
-- ==========================================
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS t_coins INTEGER NOT NULL DEFAULT 100;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS referral_code TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS referred_by UUID;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS last_daily_claim DATE;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS daily_streak INTEGER DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_referral_code ON public.students (referral_code) WHERE referral_code IS NOT NULL;
-- Backfill referral codes for any pre-existing students (only where missing).
UPDATE public.students SET referral_code = upper(substr(md5(random()::text || id::text), 1, 8)) WHERE referral_code IS NULL;

-- Per-course cost in T-Coins (0 = free).
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS coin_cost INTEGER DEFAULT 0;

-- Ledger of every coin movement (earned/spent/transferred).
CREATE TABLE IF NOT EXISTS public.coin_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    related_user_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coin_tx_user ON public.coin_transactions (user_id, created_at DESC);
ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Coin tx view own or staff" ON public.coin_transactions;
CREATE POLICY "Coin tx view own or staff" ON public.coin_transactions FOR SELECT
USING (auth.uid() = user_id OR public.is_staff());
-- Inserts happen via the service-role client only (RLS bypassed); no client policy.

-- Achievements earned by learners (one row per user per achievement key).
CREATE TABLE IF NOT EXISTS public.achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    coins INTEGER DEFAULT 0,
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, key)
);
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Achievements view own or staff" ON public.achievements;
CREATE POLICY "Achievements view own or staff" ON public.achievements FOR SELECT
USING (auth.uid() = user_id OR public.is_staff());

-- Lesson bookmarks (learners save lessons to revisit). User-owned.
CREATE TABLE IF NOT EXISTS public.lesson_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL,
    course_id TEXT,
    lesson_title TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, lesson_id)
);
ALTER TABLE public.lesson_bookmarks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Bookmarks manage own" ON public.lesson_bookmarks;
CREATE POLICY "Bookmarks manage own" ON public.lesson_bookmarks FOR ALL
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ==========================================
-- SECURITY DEFINER HELPERS
-- ==========================================

-- public.is_staff(): returns TRUE when the current auth.uid() corresponds to a
-- `students` row whose role is 'admin' or 'instructor'. Used by curriculum write
-- policies (tasks 1.10-1.12) to gate inserts/updates to staff only.
--
-- SECURITY DEFINER lets this function read students.role regardless of RLS on the
-- students table (it runs with the function owner's privileges). A fixed search_path
-- is set to prevent search_path hijacking in a SECURITY DEFINER context.
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = auth.uid()
          AND s.role IN ('admin', 'instructor')
    );
$$;

-- public.handle_new_user(): on every new auth.users row, create the matching
-- canonical `students` profile. Runs for ALL signups (email + OAuth), so a profile
-- always exists. Role is ALWAYS 'student' here for security — privileged roles are
-- granted out-of-band (SQL or the service-role client), never from signup metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    ref_code TEXT;
    referrer UUID;
    new_code TEXT;
BEGIN
    ref_code := NEW.raw_user_meta_data->>'ref';
    new_code := upper(substr(md5(random()::text || NEW.id::text), 1, 8));

    INSERT INTO public.students (id, email, first_name, last_name, full_name, role, t_coins, referral_code)
    VALUES (
        NEW.id,
        NEW.email,
        NEW.raw_user_meta_data->>'first_name',
        NEW.raw_user_meta_data->>'last_name',
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        'student',
        100,
        new_code
    )
    ON CONFLICT (id) DO NOTHING;

    -- Welcome bonus ledger entry.
    INSERT INTO public.coin_transactions (user_id, amount, type, description)
    VALUES (NEW.id, 100, 'signup_bonus', 'Welcome bonus — 100 T-Coins');

    -- Referral: if signed up with a valid code, credit the referrer.
    IF ref_code IS NOT NULL AND length(ref_code) > 0 THEN
        SELECT id INTO referrer FROM public.students WHERE referral_code = upper(ref_code) LIMIT 1;
        IF referrer IS NOT NULL AND referrer <> NEW.id THEN
            UPDATE public.students SET referred_by = referrer WHERE id = NEW.id;
            UPDATE public.students SET t_coins = t_coins + 50 WHERE id = referrer;
            INSERT INTO public.coin_transactions (user_id, amount, type, description, related_user_id)
            VALUES (referrer, 50, 'referral', 'Referral bonus — a friend joined', NEW.id);
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- public.prevent_role_escalation(): block users from changing their own `role`.
-- Only staff (existing admins/instructors) or the service-role client may change a
-- role; otherwise the previous value is restored. Prevents privilege escalation
-- through the students UPDATE policy.
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        IF NOT (public.is_staff() OR auth.role() = 'service_role') THEN
            NEW.role := OLD.role;
        END IF;
    END IF;
    -- T-Coin balance is server-authoritative: only the service-role may change it.
    IF NEW.t_coins IS DISTINCT FROM OLD.t_coins THEN
        IF auth.role() <> 'service_role' THEN
            NEW.t_coins := OLD.t_coins;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_student_role ON public.students;
CREATE TRIGGER guard_student_role
    BEFORE UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- ==========================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================

-- Enable RLS on every public table. ENABLE statements are idempotent (safe to re-run).
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
-- Curriculum tables
ALTER TABLE public.course_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_certifications ENABLE ROW LEVEL SECURITY;
-- Per-user tables (policies added in task 1.11)
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.peer_reviews ENABLE ROW LEVEL SECURITY;

-- Courses: Everyone can view, only admins/instructors can edit (For now, allowing all edits)
DROP POLICY IF EXISTS "Courses viewable by everyone" ON public.courses;
CREATE POLICY "Courses viewable by everyone" ON public.courses FOR SELECT USING (true);
DROP POLICY IF EXISTS "Courses insertable by all" ON public.courses;
CREATE POLICY "Courses insertable by all" ON public.courses FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Courses updatable by all" ON public.courses;
CREATE POLICY "Courses updatable by all" ON public.courses FOR UPDATE USING (true);

-- ------------------------------------------------------------------
-- Curriculum tables: public read (SELECT USING true); writes limited
-- to staff (admin/instructor) via public.is_staff().
-- ------------------------------------------------------------------

-- course_levels
DROP POLICY IF EXISTS "Course levels viewable by everyone" ON public.course_levels;
CREATE POLICY "Course levels viewable by everyone" ON public.course_levels FOR SELECT USING (true);
DROP POLICY IF EXISTS "Course levels writable by staff" ON public.course_levels;
CREATE POLICY "Course levels writable by staff" ON public.course_levels FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- course_modules
DROP POLICY IF EXISTS "Course modules viewable by everyone" ON public.course_modules;
CREATE POLICY "Course modules viewable by everyone" ON public.course_modules FOR SELECT USING (true);
DROP POLICY IF EXISTS "Course modules writable by staff" ON public.course_modules;
CREATE POLICY "Course modules writable by staff" ON public.course_modules FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- lessons
DROP POLICY IF EXISTS "Lessons viewable by everyone" ON public.lessons;
CREATE POLICY "Lessons viewable by everyone" ON public.lessons FOR SELECT USING (true);
DROP POLICY IF EXISTS "Lessons writable by staff" ON public.lessons;
CREATE POLICY "Lessons writable by staff" ON public.lessons FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- quizzes
DROP POLICY IF EXISTS "Quizzes viewable by everyone" ON public.quizzes;
CREATE POLICY "Quizzes viewable by everyone" ON public.quizzes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Quizzes writable by staff" ON public.quizzes;
CREATE POLICY "Quizzes writable by staff" ON public.quizzes FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- quiz_questions
DROP POLICY IF EXISTS "Quiz questions viewable by everyone" ON public.quiz_questions;
CREATE POLICY "Quiz questions viewable by everyone" ON public.quiz_questions FOR SELECT USING (true);
DROP POLICY IF EXISTS "Quiz questions writable by staff" ON public.quiz_questions;
CREATE POLICY "Quiz questions writable by staff" ON public.quiz_questions FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- assignments
DROP POLICY IF EXISTS "Assignments viewable by everyone" ON public.assignments;
CREATE POLICY "Assignments viewable by everyone" ON public.assignments FOR SELECT USING (true);
DROP POLICY IF EXISTS "Assignments writable by staff" ON public.assignments;
CREATE POLICY "Assignments writable by staff" ON public.assignments FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- exams
DROP POLICY IF EXISTS "Exams viewable by everyone" ON public.exams;
CREATE POLICY "Exams viewable by everyone" ON public.exams FOR SELECT USING (true);
DROP POLICY IF EXISTS "Exams writable by staff" ON public.exams;
CREATE POLICY "Exams writable by staff" ON public.exams FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- exam_questions
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Exam questions viewable by everyone" ON public.exam_questions;
CREATE POLICY "Exam questions viewable by everyone" ON public.exam_questions FOR SELECT USING (true);
DROP POLICY IF EXISTS "Exam questions writable by staff" ON public.exam_questions;
CREATE POLICY "Exam questions writable by staff" ON public.exam_questions FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- course_certifications
DROP POLICY IF EXISTS "Course certifications viewable by everyone" ON public.course_certifications;
CREATE POLICY "Course certifications viewable by everyone" ON public.course_certifications FOR SELECT USING (true);
DROP POLICY IF EXISTS "Course certifications writable by staff" ON public.course_certifications;
CREATE POLICY "Course certifications writable by staff" ON public.course_certifications FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Students: Users can view and update their own profile
DROP POLICY IF EXISTS "Students view own profile" ON public.students;
CREATE POLICY "Students view own profile" ON public.students FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Students insert own profile" ON public.students;
CREATE POLICY "Students insert own profile" ON public.students FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Students update own profile" ON public.students;
CREATE POLICY "Students update own profile" ON public.students FOR UPDATE USING (auth.uid() = id);
-- Staff (admin/instructor) may read all student profiles
DROP POLICY IF EXISTS "Students staff select all" ON public.students;
CREATE POLICY "Students staff select all" ON public.students FOR SELECT USING (public.is_staff());

-- Progress: Users can only see and update their own progress
DROP POLICY IF EXISTS "Progress view own" ON public.user_progress;
CREATE POLICY "Progress view own" ON public.user_progress FOR SELECT USING (auth.uid() = student_id);
DROP POLICY IF EXISTS "Progress insert own" ON public.user_progress;
CREATE POLICY "Progress insert own" ON public.user_progress FOR INSERT WITH CHECK (auth.uid() = student_id);
DROP POLICY IF EXISTS "Progress update own" ON public.user_progress;
CREATE POLICY "Progress update own" ON public.user_progress FOR UPDATE USING (auth.uid() = student_id);

-- Certificates: Publicly verifiable. Issuance is server-authoritative only —
-- the service-role client (which bypasses RLS) is the sole writer via
-- /api/certificates/issue. No client INSERT/UPDATE policy is granted, so a user
-- cannot mint or alter their own credential directly.
DROP POLICY IF EXISTS "Certificates viewable by everyone" ON public.certificates;
CREATE POLICY "Certificates viewable by everyone" ON public.certificates FOR SELECT USING (true);
-- Legacy client-side issuance policies removed (superseded by server route).
DROP POLICY IF EXISTS "Certificates insert own" ON public.certificates;
DROP POLICY IF EXISTS "Certificates update own" ON public.certificates;

-- ------------------------------------------------------------------
-- Per-user tables: each user may read/write only their own rows.
-- (user_progress policies are defined above.)
-- ------------------------------------------------------------------

-- quiz_results (owner column: student_id)
DROP POLICY IF EXISTS "Quiz results view own" ON public.quiz_results;
CREATE POLICY "Quiz results view own" ON public.quiz_results FOR SELECT USING (auth.uid() = student_id);
DROP POLICY IF EXISTS "Quiz results insert own" ON public.quiz_results;
CREATE POLICY "Quiz results insert own" ON public.quiz_results FOR INSERT WITH CHECK (auth.uid() = student_id);
DROP POLICY IF EXISTS "Quiz results update own" ON public.quiz_results;
CREATE POLICY "Quiz results update own" ON public.quiz_results FOR UPDATE USING (auth.uid() = student_id);

-- exam_results (owner column: student_id)
DROP POLICY IF EXISTS "Exam results view own" ON public.exam_results;
CREATE POLICY "Exam results view own" ON public.exam_results FOR SELECT USING (auth.uid() = student_id);
DROP POLICY IF EXISTS "Exam results insert own" ON public.exam_results;
CREATE POLICY "Exam results insert own" ON public.exam_results FOR INSERT WITH CHECK (auth.uid() = student_id);
DROP POLICY IF EXISTS "Exam results update own" ON public.exam_results;
CREATE POLICY "Exam results update own" ON public.exam_results FOR UPDATE USING (auth.uid() = student_id);

-- submissions (owner column: user_id)
DROP POLICY IF EXISTS "Submissions view own" ON public.submissions;
CREATE POLICY "Submissions view own" ON public.submissions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Submissions insert own" ON public.submissions;
CREATE POLICY "Submissions insert own" ON public.submissions FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Submissions update own" ON public.submissions;
CREATE POLICY "Submissions update own" ON public.submissions FOR UPDATE USING (auth.uid() = user_id);
-- Peer review: allow reading submissions that belong to a peer-reviewed assignment
-- (in addition to the owner-only policy above). Staff may always read.
DROP POLICY IF EXISTS "Submissions readable for peer review" ON public.submissions;
CREATE POLICY "Submissions readable for peer review" ON public.submissions FOR SELECT
USING (
  auth.uid() = user_id
  OR public.is_staff()
  OR EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.id = submissions.assignment_id AND a.peer_reviewed = true
  )
);

-- enrollments (owner column: student_id)
DROP POLICY IF EXISTS "Enrollments view own" ON public.enrollments;
CREATE POLICY "Enrollments view own" ON public.enrollments FOR SELECT USING (auth.uid() = student_id);
DROP POLICY IF EXISTS "Enrollments insert own" ON public.enrollments;
CREATE POLICY "Enrollments insert own" ON public.enrollments FOR INSERT WITH CHECK (auth.uid() = student_id);
DROP POLICY IF EXISTS "Enrollments update own" ON public.enrollments;
CREATE POLICY "Enrollments update own" ON public.enrollments FOR UPDATE USING (auth.uid() = student_id);

-- notifications (owner column: user_id)
DROP POLICY IF EXISTS "Notifications view own" ON public.notifications;
CREATE POLICY "Notifications view own" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Notifications insert own" ON public.notifications;
CREATE POLICY "Notifications insert own" ON public.notifications FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Notifications update own" ON public.notifications;
CREATE POLICY "Notifications update own" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- payments: a user may read their own payments; staff may read/update all.
-- Inserts/most writes happen via the service-role client (RLS bypassed).
DROP POLICY IF EXISTS "Payments view own" ON public.payments;
CREATE POLICY "Payments view own" ON public.payments FOR SELECT USING (auth.uid() = user_id OR public.is_staff());
DROP POLICY IF EXISTS "Payments staff update" ON public.payments;
CREATE POLICY "Payments staff update" ON public.payments FOR UPDATE USING (public.is_staff());

-- lesson_progress (owner column: student_id)
DROP POLICY IF EXISTS "Lesson progress view own" ON public.lesson_progress;
CREATE POLICY "Lesson progress view own" ON public.lesson_progress FOR SELECT USING (auth.uid() = student_id);
DROP POLICY IF EXISTS "Lesson progress insert own" ON public.lesson_progress;
CREATE POLICY "Lesson progress insert own" ON public.lesson_progress FOR INSERT WITH CHECK (auth.uid() = student_id);
DROP POLICY IF EXISTS "Lesson progress update own" ON public.lesson_progress;
CREATE POLICY "Lesson progress update own" ON public.lesson_progress FOR UPDATE USING (auth.uid() = student_id);

-- course_reviews: public read (for catalog/landing); a student manages only their own.
DROP POLICY IF EXISTS "Course reviews public read" ON public.course_reviews;
CREATE POLICY "Course reviews public read" ON public.course_reviews FOR SELECT USING (true);
DROP POLICY IF EXISTS "Course reviews insert own" ON public.course_reviews;
CREATE POLICY "Course reviews insert own" ON public.course_reviews FOR INSERT WITH CHECK (auth.uid() = student_id);
DROP POLICY IF EXISTS "Course reviews update own" ON public.course_reviews;
CREATE POLICY "Course reviews update own" ON public.course_reviews FOR UPDATE USING (auth.uid() = student_id);
DROP POLICY IF EXISTS "Course reviews delete own" ON public.course_reviews;
CREATE POLICY "Course reviews delete own" ON public.course_reviews FOR DELETE USING (auth.uid() = student_id);

-- peer_reviews: reviewers manage their own; submission authors may read reviews of
-- their submissions; staff may read all.
DROP POLICY IF EXISTS "Peer reviews reviewer select own" ON public.peer_reviews;
CREATE POLICY "Peer reviews reviewer select own" ON public.peer_reviews FOR SELECT
USING (
  auth.uid() = reviewer_id
  OR public.is_staff()
  OR EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.id = peer_reviews.submission_id AND s.user_id = auth.uid()
  )
);
DROP POLICY IF EXISTS "Peer reviews reviewer insert own" ON public.peer_reviews;
CREATE POLICY "Peer reviews reviewer insert own" ON public.peer_reviews FOR INSERT WITH CHECK (auth.uid() = reviewer_id);
DROP POLICY IF EXISTS "Peer reviews reviewer update own" ON public.peer_reviews;
CREATE POLICY "Peer reviews reviewer update own" ON public.peer_reviews FOR UPDATE USING (auth.uid() = reviewer_id);

-- Messages: Users can see messages sent to them, sent by them, or public channel messages
DROP POLICY IF EXISTS "Messages viewable by participants" ON public.messages;
CREATE POLICY "Messages viewable by participants" ON public.messages FOR SELECT 
USING (auth.uid() = sender_id OR auth.uid() = recipient_id OR recipient_id IS NULL);

DROP POLICY IF EXISTS "Messages insertable by sender" ON public.messages;
CREATE POLICY "Messages insertable by sender" ON public.messages FOR INSERT 
WITH CHECK (auth.uid() = sender_id);

-- ==========================================
-- MONETIZATION CONFIG (pricing tiers, promo codes, bundles)
-- Added idempotently. Public read; staff-only writes via is_staff().
-- ==========================================

CREATE TABLE IF NOT EXISTS public.pricing_tiers (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    price TEXT NOT NULL,
    active BOOLEAN DEFAULT true,
    tier_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.promo_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    discount INTEGER NOT NULL DEFAULT 0,
    expiry TEXT,
    max_uses INTEGER DEFAULT 0,
    uses INTEGER DEFAULT 0,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bundles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    price TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
-- Bundle catalog/checkout columns: description, the set of included course ids,
-- and an active flag. course_ids is a JSONB array of course id strings.
ALTER TABLE public.bundles ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.bundles ADD COLUMN IF NOT EXISTS course_ids JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.bundles ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;

ALTER TABLE public.pricing_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bundles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pricing tiers readable" ON public.pricing_tiers;
CREATE POLICY "Pricing tiers readable" ON public.pricing_tiers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Pricing tiers writable by staff" ON public.pricing_tiers;
CREATE POLICY "Pricing tiers writable by staff" ON public.pricing_tiers FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Promo codes readable" ON public.promo_codes;
CREATE POLICY "Promo codes readable" ON public.promo_codes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Promo codes writable by staff" ON public.promo_codes;
CREATE POLICY "Promo codes writable by staff" ON public.promo_codes FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Bundles readable" ON public.bundles;
CREATE POLICY "Bundles readable" ON public.bundles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Bundles writable by staff" ON public.bundles;
CREATE POLICY "Bundles writable by staff" ON public.bundles FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Seed the default pricing tiers (idempotent)
INSERT INTO public.pricing_tiers (id, title, price, active, tier_order) VALUES
  ('tier-monthly', 'Monthly Subscription', 'R499/month', true, 1),
  ('tier-level', 'Single Level Access', 'R1,500', true, 2),
  ('tier-full', 'Full AI Program', 'R12,000', true, 3),
  ('tier-mentorship', 'Premium Mentorship', 'R5,000/month', false, 4)
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- EXTENDED PROFILE TABLE (1:1 with auth user)
-- Stores extra profile fields used by the profile page. Core identity/role
-- remains in public.students; this holds optional extended details.
-- ==========================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    phone TEXT,
    location TEXT,
    bio TEXT,
    linkedin_url TEXT,
    github_url TEXT,
    website_url TEXT,
    avatar_url TEXT,
    preferences JSONB,
    notif_prefs JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles select own" ON public.profiles;
CREATE POLICY "Profiles select own" ON public.profiles FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Profiles staff select all" ON public.profiles;
CREATE POLICY "Profiles staff select all" ON public.profiles FOR SELECT USING (public.is_staff());
DROP POLICY IF EXISTS "Profiles insert own" ON public.profiles;
CREATE POLICY "Profiles insert own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Profiles update own" ON public.profiles;
CREATE POLICY "Profiles update own" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- ==========================================
-- SUPPORT TICKETS
-- Real ticketing with status workflow and staff responses (replaces dumping
-- support requests into the messages 'support' room). Added idempotently.
-- ==========================================
CREATE TABLE IF NOT EXISTS public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    email TEXT,
    category TEXT,
    subject TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    response TEXT,
    responder_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON public.support_tickets (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON public.support_tickets (status);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- Owners manage their own tickets; staff may read and update all tickets.
DROP POLICY IF EXISTS "Support tickets view own or staff" ON public.support_tickets;
CREATE POLICY "Support tickets view own or staff" ON public.support_tickets FOR SELECT
USING (auth.uid() = user_id OR public.is_staff());
DROP POLICY IF EXISTS "Support tickets insert own" ON public.support_tickets;
CREATE POLICY "Support tickets insert own" ON public.support_tickets FOR INSERT
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Support tickets update own or staff" ON public.support_tickets;
CREATE POLICY "Support tickets update own or staff" ON public.support_tickets FOR UPDATE
USING (auth.uid() = user_id OR public.is_staff());

-- ==========================================
-- ANNOUNCEMENT DISMISSALS
-- Server-side persistence of which announcements a user has dismissed, so the
-- dismissed state and unread badge sync across devices (was localStorage-only).
-- Added idempotently.
-- ==========================================
CREATE TABLE IF NOT EXISTS public.announcement_dismissals (
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    announcement_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (user_id, announcement_id)
);

ALTER TABLE public.announcement_dismissals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Announcement dismissals manage own" ON public.announcement_dismissals;
CREATE POLICY "Announcement dismissals manage own" ON public.announcement_dismissals FOR ALL
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ==========================================
-- AFTERSCHOOL — multi-tenant mini-LMS
-- Instructors/organisations build & own their own school. Admin approves the
-- afterschool; the owner approves learners who join. The owner has full control
-- over their afterschool's branding, members, classes, and announcements.
-- ==========================================

-- An afterschool is one owner's school. status: pending (awaiting admin) →
-- approved (live) → suspended. Owners edit branding; only staff change status
-- (enforced by a trigger below).
CREATE TABLE IF NOT EXISTS public.afterschools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT UNIQUE,
    tagline TEXT,
    about TEXT,
    category TEXT,
    banner_url TEXT,
    logo_url TEXT,
    theme_color TEXT DEFAULT '#4f46e5',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'suspended', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_afterschools_owner ON public.afterschools (owner_id);
ALTER TABLE public.afterschools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Afterschools readable" ON public.afterschools;
CREATE POLICY "Afterschools readable" ON public.afterschools FOR SELECT
USING (status = 'approved' OR owner_id = auth.uid() OR public.is_staff());
DROP POLICY IF EXISTS "Afterschools insert own" ON public.afterschools;
CREATE POLICY "Afterschools insert own" ON public.afterschools FOR INSERT
WITH CHECK (owner_id = auth.uid() AND status = 'pending');
DROP POLICY IF EXISTS "Afterschools update own or staff" ON public.afterschools;
CREATE POLICY "Afterschools update own or staff" ON public.afterschools FOR UPDATE
USING (owner_id = auth.uid() OR public.is_staff());

-- Block owners from approving their own afterschool — only staff/service-role may
-- change status.
CREATE OR REPLACE FUNCTION public.guard_afterschool_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF NOT (public.is_staff() OR auth.role() = 'service_role') THEN
            NEW.status := OLD.status;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS afterschool_status_guard ON public.afterschools;
CREATE TRIGGER afterschool_status_guard BEFORE UPDATE ON public.afterschools
    FOR EACH ROW EXECUTE FUNCTION public.guard_afterschool_status();

-- Membership: learners request to join; the owner approves.
CREATE TABLE IF NOT EXISTS public.afterschool_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(afterschool_id, student_id)
);
ALTER TABLE public.afterschool_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "AS members read" ON public.afterschool_members;
CREATE POLICY "AS members read" ON public.afterschool_members FOR SELECT
USING (
  student_id = auth.uid()
  OR public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "AS members request join" ON public.afterschool_members;
CREATE POLICY "AS members request join" ON public.afterschool_members FOR INSERT
WITH CHECK (student_id = auth.uid() AND status = 'pending');
DROP POLICY IF EXISTS "AS members owner manage" ON public.afterschool_members;
CREATE POLICY "AS members owner manage" ON public.afterschool_members FOR UPDATE
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);

-- Content feed: classes / announcements / materials posted by the owner.
CREATE TABLE IF NOT EXISTS public.afterschool_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'class' CHECK (type IN ('class', 'announcement', 'material')),
    title TEXT NOT NULL,
    content TEXT,
    video_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_as_posts ON public.afterschool_posts (afterschool_id, created_at DESC);
ALTER TABLE public.afterschool_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "AS posts read" ON public.afterschool_posts;
CREATE POLICY "AS posts read" ON public.afterschool_posts FOR SELECT
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.afterschool_members m WHERE m.afterschool_id = afterschool_posts.afterschool_id AND m.student_id = auth.uid() AND m.status = 'approved')
);
DROP POLICY IF EXISTS "AS posts owner write" ON public.afterschool_posts;
CREATE POLICY "AS posts owner write" ON public.afterschool_posts FOR ALL
USING (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()));

-- Attachable materials on a post (PowerPoint, PDF notes, docs, etc.).
ALTER TABLE public.afterschool_posts ADD COLUMN IF NOT EXISTS file_url TEXT;
ALTER TABLE public.afterschool_posts ADD COLUMN IF NOT EXISTS file_name TEXT;

-- Denormalized joiner identity so an afterschool owner (not platform staff) can
-- display member names without reading the students table (blocked by RLS).
ALTER TABLE public.afterschool_members ADD COLUMN IF NOT EXISTS student_name TEXT;
ALTER TABLE public.afterschool_members ADD COLUMN IF NOT EXISTS student_email TEXT;


-- ==========================================
-- AFTERSCHOOL — richer LMS: discussions, completion, live sessions
-- ==========================================

-- Threaded discussion under a class/post (owner + approved members).
CREATE TABLE IF NOT EXISTS public.afterschool_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.afterschool_posts(id) ON DELETE CASCADE,
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    user_name TEXT,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_as_comments ON public.afterschool_comments (post_id, created_at);
ALTER TABLE public.afterschool_comments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS comments read" ON public.afterschool_comments;
CREATE POLICY "AS comments read" ON public.afterschool_comments FOR SELECT
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.afterschool_members m WHERE m.afterschool_id = afterschool_comments.afterschool_id AND m.student_id = auth.uid() AND m.status = 'approved')
);
DROP POLICY IF EXISTS "AS comments write own" ON public.afterschool_comments;
CREATE POLICY "AS comments write own" ON public.afterschool_comments FOR INSERT
WITH CHECK (
  user_id = auth.uid()
  AND (
    EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.afterschool_members m WHERE m.afterschool_id = afterschool_comments.afterschool_id AND m.student_id = auth.uid() AND m.status = 'approved')
  )
);
DROP POLICY IF EXISTS "AS comments delete own" ON public.afterschool_comments;
CREATE POLICY "AS comments delete own" ON public.afterschool_comments FOR DELETE USING (user_id = auth.uid());

-- Per-learner class completion.
CREATE TABLE IF NOT EXISTS public.afterschool_class_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    post_id UUID NOT NULL REFERENCES public.afterschool_posts(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(post_id, student_id)
);
ALTER TABLE public.afterschool_class_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS progress read" ON public.afterschool_class_progress;
CREATE POLICY "AS progress read" ON public.afterschool_class_progress FOR SELECT
USING (
  student_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "AS progress write own" ON public.afterschool_class_progress;
CREATE POLICY "AS progress write own" ON public.afterschool_class_progress FOR INSERT WITH CHECK (student_id = auth.uid());
DROP POLICY IF EXISTS "AS progress delete own" ON public.afterschool_class_progress;
CREATE POLICY "AS progress delete own" ON public.afterschool_class_progress FOR DELETE USING (student_id = auth.uid());

-- Scheduled live sessions / events.
CREATE TABLE IF NOT EXISTS public.afterschool_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    starts_at TIMESTAMP WITH TIME ZONE,
    meeting_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_as_events ON public.afterschool_events (afterschool_id, starts_at);
ALTER TABLE public.afterschool_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS events read" ON public.afterschool_events;
CREATE POLICY "AS events read" ON public.afterschool_events FOR SELECT
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.afterschool_members m WHERE m.afterschool_id = afterschool_events.afterschool_id AND m.student_id = auth.uid() AND m.status = 'approved')
);
DROP POLICY IF EXISTS "AS events owner write" ON public.afterschool_events;
CREATE POLICY "AS events owner write" ON public.afterschool_events FOR ALL
USING (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()));


-- ==========================================
-- AFTERSCHOOL — assignments, submissions & grading
-- ==========================================

CREATE TABLE IF NOT EXISTS public.afterschool_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    instructions TEXT,
    due_date TIMESTAMP WITH TIME ZONE,
    points INTEGER DEFAULT 100,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_as_assignments ON public.afterschool_assignments (afterschool_id, created_at DESC);
ALTER TABLE public.afterschool_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS assignments read" ON public.afterschool_assignments;
CREATE POLICY "AS assignments read" ON public.afterschool_assignments FOR SELECT
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.afterschool_members m WHERE m.afterschool_id = afterschool_assignments.afterschool_id AND m.student_id = auth.uid() AND m.status = 'approved')
);
DROP POLICY IF EXISTS "AS assignments owner write" ON public.afterschool_assignments;
CREATE POLICY "AS assignments owner write" ON public.afterschool_assignments FOR ALL
USING (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()));

CREATE TABLE IF NOT EXISTS public.afterschool_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES public.afterschool_assignments(id) ON DELETE CASCADE,
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    student_name TEXT,
    content TEXT,
    file_url TEXT,
    score INTEGER,
    feedback TEXT,
    graded BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(assignment_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_as_subs ON public.afterschool_submissions (assignment_id);
ALTER TABLE public.afterschool_submissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS subs read" ON public.afterschool_submissions;
CREATE POLICY "AS subs read" ON public.afterschool_submissions FOR SELECT
USING (
  student_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "AS subs insert own" ON public.afterschool_submissions;
CREATE POLICY "AS subs insert own" ON public.afterschool_submissions FOR INSERT WITH CHECK (student_id = auth.uid());
DROP POLICY IF EXISTS "AS subs update own or owner" ON public.afterschool_submissions;
CREATE POLICY "AS subs update own or owner" ON public.afterschool_submissions FOR UPDATE
USING (
  student_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);

-- Only the afterschool owner (or service role) may set grade fields; a student
-- editing their own submission cannot fake a score.
CREATE OR REPLACE FUNCTION public.guard_afterschool_grade()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE is_owner BOOLEAN;
BEGIN
    IF (NEW.score IS DISTINCT FROM OLD.score) OR (NEW.feedback IS DISTINCT FROM OLD.feedback) OR (NEW.graded IS DISTINCT FROM OLD.graded) THEN
        SELECT EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = NEW.afterschool_id AND a.owner_id = auth.uid()) INTO is_owner;
        IF NOT (is_owner OR auth.role() = 'service_role') THEN
            NEW.score := OLD.score; NEW.feedback := OLD.feedback; NEW.graded := OLD.graded;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS afterschool_grade_guard ON public.afterschool_submissions;
CREATE TRIGGER afterschool_grade_guard BEFORE UPDATE ON public.afterschool_submissions
    FOR EACH ROW EXECUTE FUNCTION public.guard_afterschool_grade();

-- ==========================================
-- AFTERSCHOOL — attendance tracking
-- ==========================================
CREATE TABLE IF NOT EXISTS public.afterschool_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    event_id UUID REFERENCES public.afterschool_events(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'excused')),
    notes TEXT,
    marked_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(event_id, student_id)
);
ALTER TABLE public.afterschool_attendance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS attendance read" ON public.afterschool_attendance;
CREATE POLICY "AS attendance read" ON public.afterschool_attendance FOR SELECT
USING (
  student_id = auth.uid()
  OR public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "AS attendance owner write" ON public.afterschool_attendance;
CREATE POLICY "AS attendance owner write" ON public.afterschool_attendance FOR ALL
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
)
WITH CHECK (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
);

-- ==========================================
-- AFTERSCHOOL — timetable / weekly schedule
-- ==========================================
CREATE TABLE IF NOT EXISTS public.afterschool_timetable (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    afterschool_id UUID NOT NULL REFERENCES public.afterschools(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun,1=Mon,...,6=Sat
    start_time TEXT NOT NULL, -- e.g. "09:00"
    end_time TEXT NOT NULL,
    subject TEXT NOT NULL,
    room TEXT,
    color TEXT DEFAULT '#4f46e5',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.afterschool_timetable ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "AS timetable read" ON public.afterschool_timetable;
CREATE POLICY "AS timetable read" ON public.afterschool_timetable FOR SELECT
USING (
  public.is_staff()
  OR EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.afterschool_members m WHERE m.afterschool_id = afterschool_timetable.afterschool_id AND m.student_id = auth.uid() AND m.status = 'approved')
);
DROP POLICY IF EXISTS "AS timetable owner write" ON public.afterschool_timetable;
CREATE POLICY "AS timetable owner write" ON public.afterschool_timetable FOR ALL
USING (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.afterschools a WHERE a.id = afterschool_id AND a.owner_id = auth.uid()));

-- SQL script to create tables for Phase 1

-- 1. Discussion Likes
CREATE TABLE IF NOT EXISTS public.afterschool_comment_likes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    comment_id UUID REFERENCES public.afterschool_comments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL, -- references auth.users
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(comment_id, student_id)
);

-- RLS for comment likes
ALTER TABLE public.afterschool_comment_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for all users" ON public.afterschool_comment_likes FOR SELECT USING (true);
CREATE POLICY "Enable insert for authenticated users" ON public.afterschool_comment_likes FOR INSERT WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Enable delete for owner" ON public.afterschool_comment_likes FOR DELETE USING (auth.uid() = student_id);


-- 2. Inbox Messaging
CREATE TABLE IF NOT EXISTS public.afterschool_messages (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    afterschool_id UUID REFERENCES public.afterschools(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL, -- auth.users
    sender_name TEXT,
    receiver_id UUID NOT NULL, -- auth.users
    content TEXT NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS for messages
ALTER TABLE public.afterschool_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read for sender or receiver" ON public.afterschool_messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
CREATE POLICY "Enable insert for sender" ON public.afterschool_messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "Enable update for receiver" ON public.afterschool_messages FOR UPDATE USING (auth.uid() = receiver_id);

-- Also, let's expose these via the service role key using our test script to apply them.

-- SQL script to create tables for Phase 2 and 3

-- Extend afterschool_posts
ALTER TABLE public.afterschool_posts ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT false;
ALTER TABLE public.afterschool_posts ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN DEFAULT false;

-- Extend afterschool_comments
ALTER TABLE public.afterschool_comments ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN DEFAULT false;
ALTER TABLE public.afterschool_comments ADD COLUMN IF NOT EXISTS is_solved BOOLEAN DEFAULT false;

-- Extend afterschool_assignments for Interactive Quizzes
ALTER TABLE public.afterschool_assignments ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'assignment'; -- 'assignment' or 'quiz'
ALTER TABLE public.afterschool_assignments ADD COLUMN IF NOT EXISTS quiz_data_json JSONB; -- holds questions, options, correct answers

-- Extend afterschool_submissions for Quizzes
ALTER TABLE public.afterschool_submissions ADD COLUMN IF NOT EXISTS quiz_answers_json JSONB; -- holds student answers

-- 3. Parents System
CREATE TABLE IF NOT EXISTS public.afterschool_parents (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL, -- references auth.users for parent login
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- RLS for parents
ALTER TABLE public.afterschool_parents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for own parent" ON public.afterschool_parents FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Enable insert for own parent" ON public.afterschool_parents FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Enable update for own parent" ON public.afterschool_parents FOR UPDATE USING (auth.uid() = user_id);

-- Linking table: parent <-> student
CREATE TABLE IF NOT EXISTS public.afterschool_parent_students (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    parent_id UUID REFERENCES public.afterschool_parents(id) ON DELETE CASCADE,
    student_id UUID NOT NULL, -- references auth.users
    link_code TEXT, -- specific code used to link
    status TEXT DEFAULT 'approved',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(parent_id, student_id)
);

-- RLS for parent_students link
ALTER TABLE public.afterschool_parent_students ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read for linked parent or student" ON public.afterschool_parent_students FOR SELECT USING (true); -- simplified for now
CREATE POLICY "Enable insert for parent" ON public.afterschool_parent_students FOR INSERT WITH CHECK (true);
