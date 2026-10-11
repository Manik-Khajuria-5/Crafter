import { E2BSandbox, GuardedSandbox, secretsIn, closeToolCalls, describeEarlierRuns, messageChars, type ChatMessage, type Sandbox } from "@crafter/agents";
import { contextMessages, listTodos, messages, projects, runs, type Database } from "@crafter/db";
import { and, asc, count, desc, eq, gt, ne } from "drizzle-orm";
import { createDecisionStore } from "./decisions";
import type { ProjectStore, SandboxProvider } from "./process-run";
import { withoutNul } from "./text";

export const HISTORY_RUNS = 20;
export const EARLIER_RUNS = 30;
export const HISTORY_CHARS = 200_000;

export function createProjectStore(db: Database): ProjectStore {
  async function savedContext(runId: string): Promise<ChatMessage[]> {
    const rows = await db.select().from(contextMessages).where(eq(contextMessages.runId, runId)).orderBy(asc(contextMessages.seq));
    return rows.map((row) => ({ role: row.role, content: row.content as ChatMessage["content"] }));
  }

  async function transcript(runId: string): Promise<ChatMessage[]> {
    const rows = await db.select().from(messages).where(eq(messages.runId, runId)).orderBy(asc(messages.createdAt));
    return rows.map((row) => ({ role: row.role, content: [{ type: "text", text: row.content }] }));
  }

  return {
    ...createDecisionStore(db),
    async hasBuilt(projectId) {
      const [built] = await db
        .select({ id: runs.id })
        .from(runs)
        .where(and(eq(runs.projectId, projectId), gt(runs.rounds, 0)))
        .limit(1);
      return built !== undefined;
    },
    async sandboxState(projectId) {
      const [row] = await db.select({ sandboxId: projects.sandboxId }).from(projects).where(eq(projects.id, projectId));
      return row;
    },
    async saveSandbox(projectId, sandboxId, previewUrl) {
      await db.update(projects).set({ sandboxId, ...(previewUrl ? { previewUrl } : {}) }).where(eq(projects.id, projectId));
    },
    async history(projectId, excludeRunId) {
      const earlier = await db
        .select({ id: runs.id, prompt: runs.prompt, summary: runs.summary })
        .from(runs)
        .where(and(eq(runs.projectId, projectId), ne(runs.id, excludeRunId)))
        .orderBy(desc(runs.createdAt))
        .limit(HISTORY_RUNS + EARLIER_RUNS);
      let history: ChatMessage[] = [];
      let replayed = 0;
      for (const { id } of earlier.slice(0, HISTORY_RUNS)) {
        const saved = await savedContext(id);
        const turn = saved.length > 0 ? [...saved, ...closeToolCalls(saved)] : await transcript(id);
        if (history.length > 0 && messageChars(turn) + messageChars(history) > HISTORY_CHARS) break;
        history = [...turn, ...history];
        replayed += 1;
      }
      const forgotten = earlier.slice(replayed).reverse();
      return { messages: history, ...(forgotten.length > 0 ? { earlierWork: describeEarlierRuns(forgotten) } : {}) };
    },
    complexity: (projectId) => ({
      async read() {
        const [row] = await db.select({ isComplex: projects.isComplex }).from(projects).where(eq(projects.id, projectId));
        return row?.isComplex ?? null;
      },
      async write(isComplex) {
        await db.update(projects).set({ isComplex }).where(eq(projects.id, projectId));
      },
    }),
    async progress(runId) {
      const [run] = await db.select({ status: runs.status, rounds: runs.rounds }).from(runs).where(eq(runs.id, runId));
      if (!run) throw new Error(`run ${runId} no longer exists`);
      return { ...run, messages: await savedContext(runId) };
    },
    async todos(runId) {
      const rows = await listTodos(db, runId);
      return rows.map(({ key, title, detail, role, dependsOn, files, status, summary }) => ({ key, title, detail, role, dependsOn, files, status, summary: summary ?? "" }));
    },
    async remember(runId, message) {
      const [row] = await db.select({ saved: count() }).from(contextMessages).where(eq(contextMessages.runId, runId));
      const content = withoutNul(message.content);
      await db.insert(contextMessages).values({ runId, seq: (row?.saved ?? 0) + 1, role: message.role, content });
    },
  };
}

export function e2bSandboxes(apiKey: string, template: string, env: Record<string, string | undefined> = process.env): SandboxProvider {
  const secrets = secretsIn(env);
  const guard = async (opening: Promise<Sandbox>) => new GuardedSandbox(await opening, secrets);
  return {
    create: (metadata) => guard(E2BSandbox.create({ apiKey, template, metadata })),
    connect: (id) => guard(E2BSandbox.connect(id, { apiKey })),
  };
}
