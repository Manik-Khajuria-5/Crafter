import { expect, test } from "bun:test";
import { Writable } from "node:stream";
import { withLogContext } from "./log-context";
import { createLogger } from "./logger";

function capture() {
  const lines: Record<string, unknown>[] = [];
  const sink = new Writable({
    write(chunk, _encoding, done) {
      lines.push(JSON.parse(String(chunk)));
      done();
    },
  });
  return { lines, logger: createLogger("log-test", { level: "info" }, sink) };
}

test("every line written during a run carries its id, even in parallel", async () => {
  const { lines, logger } = capture();
  const run = (runId: string, wait: number) =>
    withLogContext({ runId }, async () => {
      await Bun.sleep(wait);
      logger.child({ part: "agent" }).info("working");
      withLogContext({ task: "store" }, () => logger.info("nested"));
    });
  await Promise.all([run("r1", 4), run("r2", 1)]);
  logger.info("outside");
  expect(lines.map(({ runId, task, msg }) => [runId, task, msg])).toEqual([
    ["r2", undefined, "working"],
    ["r2", "store", "nested"],
    ["r1", undefined, "working"],
    ["r1", "store", "nested"],
    [undefined, undefined, "outside"],
  ]);
});

test("keys and tokens never reach the log", () => {
  const { lines, logger } = capture();
  logger.info({ user: { apiKey: "sk-1", token: "t" }, env: { VERCEL_TOKEN: "v" }, apiKey: "sk-2" }, "saved");
  expect(JSON.stringify(lines)).not.toMatch(/sk-1|sk-2|"t"|"v"/);
});
