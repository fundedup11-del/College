import { describe, it, expect } from "vitest";
import { aggregateRating } from "./reviews";

describe("aggregateRating", () => {
  it("returns zeros for no ratings", () => {
    expect(aggregateRating([])).toEqual({ average: 0, count: 0 });
  });

  it("averages and counts a single rating", () => {
    expect(aggregateRating([5])).toEqual({ average: 5, count: 1 });
  });

  it("rounds the average to one decimal", () => {
    expect(aggregateRating([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(aggregateRating([1, 2])).toEqual({ average: 1.5, count: 2 });
    expect(aggregateRating([5, 4, 3, 2])).toEqual({ average: 3.5, count: 4 });
  });
});
