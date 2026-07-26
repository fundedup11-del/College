const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vsssqecloywctrmewohb.supabase.co'; // Using project id derived from earlier or we can get it from .env
// Wait, I don't know the exact URL, let me parse it from .env.local

const fs = require('fs');
const env = fs.readFileSync('c:/Users/Student/Downloads/College-main (1)/College-main/.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const anonKeyMatch = env.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/);

const supabase = createClient(
  urlMatch[1].trim(),
  'YOUR_SUPABASE_TOKEN', // Service Role Key provided by User
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function checkDatabase() {
  try {
    const tables = [
      'courses', 'course_levels', 'course_modules', 'lessons', 'quizzes', 'quiz_questions', 
      'assignments', 'exams', 'exam_questions', 'course_certifications',
      'afterschools', 'afterschool_members', 'afterschool_assignments', 'afterschool_submissions'
    ];
    console.log("Checking tables...");
    for (const table of tables) {
      const { data, error } = await supabase.from(table).select('id').limit(1);
      if (error) {
        console.error(`Error querying ${table}: ${error.message}`);
      } else {
        console.log(`Table ${table} exists, ${data.length} rows found in limit 1.`);
      }
    }
  } catch (err) {
    console.error("Crash:", err);
  }
}

checkDatabase();
