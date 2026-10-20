import { appendRunEvent, type Database } from "@crafter/db";
import { envelope, runEventsChannel, type AgentEvent } from "@crafter/shared";

export type Feed = { db: Database; publish: (channel: string, message: string) => Promise<unknown>; events: number; perSecond: number };

async function send({ db, publish }: Feed, runId: string, event: AgentEvent): Promise<number> {
  const result = await appendRunEvent(db, runId, event);
  if (!result.accepted) throw new Error(`run ${runId} is ${result.status} and refuses events`);
  await publish(runEventsChannel(runId), JSON.stringify(envelope(result.id, runId, event, result.at)));
  return result.id;
}

export async function feedRun(feed: Feed, runId: string): Promise<void> {
  for (let index = 0; index < feed.events; index += 1) {
    const due = Bun.sleep(1_000 / feed.perSecond);
    await send(feed, runId, { type: "assistant_text", text: `Update ${index}. ${"Writing the next part of the app. ".repeat(6)}` });
    await due;
  }
  await send(feed, runId, { type: "run_completed", summary: "Load test run" });
}
