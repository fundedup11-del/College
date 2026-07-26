const SERVICE_ROLE_KEY = "YOUR_SUPABASE_TOKEN";
const PROJECT_REF = "nxdxzwhggszvoltmdfhz";

const stmts = [
  // 1. Messages table
  `CREATE TABLE IF NOT EXISTS public.messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sender_id UUID NOT NULL,
    sender_name TEXT,
    sender_role TEXT,
    content TEXT NOT NULL,
    room TEXT DEFAULT 'general',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  )`,
  `ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY`,
  `DROP POLICY IF EXISTS "Enable read for all" ON public.messages`,
  `CREATE POLICY "Enable read for all" ON public.messages FOR SELECT USING (true)`,
  `DROP POLICY IF EXISTS "Enable insert for authenticated" ON public.messages`,
  `CREATE POLICY "Enable insert for authenticated" ON public.messages FOR INSERT WITH CHECK (auth.uid() = sender_id)`,

  // 2. Notifications table
  `CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  )`,
  `ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY`,
  `DROP POLICY IF EXISTS "Enable read for owner" ON public.notifications`,
  `CREATE POLICY "Enable read for owner" ON public.notifications FOR SELECT USING (auth.uid() = user_id)`,
  `DROP POLICY IF EXISTS "Enable update for owner" ON public.notifications`,
  `CREATE POLICY "Enable update for owner" ON public.notifications FOR UPDATE USING (auth.uid() = user_id)`,
  `DROP POLICY IF EXISTS "Enable insert for all" ON public.notifications`,
  `CREATE POLICY "Enable insert for all" ON public.notifications FOR INSERT WITH CHECK (true)`,

  // 3. Storage buckets (using DML inside SQL)
  `INSERT INTO storage.buckets (id, name, public) VALUES ('course_assets', 'course_assets', true) ON CONFLICT (id) DO NOTHING`,
  `DROP POLICY IF EXISTS "Public Access" ON storage.objects`,
  `CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'course_assets')`,
  `DROP POLICY IF EXISTS "Auth Insert" ON storage.objects`,
  `CREATE POLICY "Auth Insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'course_assets' AND auth.role() = 'authenticated')`,

  // 4. Fake Data Purge
  `DELETE FROM public.courses WHERE title ILIKE '%test%' OR title ILIKE '%dummy%' OR title ILIKE '%mock%'`,
  `DELETE FROM public.afterschools WHERE name ILIKE '%test%' OR name ILIKE '%dummy%'`,
  `DELETE FROM public.students WHERE full_name ILIKE '%test%' OR email ILIKE '%test%'`,
  `DELETE FROM public.profiles WHERE full_name ILIKE '%test%' OR email ILIKE '%test%'`,
  `DELETE FROM auth.users WHERE email ILIKE '%test%'`
];

async function runStmt(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${SERVICE_ROLE_KEY}`
    },
    body: JSON.stringify({ query: sql })
  });
  const text = await res.text();
  return { status: res.status, text };
}

async function run() {
  let ok = 0, fail = 0;
  for (const stmt of stmts) {
    const { status, text } = await runStmt(stmt);
    const short = stmt.slice(0, 70).replace(/\\n/g, ' ');
    if (status === 200 || status === 201) {
      console.log(`✅ [${status}] ${short}`);
      ok++;
    } else {
      console.log(`⚠️  [${status}] ${short} => ${text.slice(0, 100)}`);
      fail++;
    }
  }
  console.log(`\nDone: ${ok} succeeded, ${fail} had issues.`);
}

run();
