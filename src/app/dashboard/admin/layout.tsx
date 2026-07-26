/**
 * Server-side admin guard for /dashboard/admin/**.
 *
 * Resolves the authoritative role from students.role. Unauthenticated users are
 * redirected to login; authenticated non-admins are redirected to /dashboard.
 *
 * Requirements: 4.6, 9.6
 */
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { resolveUserRole, canAccessAdmin } from "@/lib/auth/roles";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login/admin");
  }

  const role = await resolveUserRole(supabase, user.id);
  if (!canAccessAdmin(role)) {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
