import { describe, it, expect } from "vitest";
import { selectReviewQueue, type QueueCandidate } from "./peerReview";

const c = (submissionId: string, authorId: string, reviewsReceived: number): QueueCandidate => ({
  submissionId,
  authorId,
  reviewsReceived,
});

describe("selectReviewQueue", () => {
  const candidates = [
    c("s1", "alice", 2),
    c("s2", "bob", 0),
    c("s3", "carol", 1),
    c("s4", "me", 0), // reviewer's own submission
  ];

  it("excludes the reviewer's own submission", () => {
    const q = selectReviewQueue(candidates, "me", new Set(), 10);
    expect(q.map((x) => x.submissionId)).not.toContain("s4");
  });

  it("excludes already-reviewed submissions", () => {
    const q = selectReviewQueue(candidates, "me", new Set(["s2"]), 10);
    expect(q.map((x) => x.submissionId)).not.toContain("s2");
  });

  it("prioritises submissions with the fewest reviews", () => {
    const q = selectReviewQueue(candidates, "me", new Set(), 10);
    expect(q.map((x) => x.submissionId)).toEqual(["s2", "s3", "s1"]);
  });

  it("limits to N", () => {
    const q = selectReviewQueue(candidates, "me", new Set(), 2);
    expect(q).toHaveLength(2);
    expect(q.map((x) => x.submissionId)).toEqual(["s2", "s3"]);
  });

  it("returns empty when limit is zero", () => {
    expect(selectReviewQueue(candidates, "me", new Set(), 0)).toHaveLength(0);
  });
});
