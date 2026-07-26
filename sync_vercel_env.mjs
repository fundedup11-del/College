// Upsert env vars to the linked Vercel project. Usage: node sync_vercel_env.mjs <vercelToken>
import { readFileSync } from "node:fs";

const token = process.argv[2];
if (!token) { console.error("Usage: node sync_vercel_env.mjs <vercelToken>"); process.exit(1); }

const proj = JSON.parse(readFileSync(new URL("./.vercel/project.json", import.meta.url), "utf8"));
const projectId = proj.projectId;
const teamId = proj.orgId;

const local = Object.fromEntries(
  readFileSync(new URL("./.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
);

const PROD_SITE_URL = "https://tomorrow-college-lms.vercel.app";

const vars = [
  { key: "NEXT_PUBLIC_SUPABASE_URL", value: local.NEXT_PUBLIC_SUPABASE_URL, type: "plain", target: ["production", "preview", "development"] },
  { key: "NEXT_PUBLIC_SUPABASE_ANON_KEY", value: local.NEXT_PUBLIC_SUPABASE_ANON_KEY, type: "plain", target: ["production", "preview", "development"] },
  { key: "SUPABASE_SERVICE_ROLE_KEY", value: local.SUPABASE_SERVICE_ROLE_KEY, type: "encrypted", target: ["production", "preview", "development"] },
  { key: "NEXT_PUBLIC_SITE_URL", value: PROD_SITE_URL, type: "plain", target: ["production"] },
  { key: "PEACH_ENTITY_ID", value: local.PEACH_ENTITY_ID, type: "encrypted", target: ["production", "preview"] },
  { key: "PEACH_SECRET", value: local.PEACH_SECRET, type: "encrypted", target: ["production", "preview"] },
  { key: "PEACH_WEBHOOK_SECRET", value: local.PEACH_WEBHOOK_SECRET, type: "encrypted", target: ["production", "preview"] },
  { key: "RESEND_API_KEY", value: local.RESEND_API_KEY, type: "encrypted", target: ["production", "preview", "development"] },
  { key: "EMAIL_FROM", value: local.EMAIL_FROM, type: "plain", target: ["production", "preview", "development"] },
];

for (const v of vars) {
  if (!v.value) { console.log(`- skip ${v.key} (no local value)`); continue; }
  const res = await fetch(`https://api.vercel.com/v10/projects/${projectId}/env?upsert=true&teamId=${teamId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(v),
  });
  console.log(res.ok ? `✓ ${v.key}` : `! ${v.key}: ${res.status} ${await res.text()}`);
}
console.log("Env sync complete.");
