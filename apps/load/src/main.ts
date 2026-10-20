import { createDb, runs, users } from "@crafter/db";
import { createRedis } from "@crafter/queue";
import { loadEnv } from "@crafter/shared";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { feedRun } from "./feed";

const env = loadEnv({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  API_URL: z.url(),
  WEB_ORIGIN: z.url().default("http://localhost:5173"),
  K6: z.string().default("k6"),
  VIEWERS: z.coerce.number().int().positive().default(500),
  RUNS: z.coerce.number().int().positive().default(5),
  EVENTS: z.coerce.number().int().positive().default(200),
  PER_SECOND: z.coerce.number().positive().default(10),
  JOIN_SECONDS: z.coerce.number().nonnegative().default(5),
});

if (!["localhost", "127.0.0.1"].includes(new URL(env.DATABASE_URL).hostname)) throw new Error("the load test writes fake runs, so it only runs against a local database");

async function call<T>(path: string, body: unknown, cookie = ""): Promise<{ data: T; cookie: string }> {
  const response = await fetch(`${env.API_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: env.WEB_ORIGIN, cookie },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`POST ${path} answered ${response.status}: ${await response.text()}`);
  return { data: (await response.json()) as T, cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") };
}

const database = createDb(env.DATABASE_URL);
const redis = createRedis(env.REDIS_URL);
const email = `load-${crypto.randomUUID()}@example.com`;
const { cookie } = await call("/api/auth/sign-up/email", { email, password: crypto.randomUUID(), name: "Load test" });

const runIds: string[] = [];
for (let index = 0; index < env.RUNS; index += 1) {
  const { data } = await call<{ project: { id: string } }>("/projects", { name: `Load ${index}` }, cookie);
  const [run] = await database.db.insert(runs).values({ projectId: data.project.id, prompt: "load test", status: "IN_PROGRESS" }).returning({ id: runs.id });
  runIds.push(run!.id);
}

const script = new URL("./sse.k6.js", import.meta.url).pathname;
const variables = { API_URL: env.API_URL, COOKIE: cookie, RUNS: runIds.join(","), VIEWERS: String(env.VIEWERS) };
const k6 = Bun.spawn([...env.K6.split(" "), "run", ...Object.entries(variables).flatMap(([name, value]) => ["-e", `${name}=${value}`]), "-"], {
  stdin: Bun.file(script),
  stdout: "inherit",
  stderr: "inherit",
});

await Bun.sleep(env.JOIN_SECONDS * 1_000);
const feed = { db: database.db, publish: (channel: string, message: string) => redis.publish(channel, message), events: env.EVENTS, perSecond: env.PER_SECOND };
await Promise.all(runIds.map((runId) => feedRun(feed, runId)));
const code = await k6.exited;
await database.db.delete(users).where(eq(users.email, email));
redis.disconnect();
await database.close();
process.exit(code);
