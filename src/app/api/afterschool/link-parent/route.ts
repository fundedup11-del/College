import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken } from "@/lib/coins";

export const dynamic = "force-dynamic";

/**
 * Parent links to a student account by email.
 * Creates an afterschool_parent_students record for each school the student is enrolled in.
 */
export async function POST(req: Request) {
  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const parentId = await userFromToken(token);
    if (!parentId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { studentEmail } = await req.json();
    if (!studentEmail) {
      return NextResponse.json({ error: "studentEmail is required" }, { status: 400 });
    }

    // Look up the student user by email
    const { data: { users }, error: lookupError } = await supabaseAdmin.auth.admin.listUsers();
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });

    const studentUser = users.find(u => u.email?.toLowerCase() === studentEmail.toLowerCase());
    if (!studentUser) return NextResponse.json({ error: "No student found with that email." }, { status: 404 });

    const studentId = studentUser.id;

    // Check if already linked
    const { data: existing } = await supabaseAdmin
      .from("afterschool_parent_students")
      .select("id")
      .eq("parent_id", parentId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (existing) return NextResponse.json({ message: "Already linked" });

    // Create the link
    const { error: insertError } = await supabaseAdmin
      .from("afterschool_parent_students")
      .insert({ parent_id: parentId, student_id: studentId });

    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });

    return NextResponse.json({ success: true, studentId, studentEmail });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
