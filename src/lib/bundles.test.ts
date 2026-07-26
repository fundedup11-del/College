import { describe, it, expect } from "vitest";
import { mapBundle, isBundleFree } from "./bundles";

describe("mapBundle", () => {
  it("normalizes a full row", () => {
    const b = mapBundle({
      id: "b1",
      name: "AI Starter",
      price: "R1,500",
      description: "Two courses",
      course_ids: ["c1", "c2"],
      active: true,
    });
    expect(b).toEqual({
      id: "b1",
      name: "AI Starter",
      price: "R1,500",
      description: "Two courses",
      courseIds: ["c1", "c2"],
      active: true,
    });
  });

  it("defaults course_ids to an empty array when null/invalid", () => {
    expect(mapBundle({ id: "b", name: "n", price: "0" }).courseIds).toEqual([]);
    expect(mapBundle({ id: "b", name: "n", price: "0", course_ids: "nope" }).courseIds).toEqual([]);
  });

  it("filters non-string course ids", () => {
    expect(
      mapBundle({ id: "b", name: "n", price: "0", course_ids: ["c1", 2, null, "c3"] }).courseIds
    ).toEqual(["c1", "c3"]);
  });

  it("treats active as true unless explicitly false", () => {
    expect(mapBundle({ id: "b", name: "n", price: "0" }).active).toBe(true);
    expect(mapBundle({ id: "b", name: "n", price: "0", active: false }).active).toBe(false);
  });
});

describe("isBundleFree", () => {
  it("treats blank/null/zero as free", () => {
    expect(isBundleFree(null)).toBe(true);
    expect(isBundleFree(undefined)).toBe(true);
    expect(isBundleFree("")).toBe(true);
    expect(isBundleFree("Free")).toBe(true);
    expect(isBundleFree("R0")).toBe(true);
    expect(isBundleFree("$0")).toBe(true);
    expect(isBundleFree("0.00")).toBe(true);
  });

  it("treats a real price as not free", () => {
    expect(isBundleFree("R1,500")).toBe(false);
    expect(isBundleFree("$49")).toBe(false);
    expect(isBundleFree("R499/month")).toBe(false);
  });
});
