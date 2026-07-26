/**
 * Next.js middleware: refreshes the Supabase auth session on every matched request
 * and guards protected route groups.
 *
 * - Unauthenticated access to /dashboard/** or /instructor/** redirects to the
 *   matching login page.
 * - Authenticated users lacking the required role for /dashboard/admin/** or
 *   /instructor/** are redirected to /dashboard.
 *
 * The matcher is scoped to protected paths so static/public routes are untouched.
 *
 * Requirements: 4.5, 4.6
 */
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { normalizeRole, canAccessAdmin, canAccessInstructor } from "@/lib/auth/roles";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: { headers: req.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          res = NextResponse.next({ request: { headers: req.headers } });
          cookiesToSet.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session on every matched request.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = req.nextUrl;
  const isAdminRoute = pathname.startsWith("/dashboard/admin");
  const isInstructorRoute = pathname.startsWith("/instructor");

  // Unauthenticated → redirect to the appropriate login page.
  if (!user) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = isAdminRoute
      ? "/login/admin"
      : isInstructorRoute
      ? "/login/instructor"
      : "/login";
    loginUrl.search = `?redirect=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(loginUrl);
  }

  // Role-gated areas: resolve authoritative role from students.role.
  if (isAdminRoute || isInstructorRoute) {
    const { data } = await supabase
      .from("students")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    const role = normalizeRole((data as { role?: unknown } | null)?.role);

    if (isAdminRoute && !canAccessAdmin(role)) {
      const url = req.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (isInstructorRoute && !canAccessInstructor(role)) {
      const url = req.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return res;
}

export const config = {
  matcher: ["/dashboard/:path*", "/instructor/:path*"],
};
