/**
 * Backward-compatible re-export of the browser Supabase client.
 *
 * Existing imports of `@/lib/supabase` keep working; new code should import from
 * `@/lib/supabase/client`, `@/lib/supabase/server`, or `@/lib/supabase/admin`
 * depending on the execution context.
 *
 * Requirements: 3.1
 */
export { supabase, createBrowserSupabase } from "./supabase/client";
