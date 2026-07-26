import { describe, it, expect } from "vitest";
import { generateVerificationHash } from "./certificates";

describe("generateVerificationHash", () => {
  it("returns a non-empty string", () => {
    const hash = generateVerificationHash();
    expect(typeof hash).toBe("string");
    expect(hash.length).toBeGreaterThan(0);
  });

  it("produces unique values across many calls", () => {
    const hashes = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      hashes.add(generateVerificationHash());
    }
    expect(hashes.size).toBe(1000);
  });

  it("only contains base36 characters", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateVerificationHash()).toMatch(/^[0-9a-z]+$/);
    }
  });
});
