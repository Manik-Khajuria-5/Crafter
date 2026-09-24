import type { Design } from "@crafter/agents";
import { designVariants, events, type Database } from "@crafter/db";
import { agentEventSchema, type AgentEvent, type AgentEventType, type Answer } from "@crafter/shared";
import { and, asc, eq, inArray } from "drizzle-orm";
import { withoutNul } from "./text";

export type Pause = "clarification_needed" | "ui_preference_needed" | "select_design";

export type Decisions = { lastPause?: Pause; answers: Answer[]; preferences: Answer[]; designId?: string };

export type SavedDesign = { id: string; title: string };

export interface DecisionStore {
  decisions(runId: string): Promise<Decisions>;
  saveDesigns(runId: string, designs: Design[]): Promise<SavedDesign[]>;
  design(runId: string, id: string): Promise<Design | undefined>;
}

const DECISION_EVENTS: AgentEventType[] = ["clarification_needed", "ui_preference_needed", "select_design", "run_resumed"];

export function decisionsFrom(log: AgentEvent[]): Decisions {
  const decisions: Decisions = { answers: [], preferences: [] };
  for (const event of log) {
    if (event.type === "clarification_needed" || event.type === "ui_preference_needed" || event.type === "select_design") decisions.lastPause = event.type;
    if (event.type !== "run_resumed") continue;
    if (decisions.lastPause === "clarification_needed" && event.answers) decisions.answers = event.answers;
    if (decisions.lastPause === "ui_preference_needed" && event.answers) decisions.preferences = event.answers;
    if (decisions.lastPause === "select_design" && event.designId) decisions.designId = event.designId;
  }
  return decisions;
}

export function createDecisionStore(db: Database): DecisionStore {
  return {
    async decisions(runId) {
      const rows = await db
        .select({ payload: events.payload })
        .from(events)
        .where(and(eq(events.runId, runId), inArray(events.type, DECISION_EVENTS)))
        .orderBy(asc(events.seq));
      return decisionsFrom(rows.map((row) => agentEventSchema.parse(row.payload)));
    },
    saveDesigns: (runId, designs) =>
      db.transaction(async (tx) => {
        await tx.delete(designVariants).where(eq(designVariants.runId, runId));
        const rows = designs.map((design, position) => ({ ...withoutNul(design), runId, position }));
        return tx.insert(designVariants).values(rows).returning({ id: designVariants.id, title: designVariants.title });
      }),
    async design(runId, id) {
      const [row] = await db
        .select({ title: designVariants.title, html: designVariants.html })
        .from(designVariants)
        .where(and(eq(designVariants.runId, runId), eq(designVariants.id, id)));
      return row;
    },
  };
}
