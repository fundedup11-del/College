import "server-only";

/**
 * Server Supabase client (cookie-bound).
 *
 * Uses the SSR package's `createServerClient`, wired to the request's auth cookies
 * via next/headers, so it acts on behalf of the signed-in user. RLS is enforced.
 * Use it from server components, layouts, and route handlers acting as the user.
 * For privileged operations use the admin client instead.
 *
 * Requirements: 3.2
 */
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { getSupabaseAnonKey, getSupabaseUrl } from "../env";

/** Create a cookie-bound server Supabase client for the current request. */
export const createServerSupabase = async () => {
  const cookieStore = await cookies();
  return createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        // In Server Components, cookie mutation throws — safe to ignore because the
        // middleware refreshes the session cookie on every request.
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          /* no-op in read-only (server component) contexts */
        }
      },
    },
  });
};
