import { describe, it, expect, beforeEach } from "vitest";
import { rateLimit, clientKeyFromRequest, __resetRateLimiter } from "./rateLimit";

describe("rateLimit", () => {
  beforeEach(() => __resetRateLimiter());

  it("allows up to the limit then blocks", () => {
    const key = "test";
    expect(rateLimit(key, 3, 1000).allowed).toBe(true);
    expect(rateLimit(key, 3, 1000).allowed).toBe(true);
    expect(rateLimit(key, 3, 1000).allowed).toBe(true);
    const blocked = rateLimit(key, 3, 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("reports remaining count", () => {
    expect(rateLimit("k", 2, 1000).remaining).toBe(1);
    expect(rateLimit("k", 2, 1000).remaining).toBe(0);
  });

  it("isolates separate keys", () => {
    expect(rateLimit("a", 1, 1000).allowed).toBe(true);
    expect(rateLimit("b", 1, 1000).allowed).toBe(true);
    expect(rateLimit("a", 1, 1000).allowed).toBe(false);
  });

  it("resets after the window elapses", async () => {
    expect(rateLimit("w", 1, 20).allowed).toBe(true);
    expect(rateLimit("w", 1, 20).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(rateLimit("w", 1, 20).allowed).toBe(true);
  });
});

describe("clientKeyFromRequest", () => {
  it("prefers the bearer token suffix", () => {
    const req = new Request("https://x.test", {
      headers: { Authorization: "Bearer abcdefghijklmnopqrstuvwxyz0123456789" },
    });
    const key = clientKeyFromRequest(req, "scope");
    expect(key.startsWith("scope:tok:")).toBe(true);
  });

  it("falls back to forwarded IP", () => {
    const req = new Request("https://x.test", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(clientKeyFromRequest(req, "scope")).toBe("scope:ip:1.2.3.4");
  });

  it("falls back to unknown when no identity", () => {
    const req = new Request("https://x.test");
    expect(clientKeyFromRequest(req, "scope")).toBe("scope:ip:unknown");
  });
});
