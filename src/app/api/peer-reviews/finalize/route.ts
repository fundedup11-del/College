import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { finalizeIfReady } from "@/lib/peerReview";

export const dynamic = "force-dynamic";

/**
 * Finalize peer grading for a submission once it has enough reviews.
 *
 * Auth: requires a signed-in user (cookie session). The grade write uses the
 * service-role client so it can update another student's submission row.
 *
 * Requirements: 5.4, 5.5
 */
export async function POST(req: Request) {
  try {
    const { submissionId, required } = await req.json();
    if (!submissionId) {
      return NextResponse.json({ error: "submissionId is required" }, { status: 400 });
    }

    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await finalizeIfReady(
      supabaseAdmin,
      submissionId,
      typeof required === "number" ? required : 3
    );
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
