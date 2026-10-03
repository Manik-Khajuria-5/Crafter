import type { Page, Route } from "@playwright/test";
import { DESIGNS, designPause, teamBuild } from "./complex-run";

const API = "http://api.fake";
const now = () => new Date().toISOString();
const user = { id: "u1", email: "ada@example.com", name: "Ada", emailVerified: true, createdAt: now(), updatedAt: now() };

type FakeProject = { id: string; name: string; description: string | null; starred: boolean; previewUrl: string | null; sandboxId: string | null };

export type FakeBackend = { projects: FakeProject[]; prompts: string[]; asks: boolean; complex: boolean; answers?: unknown; designId?: string };

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "http://localhost:5174", "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });

const QUESTIONS = [{ id: "q1", question: "Who is it for?", options: ["Teams", "Families"] }];

function sse(runId: string, state: FakeBackend, after: number): string {
  const prompt = state.prompts.at(-1) ?? "";
  if (state.complex) {
    const picked = state.designId ? [{ type: "run_resumed", designId: state.designId }, ...teamBuild] : [];
    return frames(runId, [{ type: "run_started", prompt }, designPause, ...picked], after);
  }
  const pause = { type: "clarification_needed", questions: QUESTIONS };
  const build = [
    { type: "assistant_text", text: "I'll build a **counter** app." },
    { type: "tool_call", callId: "c1", name: "write_file", input: { path: "src/App.tsx" } },
    { type: "tool_result", callId: "c1", name: "write_file", ok: true, output: "wrote src/App.tsx" },
    { type: "preview_ready", url: "https://5173-fake.e2b.app" },
    { type: "run_completed", summary: "Built a counter", previewUrl: "https://5173-fake.e2b.app" },
  ];
  const opening = [{ type: "run_started", prompt }, ...(state.asks ? [pause] : [])];
  const resumed = state.answers ? [{ type: "run_resumed", answers: [{ questionId: "q1", question: "Who is it for?", answer: "Teams" }] }] : [];
  const events = state.asks && !state.answers ? opening : [...opening, ...resumed, ...build];
  return frames(runId, events, after);
}

function frames(runId: string, events: object[], after: number): string {
  return events.map((event, index) => `id: ${index + 1}\ndata: ${JSON.stringify({ id: index + 1, runId, ts: now(), event })}\n\n`).slice(after).join("");
}

export async function fakeBackend(page: Page, signedIn = true): Promise<FakeBackend> {
  const state: FakeBackend = { projects: [], prompts: [], asks: false, complex: false };
  const project = (fields: Partial<FakeProject> & { name: string }) => ({ ownerId: user.id, createdAt: now(), updatedAt: now(), ...fields });
  const run = (projectId: string, prompt: string) => ({ id: `run-${state.prompts.length}`, projectId, prompt, status: "IN_PROGRESS", summary: null, error: null, rounds: 0, finishedAt: null, createdAt: now(), updatedAt: now() });

  await page.route("https://5173-fake.e2b.app/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Counter: 0</h1>" }));
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const method = request.method();
    if (method === "OPTIONS") return json(route, {});
    if (pathname === "/api/auth/get-session") return json(route, signedIn ? { user, session: { id: "s1", userId: user.id, expiresAt: now() } } : null);
    if (pathname === "/projects" && method === "GET") return json(route, { projects: state.projects.map(project) });
    if (pathname === "/projects" && method === "POST") {
      const created = { id: `p${state.projects.length + 1}`, starred: false, previewUrl: null, sandboxId: null, description: null, ...request.postDataJSON() };
      state.projects.push(created);
      return json(route, { project: project(created) }, 201);
    }
    const match = /^\/projects\/([^/]+)(\/runs|\/publication)?$/.exec(pathname);
    const found = state.projects.find((item) => item.id === match?.[1]);
    if (match && !found) return json(route, { error: { code: "not_found", message: "project not found" } }, 404);
    if (found && pathname.endsWith("/publication")) return json(route, { publication: null, suggestedSlug: "fake-app" });
    if (found && !match![2]) return json(route, { project: project(found) });
    if (found && method === "POST") {
      state.prompts.push(request.postDataJSON().prompt);
      return json(route, { run: run(found.id, state.prompts.at(-1)!) }, 201);
    }
    if (found) return json(route, { runs: state.prompts.map((prompt) => run(found.id, prompt)).reverse() });
    if (/^\/runs\/[^/]+\/continue$/.test(pathname)) {
      const reply = request.postDataJSON();
      state.answers = reply.answers;
      state.designId = reply.designId;
      return json(route, { resumed: true }, 202);
    }
    const design = DESIGNS.find(({ id }) => pathname.endsWith(`/designs/${id}`));
    if (design) return json(route, { design });
    const events = /^\/runs\/([^/]+)\/events$/.exec(pathname);
    if (events) {
      return route.fulfill({ status: 200, contentType: "text/event-stream", headers: { "access-control-allow-origin": "http://localhost:5174", "access-control-allow-credentials": "true" }, body: sse(events[1]!, state, Number(searchParams.get("after") ?? 0)) });
    }
    return json(route, { error: { code: "not_found", message: "route not found" } }, 404);
  });
  return state;
}
