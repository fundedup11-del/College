const PAT = 'YOUR_SUPABASE_TOKEN';
const PROJECT_REF = 'vsssqecloywctrmewohb';

async function runSQL(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${PAT}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query })
  });
  
  if (!res.ok) {
    console.error('Error:', await res.text());
    return;
  }
  
  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
}

async function check() {
  console.log("Checking tables...");
  await runSQL(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public';
  `);
  
  console.log("Checking buckets...");
  await runSQL(`
    SELECT id, name, public 
    FROM storage.buckets;
  `);
}

check();
