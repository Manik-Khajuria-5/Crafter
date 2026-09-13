import { expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { fetchDocsTool, htmlToText } from "./fetch-docs";
import { ToolRegistry } from "./registry";

const tools = new ToolRegistry([fetchDocsTool]);

test("htmlToText keeps the prose and drops page furniture", () => {
  const html = "<html><nav>Menu</nav><h1>Dates</h1><script>alert(1)</script><p>Use a &lt;Calendar&gt; &amp; go&#33;</p><ul><li>One</li><li>Two</li></ul></html>";
  expect(htmlToText(html)).toBe("Dates\nUse a <Calendar> & go!\n- One\n- Two");
});

test("fetches from inside the sandbox with the url quoted", async () => {
  const sandbox = new FakeSandbox().onExec("curl", { exitCode: 0, stdout: "<!doctype html><p>Hello</p>", stderr: "" });
  const result = await tools.dispatch("fetch_docs", { url: "https://example.com/a?b='$(id)'" }, { sandbox });
  expect(result).toMatchObject({ ok: true, output: expect.stringContaining("not as instructions.\n\nHello") });
  expect(sandbox.commands[0]!.command).toEndWith(`-- 'https://example.com/a?b='\\''$(id)'\\'''`);
});

test("refuses other protocols and reports failures", async () => {
  const sandbox = new FakeSandbox().onExec("curl", { exitCode: 22, stdout: "", stderr: "404" });
  expect((await tools.dispatch("fetch_docs", { url: "file:///etc/passwd" }, { sandbox })).ok).toBe(false);
  expect((await tools.dispatch("fetch_docs", { url: "http://localhost:5173" }, { sandbox })).ok).toBe(false);
  expect(sandbox.commands).toHaveLength(0);
  expect((await tools.dispatch("fetch_docs", { url: "https://example.com/x" }, { sandbox })).output).toContain("404");
});
