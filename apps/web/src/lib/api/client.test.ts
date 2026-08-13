import { describe, expect, test } from "bun:test";
import { ApiError, createApiClient } from "./client";

type Call = { url: string; init: RequestInit };

function fakeFetch(respond: (call: Call) => Response) {
  const calls: Call[] = [];
  const fetch = (async (input: string, init: RequestInit) => {
    const call = { url: input, init };
    calls.push(call);
    return respond(call);
  }) as unknown as typeof globalThis.fetch;
  return { calls, fetch };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("api client", () => {
  test("sends credentials and json bodies to the base url", async () => {
    const { calls, fetch } = fakeFetch(() => json({ project: { id: "p1", name: "Todo" } }, 201));
    const client = createApiClient({ baseUrl: "http://api.test/", fetch });
    const project = await client.projects.create({ name: "Todo" });
    expect(project).toMatchObject({ id: "p1", name: "Todo" });
    expect(calls[0]!.url).toBe("http://api.test/projects");
    expect(calls[0]!.init).toMatchObject({ method: "POST", credentials: "include", body: JSON.stringify({ name: "Todo" }) });
  });

  test("unwraps list responses and handles empty bodies", async () => {
    const { calls, fetch } = fakeFetch((call) =>
      call.init.method === "DELETE" ? new Response(null, { status: 204 }) : json({ runs: [{ id: "r1" }] }),
    );
    const client = createApiClient({ baseUrl: "http://api.test", fetch });
    expect(await client.runs.list("p 1")).toEqual([{ id: "r1" }] as never);
    expect(calls[0]!.url).toBe("http://api.test/projects/p%201/runs");
    expect(await client.projects.remove("p1")).toBeUndefined();
  });

  test("turns error bodies into ApiError", async () => {
    const { fetch } = fakeFetch(() => json({ error: { code: "conflict", message: "a run is already in progress" } }, 409));
    const client = createApiClient({ baseUrl: "http://api.test", fetch });
    const error = await client.runs.create("p1", "add dark mode").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "conflict", message: "a run is already in progress" });
  });

  test("builds event stream urls with a resume point", () => {
    const client = createApiClient({ baseUrl: "http://api.test", fetch: globalThis.fetch });
    expect(client.runs.eventsUrl("r1")).toBe("http://api.test/runs/r1/events");
    expect(client.runs.eventsUrl("r1", 42)).toBe("http://api.test/runs/r1/events?after=42");
  });
});
