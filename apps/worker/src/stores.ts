import { E2BSandbox, type Sandbox } from "@crafter/agents";
import type { ChatMessage } from "@crafter/agents";
import { messages, projects, type Database } from "@crafter/db";
import { and, desc, eq, isNull, ne, or } from "drizzle-orm";
import type { ProjectStore, SandboxProvider } from "./process-run";

export const HISTORY_LIMIT = 20;

export function createProjectStore(db: Database): ProjectStore {
  return {
    async sandboxState(projectId) {
      const [row] = await db.select({ sandboxId: projects.sandboxId }).from(projects).where(eq(projects.id, projectId));
      return row;
    },
    async saveSandbox(projectId, sandboxId, previewUrl) {
      await db.update(projects).set({ sandboxId, ...(previewUrl ? { previewUrl } : {}) }).where(eq(projects.id, projectId));
    },
    async history(projectId, excludeRunId) {
      const rows = await db
        .select({ role: messages.role, content: messages.content })
        .from(messages)
        .where(and(eq(messages.projectId, projectId), or(isNull(messages.runId), ne(messages.runId, excludeRunId))))
        .orderBy(desc(messages.createdAt))
        .limit(HISTORY_LIMIT);
      return rows.reverse().map((row): ChatMessage => ({ role: row.role, content: [{ type: "text", text: row.content }] }));
    },
  };
}

export function e2bSandboxes(apiKey: string, template: string): SandboxProvider {
  return {
    create: (metadata): Promise<Sandbox> => E2BSandbox.create({ apiKey, template, metadata }),
    connect: (id): Promise<Sandbox> => E2BSandbox.connect(id, { apiKey }),
  };
}
