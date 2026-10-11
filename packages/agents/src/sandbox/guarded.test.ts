import { expect, test } from "bun:test";
import { codingTools } from "../tools/registry";
import { FakeSandbox } from "./fake";
import { GuardedSandbox, SANDBOX_LIMITS, secretsIn } from "./guarded";

const secret = "sk-ant-platform-key";

test("finds secrets by the name of their variable", () => {
  expect(secretsIn({ ANTHROPIC_API_KEY: secret, E2B_TEMPLATE: "crafter-react-dev", VERCEL_TOKEN: "", S3_SECRET_ACCESS_KEY: "short" })).toEqual([secret]);
});

test("keeps secrets out of files, commands and variables", async () => {
  const inner = new FakeSandbox().onExec("echo", { exitCode: 0, stdout: "", stderr: "" });
  const sandbox = new GuardedSandbox(inner, [secret]);
  await expect(sandbox.writeFile(".env", `KEY=${secret}`)).rejects.toThrow("server secret");
  await expect(sandbox.exec(`echo ${secret}`)).rejects.toThrow("server secret");
  await expect(sandbox.exec("echo hi", { env: { KEY: secret } })).rejects.toThrow("server secret");
  expect(inner.files.size + inner.commands.length).toBe(0);
  const result = await codingTools().dispatch("write_file", { path: ".env", content: secret }, { sandbox });
  expect(result.ok).toBe(false);
  expect(result.output).not.toContain(secret);
});

test("caps file size, command time, output and lifetime", async () => {
  const inner = new FakeSandbox().onExec("yes", { exitCode: 0, stdout: "y".repeat(50), stderr: "" });
  const sandbox = new GuardedSandbox(inner, [], { ...SANDBOX_LIMITS, fileBytes: 4, outputChars: 10 });
  await expect(sandbox.writeFile("a.txt", "éé!")).rejects.toThrow("the limit is 4");
  expect((await sandbox.exec("yes", { timeoutMs: 99 * 60_000 })).stdout).toBe("yyyyyyyyyy\n[output cut]");
  expect(inner.commands[0]?.options.timeoutMs).toBe(SANDBOX_LIMITS.execMs);
  await sandbox.keepAlive(24 * 60 * 60_000);
  expect(inner.timeoutMs).toBe(SANDBOX_LIMITS.aliveMs);
});
