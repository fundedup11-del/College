/**
 * Centralized environment-variable access and validation.
 *
 * Public (browser-safe) variables are prefixed with NEXT_PUBLIC_ and may be read
 * anywhere. Server-only secrets (e.g. the Supabase service-role key) must NEVER be
 * exposed through a NEXT_PUBLIC_ variable and are only read on the server.
 *
 * Each accessor throws a clear, descriptive error when a required variable is
 * missing rather than letting a silent `undefined` propagate (Req 3.4, 3.5).
 */

/** Read a required variable, throwing a descriptive error when absent/blank. */
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing required environment variable "${name}". ` +
        `Add it to your .env.local (and deployment environment) before starting the app.`
    );
  }
  return value;
}

/** Guard against accidentally exposing a secret through a NEXT_PUBLIC_ variable. */
function assertServerOnly(name: string): void {
  if (name.startsWith("NEXT_PUBLIC_")) {
    throw new Error(
      `Environment variable "${name}" is server-only and must not use the NEXT_PUBLIC_ prefix.`
    );
  }
  if (typeof window !== "undefined") {
    throw new Error(
      `Attempted to read server-only environment variable "${name}" in the browser. ` +
        `This value must only be accessed in server code (route handlers, server components, server actions).`
    );
  }
}

/** Public Supabase project URL (browser-safe). */
export function getSupabaseUrl(): string {
  return requireEnv("NEXT_PUBLIC_SUPABASE_URL");
}

/** Public Supabase anon key (browser-safe). */
export function getSupabaseAnonKey(): string {
  return requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

/** Absolute site URL used as the redirect base for auth emails (browser-safe). */
export function getSiteUrl(): string {
  return requireEnv("NEXT_PUBLIC_SITE_URL");
}

/**
 * Supabase service-role key — server-only. Throws if read in the browser or if the
 * variable is missing. Never expose this value to client bundles.
 */
export function getSupabaseServiceRoleKey(): string {
  assertServerOnly("SUPABASE_SERVICE_ROLE_KEY");
  return requireEnv("SUPABASE_SERVICE_ROLE_KEY");
}

/**
 * Resend API key — server-only, OPTIONAL. Returns undefined when unset so the
 * email layer can no-op gracefully (mirrors payment simulation mode).
 */
export function getResendApiKey(): string | undefined {
  if (typeof window !== "undefined") return undefined;
  const value = process.env.RESEND_API_KEY;
  return value && value.trim() !== "" ? value : undefined;
}

/** "From" address for transactional email. Falls back to a safe default. */
export function getEmailFrom(): string {
  const value = process.env.EMAIL_FROM;
  return value && value.trim() !== "" ? value : "Tomorrow Skills <onboarding@resend.dev>";
}

/** Convenience grouping of the public (browser-safe) environment variables. */
export const publicEnv = {
  get supabaseUrl(): string {
    return getSupabaseUrl();
  },
  get supabaseAnonKey(): string {
    return getSupabaseAnonKey();
  },
  get siteUrl(): string {
    return getSiteUrl();
  },
};
