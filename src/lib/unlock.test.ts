import { describe, it, expect } from "vitest";
import { computeUnlockState, type ULevel } from "./unlock";

function lvl(id: string, lessons: string[], opts: Partial<ULevel> = {}): ULevel {
  return {
    id,
    modules: [
      {
        id: `${id}-m1`,
        hasQuiz: false,
        quizPassed: false,
        lessons: lessons.map((lid) => ({ id: lid, done: false })),
      },
    ],
    ...opts,
  };
}

describe("computeUnlockState", () => {
  it("unlocks the first level/module/lesson and locks the rest initially", () => {
    const levels = [lvl("L1", ["a", "b"]), lvl("L2", ["c"])];
    const s = computeUnlockState(levels, []);
    expect(s.levels["L1"].locked).toBe(false);
    expect(s.lessons["a"].locked).toBe(false);
    expect(s.lessons["b"].locked).toBe(true); // previous lesson not done
    expect(s.levels["L2"].locked).toBe(true); // previous level not complete
  });

  it("unlocks the next lesson once the previous is done", () => {
    const levels: ULevel[] = [
      {
        id: "L1",
        modules: [
          { id: "m1", hasQuiz: false, quizPassed: false, lessons: [{ id: "a", done: true }, { id: "b", done: false }] },
        ],
      },
    ];
    const s = computeUnlockState(levels, []);
    expect(s.lessons["b"].locked).toBe(false);
  });

  it("unlocks the next level only when the previous level is complete", () => {
    const complete: ULevel = {
      id: "L1",
      modules: [{ id: "m1", hasQuiz: false, quizPassed: false, lessons: [{ id: "a", done: true }] }],
    };
    const next = lvl("L2", ["c"]);
    const s = computeUnlockState([complete, next], []);
    expect(s.levels["L2"].locked).toBe(false);
  });

  it("respects a quiz requirement for module completion", () => {
    const levels: ULevel[] = [
      {
        id: "L1",
        modules: [
          { id: "m1", hasQuiz: true, quizPassed: false, lessons: [{ id: "a", done: true }] },
          { id: "m2", hasQuiz: false, quizPassed: false, lessons: [{ id: "b", done: false }] },
        ],
      },
    ];
    const locked = computeUnlockState(levels, []);
    expect(locked.modules["m2"].locked).toBe(true); // m1 quiz not passed

    levels[0].modules[0].quizPassed = true;
    const unlocked = computeUnlockState(levels, []);
    expect(unlocked.modules["m2"].locked).toBe(false);
  });

  it("gates a level behind a required exam", () => {
    const complete: ULevel = {
      id: "L1",
      modules: [{ id: "m1", hasQuiz: false, quizPassed: false, lessons: [{ id: "a", done: true }] }],
    };
    const gated = lvl("L2", ["c"], { unlockExamId: "EXAM1" });
    expect(computeUnlockState([complete, gated], []).levels["L2"].locked).toBe(true);
    expect(computeUnlockState([complete, gated], ["EXAM1"]).levels["L2"].locked).toBe(false);
  });

  it("bypasses gating when a level is alwaysUnlocked", () => {
    const levels = [lvl("L1", ["a"]), lvl("L2", ["c"], { alwaysUnlocked: true })];
    expect(computeUnlockState(levels, []).levels["L2"].locked).toBe(false);
  });
});
