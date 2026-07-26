"use client";

/**
 * Browser Supabase client.
 *
 * Uses the SSR package's `createBrowserClient` (re-exported by
 * @supabase/auth-helpers-nextjs), configured with the public URL + anon key. It
 * shares the auth session with the server via cookies, and RLS is enforced.
 *
 * The shared `supabase` export is a lazy proxy: the underlying client is only
 * constructed on first property access (in the browser), so importing this module
 * during static prerendering does not invoke the browser-only factory.
 *
 * Requirements: 3.1
 */
import { createBrowserClient } from "@supabase/auth-helpers-nextjs";

type BrowserClient = ReturnType<typeof createBrowserClient>;

// Use STATIC process.env.NEXT_PUBLIC_* references so Next.js inlines them into the
// browser bundle at build time. (Dynamic process.env[key] access is NOT inlined and
// would be undefined in the browser.)
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

/** Create a fresh browser Supabase client instance. */
export const createBrowserSupabase = (): BrowserClient =>
  createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let _client: BrowserClient | null = null;
function getClient(): BrowserClient {
  if (!_client) {
    _client = createBrowserSupabase();
  }
  return _client;
}

/**
 * Shared browser client. Implemented as a lazy proxy so the underlying client is
 * created only when first used (in the browser), never at import/prerender time.
 */
export const supabase = new Proxy({} as BrowserClient, {
  get(_target, prop, receiver) {
    const client = getClient();
    const value = Reflect.get(client as object, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
