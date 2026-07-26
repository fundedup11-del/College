const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://nxdxzwhggszvoltmdfhz.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54ZHh6d2hnZ3N6dm9sdG1kZmh6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3OTIwOTU0MCwiZXhwIjoyMDk0Nzg1NTQwfQ.rYpqvDqMJbfU9gjNaXLxpyOxQTUDlJWo-A8XufJKDDY');

async function fix() {
  const { data: levels } = await supabase.from('course_levels').select('id');
  if(!levels) return;
  for (const l of levels) {
    const { data: mods } = await supabase.from('course_modules').select('id, title').eq('level_id', l.id).order('module_order');
    let i = 1;
    for (const m of mods || []) {
      const clean = m.title.replace(/^Module \d+(:\s*)?/, '').trim();
      const newTitle = 'Module ' + i + (clean ? ': ' + clean : '');
      await supabase.from('course_modules').update({ title: newTitle }).eq('id', m.id);
      console.log('Updated:', m.title, '->', newTitle);
      i++;
    }
  }
}
fix();
