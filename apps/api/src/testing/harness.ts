import { createAccessService, createAdmins, createGuestLinks, createKeyVault } from "@crafter/access";
import { createPublicationRepository, createSnapshotRepository, createUsageRepository, users, type Database, type DbHandle } from "@crafter/db";
import { MemoryProjectLock, MemoryRunControl } from "@crafter/queue";
import { createTestDb } from "@crafter/db/testing";
import { createLogger, type LiveMessage, type PublishJob } from "@crafter/shared";
import { createApp, type AppOptions } from "../app";
import { fakeSessions, type SessionUser } from "../auth/guard";
import { createAnnouncer } from "../events/announce";
import { MemoryEventBus } from "../events/bus";
import { createEventRepository } from "../events/repository";
import { createProjectRepository } from "../projects/repository";
import { createRunRepository } from "../runs/repository";
import { createSettingsRepository } from "../settings/repository";
import { MemoryRunQueue } from "./memory-queue";

export const alice: SessionUser = { id: "user-alice", email: "alice@example.com", name: "Alice" };
export const bob: SessionUser = { id: "user-bob", email: "bob@example.com", name: "Bob" };

export type Harness = Awaited<ReturnType<typeof createHarness>>;

export type HarnessOverrides = Partial<AppOptions> | ((db: Database) => Partial<AppOptions>);

export async function createHarness(overrides: HarnessOverrides = {}) {
  const handle: DbHandle = await createTestDb();
  await handle.db.insert(users).values([alice, bob]);
  const queue = new MemoryRunQueue();
  const publishJobs: PublishJob[] = [];
  const bus = new MemoryEventBus();
  const lock = new MemoryProjectLock();
  const control = new MemoryRunControl();
  const app = createApp({
    webOrigin: "http://web.test",
    logger: createLogger("api-test", { level: "silent" }),
    resolveSession: fakeSessions({ alice, bob }),
    projects: createProjectRepository(handle.db),
    runs: createRunRepository(handle.db),
    queue,
    lock,
    control,
    bus,
    announce: createAnnouncer(handle.db, bus),
    events: createEventRepository(handle.db),
    settings: createSettingsRepository(handle.db),
    snapshots: createSnapshotRepository(handle.db),
    access: createAccessService(handle.db, { mode: "open", trialSteps: 20, memberSteps: 100 }),
    vault: createKeyVault(handle.db, Buffer.alloc(32, 7).toString("base64")),
    admins: createAdmins(handle.db),
    usage: createUsageRepository(handle.db),
    guestLinks: createGuestLinks(handle.db),
    publications: createPublicationRepository(handle.db),
    publishQueue: { enqueue: async (job) => void publishJobs.push(job) },
    ...(typeof overrides === "function" ? overrides(handle.db) : overrides),
  });

  async function call(as: "alice" | "bob" | null, method: string, path: string, body?: unknown) {
    const headers: Record<string, string> = as ? { authorization: `Bearer ${as}` } : {};
    if (body !== undefined) headers["content-type"] = "application/json";
    const response = await app.handle(
      new Request(`http://api.test${path}`, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }),
    );
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  }

  return { app, db: handle.db, queue, publishJobs, lock, control, bus, call, close: () => handle.close() };
}

export async function readMessages(response: Response, count: number): Promise<{ id?: number; message: LiveMessage }[]> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  const frames = () => text.split("\n\n").filter((frame) => frame.includes("data: "));
  while (frames().length < count) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
  }
  await reader.cancel();
  return frames().map((frame) => {
    const id = /^id: (\d+)$/m.exec(frame)?.[1];
    return { ...(id ? { id: Number(id) } : {}), message: JSON.parse(/^data: (.*)$/m.exec(frame)![1]!) };
  });
}
