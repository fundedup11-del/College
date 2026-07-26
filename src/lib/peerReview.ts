/**
 * Peer-graded assignment helpers.
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface QueueCandidate {
  submissionId: string;
  authorId: string;
  reviewsReceived: number;
}

/**
 * Pure: choose up to `limit` submissions for a reviewer, excluding their own work and
 * any they already reviewed, prioritising those with the fewest reviews so far.
 */
export function selectReviewQueue(
  candidates: QueueCandidate[],
  reviewerId: string,
  alreadyReviewed: Set<string>,
  limit: number
): QueueCandidate[] {
  return candidates
    .filter((c) => c.authorId !== reviewerId && !alreadyReviewed.has(c.submissionId))
    .sort((a, b) => a.reviewsReceived - b.reviewsReceived)
    .slice(0, Math.max(0, limit));
}

interface SubmissionLite {
  id: string;
  user_id: string;
}
interface PeerReviewLite {
  submission_id: string;
  reviewer_id: string;
}

/** Build a reviewer's queue for an assignment. */
export async function getReviewQueue(
  supabase: SupabaseClient,
  assignmentId: string,
  reviewerId: string,
  limit: number
): Promise<string[]> {
  const { data: subs } = await supabase
    .from("submissions")
    .select("id, user_id")
    .eq("assignment_id", assignmentId);
  const submissions = (subs as SubmissionLite[]) || [];
  if (submissions.length === 0) return [];

  const ids = submissions.map((s) => s.id);
  const { data: prs } = await supabase
    .from("peer_reviews")
    .select("submission_id, reviewer_id")
    .in("submission_id", ids);
  const reviews = (prs as PeerReviewLite[]) || [];

  const counts: Record<string, number> = {};
  const reviewedByMe = new Set<string>();
  reviews.forEach((r) => {
    counts[r.submission_id] = (counts[r.submission_id] || 0) + 1;
    if (r.reviewer_id === reviewerId) reviewedByMe.add(r.submission_id);
  });

  const candidates: QueueCandidate[] = submissions.map((s) => ({
    submissionId: s.id,
    authorId: s.user_id,
    reviewsReceived: counts[s.id] || 0,
  }));

  return selectReviewQueue(candidates, reviewerId, reviewedByMe, limit).map(
    (c) => c.submissionId
  );
}

/** Submit a peer review. RLS + the unique constraint prevent self/duplicate reviews. */
export async function submitPeerReview(
  supabase: SupabaseClient,
  args: {
    submissionId: string;
    reviewerId: string;
    score: number;
    scores?: Record<string, number>;
    comments?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from("peer_reviews").insert({
    submission_id: args.submissionId,
    reviewer_id: args.reviewerId,
    score: args.score,
    scores_json: args.scores ?? null,
    comments: args.comments ?? null,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

/**
 * When a submission has at least `required` peer reviews, average them, write the
 * grade back to the submission, and mark it graded. Pass a privileged (service-role)
 * client when calling from a route so the submission update is allowed.
 */
export async function finalizeIfReady(
  supabase: SupabaseClient,
  submissionId: string,
  required: number
): Promise<{ finalized: boolean; average?: number }> {
  const { data: prs } = await supabase
    .from("peer_reviews")
    .select("score")
    .eq("submission_id", submissionId);
  const scores = ((prs as { score: number | null }[]) || [])
    .map((r) => r.score)
    .filter((s): s is number => typeof s === "number");

  if (scores.length < required) return { finalized: false };

  const average = Math.round(scores.reduce((a, s) => a + s, 0) / scores.length);
  await supabase
    .from("submissions")
    .update({
      graded: true,
      score: average,
      grade: average >= 50 ? "Pass" : "Fail",
      feedback: `Peer-reviewed by ${scores.length} reviewers (avg ${average}).`,
    })
    .eq("id", submissionId);

  return { finalized: true, average };
}

/** Fetch the peer reviews received for a submission (for the author). */
export async function getReceivedReviews(
  supabase: SupabaseClient,
  submissionId: string
): Promise<{ score: number | null; comments: string | null }[]> {
  const { data } = await supabase
    .from("peer_reviews")
    .select("score, comments")
    .eq("submission_id", submissionId)
    .order("created_at", { ascending: true });
  return (data as { score: number | null; comments: string | null }[]) || [];
}
