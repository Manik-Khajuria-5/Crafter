import { DevServer, ProjectRepo, syncDependencies, type EventSink, type RoundRecord, type Sandbox } from "@crafter/agents";
import type { RunJob } from "@crafter/shared";

export type RewindDeps = { onEvent: EventSink; onRound?: (record: RoundRecord, sandboxId: string) => Promise<void> };

export async function rewindProject(job: RunJob, sandbox: Sandbox, deps: RewindDeps): Promise<string> {
  if (!job.rewindTo) throw new Error("rewind job has no target version");
  const { commitSha, version } = job.rewindTo;
  await deps.onEvent({ type: "run_started", prompt: job.prompt });
  const repo = new ProjectRepo(sandbox);
  await repo.ensure();
  const before = await repo.head();
  const summary = `Went back to version ${version}.`;
  const commit = await repo.rewind(commitSha, `rewind to version ${version}`);
  await syncDependencies(sandbox, before, commit.sha);
  const record: RoundRecord = { round: 0, summary, filesChanged: commit.filesChanged, ...(commit.changed ? { commitSha: commit.sha } : {}) };
  await deps.onRound?.(record, sandbox.id);
  await deps.onEvent({ type: "round_completed", round: 0, ...(record.commitSha ? { commitSha: record.commitSha } : {}) });
  const previewUrl = await new DevServer(sandbox).ensureRunning();
  await deps.onEvent({ type: "preview_ready", url: previewUrl });
  await deps.onEvent({ type: "assistant_text", text: summary });
  await deps.onEvent({ type: "run_completed", summary, previewUrl });
  return previewUrl;
}
