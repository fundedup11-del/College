// Apply schema.sql to a Supabase project via the Management API.
// Usage: node apply_schema.mjs <accessToken> [projectRef]
// The token is read from argv (never hardcoded/committed).
import { readFileSync } from "node:fs";

const token = process.argv[2];
const ref = process.argv[3] || "nxdxzwhggszvoltmdfhz";

if (!token) {
  console.error("Missing access token. Usage: node apply_schema.mjs <accessToken> [projectRef]");
  process.exit(1);
}

const sql = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query: sql }),
});

const text = await res.text();
if (!res.ok) {
  console.error(`FAILED (${res.status}):`, text);
  process.exit(1);
}
console.log("Schema applied OK.");
console.log(text.slice(0, 2000));
