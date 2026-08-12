import { describe, expect, test } from "bun:test";
import { ActiveRuns, SHUTDOWN_REASON, drain } from "./worker";

describe("graceful shutdown", () => {
  test("lets runs finish inside the grace period without aborting them", async () => {
    const active = new ActiveRuns();
    const signal = active.start("r1");
    await drain(async () => {
      await Bun.sleep(5);
      active.finish("r1");
    }, active, 1_000);
    expect(signal.aborted).toBe(false);
    expect(active.size).toBe(0);
  });

  test("aborts runs still going after the grace period with a clear reason", async () => {
    const active = new ActiveRuns();
    const signal = active.start("r1");
    const closing = new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve()));
    await drain(() => closing, active, 5);
    expect(signal.aborted).toBe(true);
    expect(signal.reason).toBe(SHUTDOWN_REASON);
  });
});
