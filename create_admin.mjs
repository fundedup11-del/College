/**
 * Promote (or create) an admin user.
 *
 * Usage:
 *   # Reads keys from the environment (recommended):
 *   #   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *   node create_admin.mjs <email> <password>
 *
 * This uses the SERVICE-ROLE client to:
 *   1. Create a confirmed auth user (or reuse the existing one), and
 *   2. Set the authoritative role in public.students to 'admin'.
 *
 * The app reads roles from students.role (not user_metadata), so this is the
 * supported way to grant admin access.
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Missing env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running."
  );
  process.exit(1);
}

const email = process.argv[2];
const password = process.argv[3];

if (!email || !password) {
  console.error("Usage: node create_admin.mjs <email> <password>");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function run() {
  // 1. Create the auth user (email pre-confirmed). If it already exists, look it up.
  let userId;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role: "admin", full_name: "Administrator" },
  });

  if (createError) {
    if (/already.*registered|exists/i.test(createError.message)) {
      // Find the existing user by listing (paginated) and matching email.
      let page = 1;
      while (!userId) {
        const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (listErr) throw listErr;
        const found = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (found) userId = found.id;
        if (!found && list.users.length < 200) break;
        page += 1;
      }
      if (!userId) throw new Error(`User ${email} exists but could not be located.`);
      console.log("User already exists — promoting to admin.");
    } else {
      throw createError;
    }
  } else {
    userId = created.user.id;
    console.log("Created new auth user.");
  }

  // 2. Upsert the canonical profile with role='admin' (service role bypasses the
  //    role-escalation guard).
  const { error: upsertError } = await admin.from("students").upsert(
    {
      id: userId,
      email,
      full_name: "Administrator",
      role: "admin",
      status: "active",
    },
    { onConflict: "id" }
  );
  if (upsertError) throw upsertError;

  console.log(`✅ ${email} is now an admin.`);
}

run().catch((e) => {
  console.error("Failed:", e.message);
  process.exit(1);
});
