/**
 * Server-side instructor guard for /instructor/**.
 *
 * Resolves the authoritative role from students.role. Unauthenticated users are
 * redirected to the instructor login; authenticated non-instructors are
 * redirected to /dashboard. The interactive UI lives in the client
 * `InstructorShell`.
 *
 * Requirements: 4.6, 10.4
 */
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { resolveUserRole, canAccessInstructor } from "@/lib/auth/roles";
import InstructorShell from "./InstructorShell";

export default async function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login/instructor");
  }

  const role = await resolveUserRole(supabase, user.id);
  if (!canAccessInstructor(role)) {
    redirect("/dashboard");
  }

  return <InstructorShell>{children}</InstructorShell>;
}
