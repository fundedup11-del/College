const fs = require('fs');

// Find all CSS files in src/app/dashboard
const cssFiles = require('child_process')
  .execSync('find src/app/dashboard -name "*.css" -not -name "layout.module.css" -not -name "dashboard.module.css" -not -path "*/courses/courses.module.css"')
  .toString().trim().split('\n').filter(Boolean);

for (const file of cssFiles) {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  const replacements = [
    // Backgrounds
    [/rgba\(8,15,31,0\.\d+\)/g, '#fff'],
    [/rgba\(6,12,26,0\.\d+\)/g, '#fff'],
    [/rgba\(4,8,15,0\.\d+\)/g, '#fff'],
    [/rgba\(0,0,0,0\.0[1-5]\)/g, 'var(--primary-dark)'],
    [/rgba\(0,0,0,0\.06\)/g, 'var(--primary-border)'],
    [/rgba\(0,0,0,0\.07\)/g, 'var(--primary-border)'],
    [/rgba\(0,0,0,0\.08\)/g, 'var(--primary-border)'],
    [/rgba\(0,0,0,0\.1\)/g, 'var(--primary-border)'],
    [/rgba\(0,0,0,0\.12\)/g, 'var(--primary-border-hover)'],
    [/rgba\(0,0,0,0\.2\)/g, 'var(--primary-border-hover)'],
    // Cyan/neon colors
    [/#00c8ff/g, 'var(--accent-electric)'],
    [/#0066ff/g, 'var(--accent-electric)'],
    [/rgba\(0,200,255,0\.\d+\)/g, 'var(--accent-electric-dim)'],
    [/rgba\(0,184,255,0\.\d+\)/g, 'var(--accent-electric-dim)'],
    [/rgba\(0,100,255,0\.\d+\)/g, 'var(--accent-electric-dim)'],
    [/linear-gradient\(90deg,\s*transparent,\s*rgba\(0,200,255[^)]*\),\s*transparent\)/g, 'transparent'],
    // Dark text colors
    [/#3a4555/g, 'var(--text-muted)'],
    [/#647080/g, 'var(--text-muted)'],
    // Dark backgrounds in box-shadow
    [/rgba\(0,0,0,0\.[3-9]\d*\)/g, 'rgba(0,0,0,0.08)'],
    [/rgba\(0,0,0,0\.5\)/g, 'rgba(0,0,0,0.08)'],
    // border-radius smoothing
    [/border-radius:\s*20px/g, 'border-radius: 8px'],
    [/border-radius:\s*18px/g, 'border-radius: 8px'],
    [/border-radius:\s*16px/g, 'border-radius: 8px'],
    [/border-radius:\s*14px/g, 'border-radius: 8px'],
    [/border-radius:\s*24px/g, 'border-radius: 12px'],
    [/border-radius:\s*28px/g, 'border-radius: 12px'],
    // Animated scan lines
    [/animation:\s*scan-line[^;]+;/g, ''],
    // Card backgrounds
    [/var\(--primary-card\)/g, '#fff'],
  ];

  for (const [from, to] of replacements) {
    if (content.match(from)) {
      content = content.replace(from, to);
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated: ' + file);
  }
}

console.log('Done.');
