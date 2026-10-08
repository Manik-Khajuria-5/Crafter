import type { CallObserver, Logger, ModelCall } from "@crafter/shared";

export type LangfuseOptions = {
  publicKey: string;
  secretKey: string;
  baseUrl: string;
  captureContent?: boolean;
  logger: Logger;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
};

export type TraceInfo = { runId: string; projectId: string; kind: string };

export type RunTrace = { observe: CallObserver; finish: () => Promise<void> };

type IngestionEvent = { id: string; timestamp: string; type: string; body: Record<string, unknown> };

const BATCH = 50;

export class Langfuse {
  constructor(private readonly options: LangfuseOptions) {}

  trace({ runId, projectId, kind }: TraceInfo): RunTrace {
    const startedAt = new Date();
    const calls: ModelCall[] = [];
    return {
      observe: (call) => void calls.push(call),
      finish: async () => {
        if (calls.length === 0) return;
        const trace = this.event("trace-create", { id: runId, timestamp: startedAt, name: `run ${kind}`, sessionId: projectId });
        await this.send([trace, ...this.agentSpans(runId, calls), ...calls.map((call) => this.generation(runId, call))]);
      },
    };
  }

  private event(type: string, body: Record<string, unknown>): IngestionEvent {
    return { id: crypto.randomUUID(), timestamp: new Date().toISOString(), type, body };
  }

  private agentSpans(traceId: string, calls: ModelCall[]): IngestionEvent[] {
    const byAgent = new Map<string, ModelCall[]>();
    for (const call of calls) if (call.agent) byAgent.set(call.agent.id, [...(byAgent.get(call.agent.id) ?? []), call]);
    return [...byAgent].map(([id, own]) => {
      const startTime = own[0]!.startedAt;
      const endTime = new Date(Math.max(...own.map(({ endedAt }) => endedAt.getTime())));
      return this.event("span-create", { id, traceId, name: `${own[0]!.role}: ${own[0]!.agent!.title}`, startTime, endTime });
    });
  }

  private generation(traceId: string, call: ModelCall): IngestionEvent {
    const { role, provider, model, agent, startedAt: startTime, endedAt: endTime, tokens, costUsd, error } = call;
    return this.event("generation-create", {
      id: crypto.randomUUID(),
      traceId,
      name: role,
      model,
      startTime,
      endTime,
      metadata: { provider },
      ...(agent ? { parentObservationId: agent.id } : {}),
      ...(tokens ? { usageDetails: { input: tokens.input, output: tokens.output, cache_read_input_tokens: tokens.cacheRead, cache_creation_input_tokens: tokens.cacheWrite } } : {}),
      ...(costUsd === undefined ? {} : { costDetails: { total: costUsd } }),
      ...(error ? { level: "ERROR", statusMessage: error } : {}),
      ...(this.options.captureContent ? { input: call.input, output: call.output } : {}),
    });
  }

  private async send(events: IngestionEvent[]): Promise<void> {
    const { publicKey, secretKey, baseUrl, logger } = this.options;
    const send = this.options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init));
    const headers = { "content-type": "application/json", authorization: `Basic ${Buffer.from(`${publicKey}:${secretKey}`).toString("base64")}` };
    try {
      for (let start = 0; start < events.length; start += BATCH) {
        const body = JSON.stringify({ batch: events.slice(start, start + BATCH) });
        const response = await send(new URL("/api/public/ingestion", baseUrl).href, { method: "POST", headers, body, signal: AbortSignal.timeout(5_000) });
        if (!response.ok) throw new Error(`langfuse answered ${response.status}`);
      }
    } catch (error) {
      logger.warn({ err: error, events: events.length }, "could not send the trace");
    }
  }
}
