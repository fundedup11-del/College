import { describe, it, expect } from "vitest";
import { meetsCompletionThreshold, COMPLETION_THRESHOLD } from "./lessonProgress";

describe("meetsCompletionThreshold", () => {
  it("is true at or above 90% watched", () => {
    expect(meetsCompletionThreshold(90, 100)).toBe(true);
    expect(meetsCompletionThreshold(95, 100)).toBe(true);
    expect(meetsCompletionThreshold(100, 100)).toBe(true);
  });

  it("is false below 90% watched", () => {
    expect(meetsCompletionThreshold(89, 100)).toBe(false);
    expect(meetsCompletionThreshold(0, 100)).toBe(false);
  });

  it("returns false for unknown/zero/negative durations", () => {
    expect(meetsCompletionThreshold(50, 0)).toBe(false);
    expect(meetsCompletionThreshold(50, -10)).toBe(false);
  });

  it("uses the exported threshold constant", () => {
    expect(COMPLETION_THRESHOLD).toBe(0.9);
    const dur = 200;
    expect(meetsCompletionThreshold(dur * COMPLETION_THRESHOLD, dur)).toBe(true);
  });
});
