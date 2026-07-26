/**
 * Server-side guard for the student dashboard.
 *
 * Redirects unauthenticated users to /login using the cookie-bound server client
 * before any dashboard UI renders (defense in depth alongside middleware). The
 * interactive UI lives in the client `DashboardShell`.
 *
 * Requirements: 4.5, 4.6
 */
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import DashboardShell from "./DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Intercept OAuth users with incomplete profiles
  const { data: student } = await supabase
    .from("students")
    .select("location")
    .eq("id", user.id)
    .maybeSingle();

  if (!student?.location) {
    redirect("/onboarding");
  }

  return <DashboardShell>{children}</DashboardShell>;
}
