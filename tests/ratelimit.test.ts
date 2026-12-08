import { describe, expect, it } from "vitest";
import { RateLimiter } from "@/lib/ratelimit";

describe("RateLimiter", () => {
  it("allows up to the limit inside the window, then blocks", () => {
    const limiter = new RateLimiter(3, 1000);
    expect(limiter.check("ip", 0).allowed).toBe(true);
    expect(limiter.check("ip", 100).allowed).toBe(true);
    expect(limiter.check("ip", 200).remaining).toBe(0);
    const blocked = limiter.check("ip", 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(700);
  });

  it("frees capacity once old hits leave the window", () => {
    const limiter = new RateLimiter(1, 1000);
    expect(limiter.check("ip", 0).allowed).toBe(true);
    expect(limiter.check("ip", 500).allowed).toBe(false);
    expect(limiter.check("ip", 1001).allowed).toBe(true);
  });

  it("tracks clients independently", () => {
    const limiter = new RateLimiter(1, 1000);
    expect(limiter.check("a", 0).allowed).toBe(true);
    expect(limiter.check("b", 0).allowed).toBe(true);
  });
});
