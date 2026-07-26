const fs = require('fs');

// All TSX files in dashboard
const tsxFiles = require('child_process')
  .execSync('find src/app/dashboard src/app/instructor -name "*.tsx"')
  .toString().trim().split('\n').filter(Boolean);

for (const file of tsxFiles) {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  const replacements = [
    // Dark backgrounds in inline styles
    [/rgba\(8,15,31,0\.\d+\)/g, 'var(--primary-card)'],
    [/rgba\(6,12,26,0\.\d+\)/g, 'var(--primary-card)'],
    [/rgba\(4,8,15,0\.\d+\)/g, 'var(--primary-card)'],
    [/"rgba\(0,0,0,0\.2\)"/g, '"var(--primary-dark)"'],
    // Cyan/neon
    [/"#00c8ff"/g, '"var(--accent-electric)"'],
    [/"#00b8ff"/g, '"var(--accent-electric)"'],
    [/rgba\(0,200,255,0\.\d+\)/g, 'var(--accent-electric-dim)'],
    [/rgba\(0,184,255,0\.\d+\)/g, 'var(--accent-electric-dim)'],
    // Background in style attributes
    [/background:\s*"rgba\(8,15,31[^"]*\)"/g, 'background: "var(--primary-card)"'],
    [/background:\s*"rgba\(0,0,0,0\.2\)"/g, 'background: "var(--primary-dark)"'],
    // Border
    [/border:\s*"1px solid rgba\(0,0,0,0\.0[5-9]\)"/g, 'border: "1px solid var(--primary-border)"'],
    [/border:\s*"1px solid rgba\(0,0,0,0\.[12]\)"/g, 'border: "1px solid var(--primary-border)"'],
    // Dark text
    [/"#3a4555"/g, '"var(--text-muted)"'],
    [/"#647080"/g, '"var(--text-muted)"'],
    // Border-radius cleanup
    [/borderRadius:\s*"20px"/g, 'borderRadius: "8px"'],
    [/borderRadius:\s*"18px"/g, 'borderRadius: "8px"'],
    [/borderRadius:\s*"16px"/g, 'borderRadius: "8px"'],
    [/borderRadius:\s*"24px"/g, 'borderRadius: "12px"'],
    [/borderRadius:\s*"28px"/g, 'borderRadius: "12px"'],
  ];

  for (const [from, to] of replacements) {
    if (content.match(from)) {
      content = content.replace(new RegExp(from, 'g'), to);
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated TSX: ' + file);
  }
}

console.log('Done updating TSX files.');
