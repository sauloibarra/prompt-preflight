import { describe, expect, it, vi } from "vitest";
import type { LimitConfig } from "@/lib/env";
import { verdictFor, type Counters } from "@/lib/limits";

const config: LimitConfig = {
  checksPerHour: 10,
  dailyCap: 6_203,
  storeUrl: "https://store.test",
  storeToken: "not-a-real-token",
};

function counters(overrides: Partial<Counters> = {}): Counters {
  return {
    allowIp: async () => true,
    allowToday: async () => true,
    ...overrides,
  };
}

const unreachable = async () => {
  throw new Error("store unreachable");
};

describe("verdictFor", () => {
  it("lets a request through when both counters agree", async () => {
    await expect(verdictFor(config, counters(), "1.2.3.4")).resolves.toBe("allowed");
  });

  it("turns away an IP that has spent its hour", async () => {
    const verdict = await verdictFor(config, counters({ allowIp: async () => false }), "1.2.3.4");
    expect(verdict).toBe("hourly");
  });

  it("turns away everyone once the day's cap is spent", async () => {
    const verdict = await verdictFor(config, counters({ allowToday: async () => false }), "1.2.3.4");
    expect(verdict).toBe("daily");
  });

  it("checks the IP first, so a flood never spends the day's budget", async () => {
    const allowToday = vi.fn(async () => true);
    const verdict = await verdictFor(config, { allowIp: async () => false, allowToday }, "1.2.3.4");
    expect(verdict).toBe("hourly");
    expect(allowToday).not.toHaveBeenCalled();
  });

  it("blocks everything at a cap of 0 without touching a counter", async () => {
    const allowIp = vi.fn(async () => true);
    const allowToday = vi.fn(async () => true);
    const verdict = await verdictFor({ ...config, dailyCap: 0 }, { allowIp, allowToday }, "1.2.3.4");
    expect(verdict).toBe("daily");
    expect(allowIp).not.toHaveBeenCalled();
    expect(allowToday).not.toHaveBeenCalled();
  });

  it("stops spending when the per-IP counter cannot be reached", async () => {
    const verdict = await verdictFor(config, counters({ allowIp: unreachable }), "1.2.3.4");
    expect(verdict).toBe("unavailable");
  });

  it("stops spending when the daily counter cannot be reached", async () => {
    const verdict = await verdictFor(config, counters({ allowToday: unreachable }), "1.2.3.4");
    expect(verdict).toBe("unavailable");
  });
});
