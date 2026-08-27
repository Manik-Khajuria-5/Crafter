import type { AgentLoopResult, EventSink } from "../agent/loop";
import type { Sandbox } from "../sandbox/types";
import { ProjectRepo } from "./repo";

export type RoundRecord = {
  round: number;
  summary: string;
  filesChanged: number;
  commitSha?: string;
  error?: unknown;
};

export type RoundListener = (record: RoundRecord) => void | Promise<void>;

export type RoundRecorderOptions = {
  sandbox: Sandbox;
  onEvent: EventSink;
  onRound?: RoundListener;
  firstRound?: number;
};

export const ROUND_SUMMARY_CHARS = 200;

const summarize = (text: string) => text.trim().replace(/\s+/g, " ").slice(0, ROUND_SUMMARY_CHARS);

export class RoundRecorder {
  private readonly repo: ProjectRepo;
  private round: number;
  private prepared: Promise<void> | undefined;

  constructor(private readonly options: RoundRecorderOptions) {
    this.repo = new ProjectRepo(options.sandbox);
    this.round = options.firstRound ?? 0;
  }

  prepare(): Promise<void> {
    this.prepared ??= this.repo.ensure();
    return this.prepared.catch(() => undefined);
  }

  async record(result: Pick<AgentLoopResult, "text">): Promise<RoundRecord> {
    const round = this.round;
    this.round += 1;
    const record = await this.commit(round, summarize(result.text));
    await this.options.onRound?.(record);
    await this.options.onEvent({ type: "round_completed", round, ...(record.commitSha ? { commitSha: record.commitSha } : {}) });
    return record;
  }

  private async commit(round: number, summary: string): Promise<RoundRecord> {
    try {
      await (this.prepared ??= this.repo.ensure());
      const commit = await this.repo.commit(summary ? `round ${round + 1}: ${summary.slice(0, 72)}` : `round ${round + 1}`);
      return { round, summary, filesChanged: commit.filesChanged, ...(commit.changed ? { commitSha: commit.sha } : {}) };
    } catch (error) {
      return { round, summary, filesChanged: 0, error };
    }
  }
}
