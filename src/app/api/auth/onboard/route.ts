import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "onboard"), 10, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { firstName, lastName, location, studyGoal, learningStyle, language } = await req.json();

    if (!location) {
      return NextResponse.json({ error: "Location is required" }, { status: 400 });
    }

    const fullName = [firstName, lastName].filter(Boolean).join(" ");

    // Update students table
    const { error: studentErr } = await supabaseAdmin
      .from("students")
      .update({
        first_name: firstName,
        last_name: lastName,
        full_name: fullName || user.email?.split("@")[0] || "Student",
        location: location
      })
      .eq("id", user.id);

    if (studentErr) throw studentErr;

    // Update profiles table (preferences)
    const { error: profileErr } = await supabaseAdmin
      .from("profiles")
      .update({
        preferences: {
          study_goal: studyGoal || "1 hour / day",
          learning_style: learningStyle || "Mixed (Video + Reading)",
          language: language || "English"
        }
      })
      .eq("id", user.id);

    // If profile doesn't exist yet, insert it
    if (profileErr) {
      await supabaseAdmin.from("profiles").upsert({
        id: user.id,
        preferences: {
          study_goal: studyGoal || "1 hour / day",
          learning_style: learningStyle || "Mixed (Video + Reading)",
          language: language || "English"
        }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
