import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const envContent = fs.readFileSync('.env.vercel', 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  if (line.includes('=')) {
    const [key, ...rest] = line.split('=');
    let val = rest.join('=');
    val = val.replace(/^["']|["']$/g, '');
    envVars[key] = val;
  }
});

const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await supabase.from('course_modules').select('id, title').limit(3);
  console.log('Modules:', data);
  console.log('Error:', error);
  
  if (data && data.length > 0) {
     const moduleId = data[0].id;
     console.log("Found valid module:", moduleId);
  }
}

run();
