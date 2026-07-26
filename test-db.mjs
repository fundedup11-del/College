import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://nxdxzwhggszvoltmdfhz.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54ZHh6d2hnZ3N6dm9sdG1kZmh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyMDk1NDAsImV4cCI6MjA5NDc4NTU0MH0.hqHJ2VqSsCWpuWmRzYkRGReYHRzQEvwKRmN5nrKpTek';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  console.log("Connecting to Supabase at", supabaseUrl);
  try {
    const { data, error } = await supabase.from('courses').select('id').limit(1);
    if (error) {
      console.log("Error querying 'courses':", error.message);
      console.log("Connected to Supabase, but the table might not exist yet.");
    } else {
      console.log("Successfully connected to Supabase and queried 'courses' table.");
    }
  } catch (err) {
    console.error("Connection failed:", err.message);
  }
}

testConnection();
