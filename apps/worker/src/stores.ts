import { E2BSandbox, type Sandbox } from "@crafter/agents";
import { projects, type Database } from "@crafter/db";
import { eq } from "drizzle-orm";
import type { ProjectStore, SandboxProvider } from "./process-run";

export function createProjectStore(db: Database): ProjectStore {
  return {
    async sandboxState(projectId) {
      const [row] = await db.select({ sandboxId: projects.sandboxId }).from(projects).where(eq(projects.id, projectId));
      return row;
    },
    async saveSandbox(projectId, sandboxId, previewUrl) {
      await db.update(projects).set({ sandboxId, ...(previewUrl ? { previewUrl } : {}) }).where(eq(projects.id, projectId));
    },
  };
}

export function e2bSandboxes(apiKey: string, template: string): SandboxProvider {
  return {
    create: (metadata): Promise<Sandbox> => E2BSandbox.create({ apiKey, template, metadata }),
    connect: (id): Promise<Sandbox> => E2BSandbox.connect(id, { apiKey }),
  };
}
