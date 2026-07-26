// Ensure required Supabase Storage buckets exist (public where needed).
// Reads service-role key + URL from .env.local. Usage: node ensure_buckets.mjs
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("./.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing URL or service-role key in .env.local");
  process.exit(1);
}

const buckets = [
  { id: "course_assets", public: true },
  { id: "avatars", public: true },
  { id: "assignments", public: true },
];

const headers = { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": "application/json" };

const listRes = await fetch(`${url}/storage/v1/bucket`, { headers });
const existing = listRes.ok ? await listRes.json() : [];
const existingIds = new Set((existing || []).map((b) => b.id));
console.log("Existing buckets:", [...existingIds].join(", ") || "(none)");

for (const b of buckets) {
  if (existingIds.has(b.id)) {
    console.log(`✓ ${b.id} already exists`);
    continue;
  }
  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers,
    body: JSON.stringify({ id: b.id, name: b.id, public: b.public }),
  });
  console.log(res.ok ? `+ created ${b.id} (public=${b.public})` : `! failed ${b.id}: ${await res.text()}`);
}
