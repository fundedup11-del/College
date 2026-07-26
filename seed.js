const { createClient } = require('@supabase/supabase-js');

// Load credentials from the environment. Never hardcode the service-role key.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function seed() {
  console.log("Seeding Supabase database with a sample course...");

  const sampleCourse = {
    id: "TC-101",
    code: "TC-101",
    title: "AI & Machine Learning Foundations",
    subtitle: "The ultimate zero-to-hero program",
    price: "$499",
    duration: "6 Months",
    icon: "Bot",
    color: "var(--accent-electric)",
    cover_image: "/course-cover-1.jpg",
    enrolled: 15420,
    rating: 4.9,
    instructor: "Dr. Sarah Chen",
    levels_data: []
  };

  const { error } = await supabase.from('courses').upsert(sampleCourse);

  if (error) {
    console.error("Error inserting course:", error);
    process.exit(1);
  } else {
    console.log("Successfully seeded courses!");
  }
}

seed();
