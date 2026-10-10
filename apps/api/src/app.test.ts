import type { AccessService, Admins, GuestLinks, KeyVault } from "@crafter/access";
import type { PublicationRepository, SnapshotRepository, UsageRepository } from "@crafter/db";
import { describe, expect, test } from "bun:test";
import { createLogger } from "@crafter/shared";
import { Elysia, t } from "elysia";
import { MemoryProjectLock, MemoryRunControl } from "@crafter/queue";
import { createApp } from "./app";
import { MemoryEventBus } from "./events/bus";
import type { EventRepository } from "./events/repository";
import type { ProjectRepository } from "./projects/repository";
import type { RunRepository } from "./runs/repository";
import type { SettingsRepository } from "./settings/repository";
import { HttpError, errorHandler } from "./http/errors";

const logger = createLogger("api-test", { level: "silent" });
const app = createApp({ webOrigin: "http://web.test", logger, resolveSession: async () => null, projects: {} as ProjectRepository, runs: {} as RunRepository, queue: { enqueue: async () => undefined }, lock: new MemoryProjectLock(), control: new MemoryRunControl(), announce: async () => ({ accepted: false, status: null }), bus: new MemoryEventBus(), events: {} as EventRepository, settings: {} as SettingsRepository, snapshots: {} as SnapshotRepository, access: {} as AccessService, guestLinks: {} as GuestLinks, admins: {} as Admins, usage: {} as UsageRepository, vault: {} as KeyVault, publications: {} as PublicationRepository, publishQueue: { enqueue: async () => undefined } });

describe("api app", () => {
  test("answers health checks", async () => {
    const response = await app.handle(new Request("http://api.test/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, version: "dev" });
  });

  test("allows the web origin with credentials", async () => {
    const response = await app.handle(
      new Request("http://api.test/health", { method: "OPTIONS", headers: { origin: "http://web.test", "access-control-request-method": "POST" } }),
    );
    expect(response.headers.get("access-control-allow-origin")).toBe("http://web.test");
    expect(response.headers.get("access-control-allow-credentials")).toBe("true");
  });

  test("returns a json 404 for unknown routes", async () => {
    const response = await app.handle(new Request("http://api.test/nope"));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "not_found", message: "route not found" } });
  });
});

describe("errorHandler", () => {
  const routes = new Elysia()
    .use(errorHandler(logger))
    .get("/teapot", () => {
      throw new HttpError(418, "teapot", "short and stout");
    })
    .get("/crash", () => {
      throw new Error("secret detail");
    })
    .post("/items", ({ body }) => body, { body: t.Object({ name: t.String() }) });

  test("maps HttpError to its status and code", async () => {
    const response = await routes.handle(new Request("http://api.test/teapot"));
    expect(response.status).toBe(418);
    expect(await response.json()).toEqual({ error: { code: "teapot", message: "short and stout" } });
  });

  test("hides unexpected errors behind a 500", async () => {
    const response = await routes.handle(new Request("http://api.test/crash"));
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("secret");
  });

  test("reports invalid input as a 400", async () => {
    const response = await routes.handle(
      new Request("http://api.test/items", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: 1 }) }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_input" } });
  });
});
