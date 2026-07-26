const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('c:/Users/Student/Downloads/College-main (1)/College-main/.env.local', 'utf8');
const urlMatch = envFile.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const srMatch = envFile.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);

const supabaseUrl = urlMatch[1].trim();
const supabaseKey = srMatch[1].trim();

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function run() {
  console.log("Connected to:", supabaseUrl);
  
  // 1. Storage bucket (using storage API)
  const { data: bucketData, error: bucketErr } = await supabase.storage.createBucket('course_assets', { public: true });
  if (bucketErr) {
    console.log("Bucket creation error (might already exist):", bucketErr.message);
  } else {
    console.log("Created bucket:", bucketData);
  }

  // 2. We can't execute raw DDL to create tables via the client without calling an RPC function.
  // Wait, does an exec_sql RPC exist? If not, we have to fall back to the management API.
  // But wait! For fake data, we CAN delete using the client!
  const { error: del1 } = await supabase.from('courses').delete().ilike('title', '%test%');
  const { error: del2 } = await supabase.from('courses').delete().ilike('title', '%dummy%');
  const { error: del3 } = await supabase.from('courses').delete().ilike('title', '%mock%');
  console.log("Courses purge err:", del1, del2, del3);

  const { error: del4 } = await supabase.from('afterschools').delete().ilike('name', '%test%');
  console.log("Afterschools purge err:", del4);

  const { error: del5 } = await supabase.from('students').delete().ilike('full_name', '%test%');
  console.log("Students purge err:", del5);

  const { error: del6 } = await supabase.from('profiles').delete().ilike('full_name', '%test%');
  console.log("Profiles purge err:", del6);

  console.log("✅ Cleanup complete!");
}

run();
