import "server-only";

/**
 * Privileged Supabase client (service-role).
 *
 * Uses the service-role key and BYPASSES RLS. It must only ever be imported into
 * server code (route handlers, server actions). The `server-only` import above will
 * cause a build error if this module is ever pulled into a client bundle.
 *
 * Use for privileged operations such as admin student listing and payment webhooks.
 *
 * Requirements: 3.3, 3.5
 */
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "../env";

/** Service-role Supabase client. Never expose this to the browser. */
export const supabaseAdmin = createClient(
  getSupabaseUrl(),
  getSupabaseServiceRoleKey(),
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);
