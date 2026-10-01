import { describe, expect, test } from "bun:test";
import { sha1Of } from "./site";
import { VercelError, VercelHost } from "./vercel";

type Call = { method: string; path: string; body: unknown; headers: Record<string, string> };

const bytes = new TextEncoder().encode("hello");
const files = [{ path: "index.html", bytes, sha1: sha1Of(bytes) }];

function host(respond: (call: Call) => [number, unknown]) {
  const calls: Call[] = [];
  const vercel = new VercelHost({
    token: "secret",
    domain: "sites.test",
    teamId: "team_1",
    sleep: async () => undefined,
    fetch: async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      expect(searchParams.get("teamId")).toBe("team_1");
      const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
      const call = { method: init.method!, path: pathname, body, headers: init.headers as Record<string, string> };
      calls.push(call);
      const [status, payload] = respond(call);
      return new Response(JSON.stringify(payload), { status });
    },
  });
  return { calls, vercel };
}

const steps = (calls: Call[]) => calls.map(({ method, path }) => `${method} ${path}`);

describe("VercelHost", () => {
  test("uploads, deploys, waits and points the subdomain at the site", async () => {
    const { calls, vercel } = host(({ method, path }) => {
      if (path === "/v13/deployments") return [200, { id: "dpl_1", readyState: "QUEUED" }];
      return method === "GET" ? [200, { id: "dpl_1", readyState: "READY" }] : [200, {}];
    });
    expect(await vercel.publish("my-app", files)).toEqual({ url: "https://my-app.sites.test", deploymentId: "dpl_1" });
    expect(steps(calls)).toEqual(["POST /v2/files", "POST /v2/files", "POST /v13/deployments", "GET /v13/deployments/dpl_1", "POST /v2/deployments/dpl_1/aliases"]);
    expect(calls[0]!.headers).toMatchObject({ authorization: "Bearer secret", "x-vercel-digest": files[0]!.sha1 });
    expect(calls[2]!.body).toMatchObject({ files: [{ file: "index.html", size: 5 }, { file: "vercel.json" }] });
    expect(calls[4]!.body).toEqual({ alias: "my-app.sites.test" });
  });

  test("removes a deployment that fails and explains why", async () => {
    const { calls, vercel } = host(({ path }) => (path === "/v13/deployments" ? [200, { id: "dpl_2", readyState: "ERROR", errorMessage: "bad files" }] : [200, {}]));
    await expect(vercel.publish("my-app", files)).rejects.toThrow("bad files");
    expect(steps(calls).at(-1)).toBe("DELETE /v13/deployments/dpl_2");
  });

  test("treats a missing alias as already offline but reports other errors", async () => {
    const gone = host(() => [404, { error: { code: "not_found", message: "no alias" } }]);
    await gone.vercel.takeDown("my-app");
    expect(steps(gone.calls)).toEqual(["DELETE /v2/aliases/my-app.sites.test"]);
    const denied = host(() => [403, { error: { code: "forbidden", message: "bad token" } }]);
    const error = await denied.vercel.takeDown("my-app").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(VercelError);
    expect(error).toMatchObject({ status: 403, code: "forbidden" });
  });
});
