import { deletedProjects, projects, type Database, type Project } from "@crafter/db";
import { and, desc, eq } from "drizzle-orm";

export type ProjectInput = { name: string; description?: string | undefined };
export type ProjectPatch = { name?: string | undefined; description?: string | null | undefined; starred?: boolean | undefined };

const owned = (ownerId: string, id: string) => and(eq(projects.ownerId, ownerId), eq(projects.id, id));

export function createProjectRepository(db: Database) {
  return {
    list(ownerId: string): Promise<Project[]> {
      return db.select().from(projects).where(eq(projects.ownerId, ownerId)).orderBy(desc(projects.updatedAt));
    },

    async get(ownerId: string, id: string): Promise<Project | undefined> {
      const [project] = await db.select().from(projects).where(owned(ownerId, id));
      return project;
    },

    async create(ownerId: string, input: ProjectInput): Promise<Project> {
      const [project] = await db
        .insert(projects)
        .values({ ownerId, name: input.name, description: input.description ?? null })
        .returning();
      return project!;
    },

    async update(ownerId: string, id: string, patch: ProjectPatch): Promise<Project | undefined> {
      const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
      if (Object.keys(changes).length === 0) return this.get(ownerId, id);
      const [project] = await db.update(projects).set(changes).where(owned(ownerId, id)).returning();
      return project;
    },

    async setPreviewUrl(id: string, previewUrl: string): Promise<void> {
      await db.update(projects).set({ previewUrl }).where(eq(projects.id, id));
    },

    async remove(ownerId: string, id: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [deleted] = await tx.delete(projects).where(owned(ownerId, id)).returning({ projectId: projects.id, sandboxId: projects.sandboxId });
        if (deleted) await tx.insert(deletedProjects).values(deleted);
        return deleted !== undefined;
      });
    },
  };
}

export type ProjectRepository = ReturnType<typeof createProjectRepository>;
