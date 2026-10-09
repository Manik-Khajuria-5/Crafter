import type { ModelCall } from "@crafter/shared";
import { Counter, Gauge, Histogram, Registry } from "prom-client";

export { Registry } from "prom-client";

type Read = () => number | Promise<number>;

export function createRegistry(service: string): Registry {
  const registry = new Registry();
  registry.setDefaultLabels({ service });
  const registers = [registry];
  new Gauge({ name: "process_resident_memory_bytes", help: "Resident memory", registers, collect: gaugeOf(() => process.memoryUsage().rss) });
  new Gauge({ name: "process_uptime_seconds", help: "Seconds since start", registers, collect: gaugeOf(() => process.uptime()) });
  return registry;
}

const gaugeOf = (read: Read) =>
  async function collect(this: Gauge) {
    this.set(await read());
  };

export function watchGauge(registry: Registry, name: string, help: string, read: Read): void {
  new Gauge({ name, help, registers: [registry], collect: gaugeOf(read) });
}

export type HttpObservation = { method: string; route: string; status: number; seconds: number };

export function createHttpMetrics(registry: Registry) {
  const registers = [registry];
  const labelNames = ["method", "route", "status"];
  const duration = new Histogram({ name: "crafter_http_request_seconds", help: "Request duration", labelNames, registers, buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10] });
  return ({ seconds, ...labels }: HttpObservation) => duration.observe(labels, seconds);
}

export function createRunMetrics(registry: Registry) {
  const registers = [registry];
  const runs = new Counter({ name: "crafter_runs_total", help: "Finished run jobs", labelNames: ["kind", "outcome"], registers });
  const runTime = new Histogram({ name: "crafter_run_seconds", help: "Run job duration", labelNames: ["kind"], registers, buckets: [10, 30, 60, 120, 300, 600, 1_200, 2_400] });
  const calls = new Counter({ name: "crafter_model_calls_total", help: "Model calls", labelNames: ["role", "model", "outcome"], registers });
  const callTime = new Histogram({ name: "crafter_model_call_seconds", help: "Model call duration", labelNames: ["role", "model"], registers, buckets: [1, 2, 5, 10, 20, 40, 80, 160] });
  const tokens = new Counter({ name: "crafter_model_tokens_total", help: "Tokens used", labelNames: ["model", "kind"], registers });
  const cost = new Counter({ name: "crafter_model_cost_usd_total", help: "Estimated model cost", labelNames: ["model"], registers });

  return {
    runFinished(kind: string, outcome: string, seconds: number): void {
      runs.inc({ kind, outcome });
      runTime.observe({ kind }, seconds);
    },

    modelCalled({ role, model, startedAt, endedAt, tokens: used, costUsd, error }: ModelCall): void {
      calls.inc({ role, model, outcome: error ? "error" : "ok" });
      callTime.observe({ role, model }, (endedAt.getTime() - startedAt.getTime()) / 1_000);
      for (const [kind, amount] of Object.entries(used ?? {})) tokens.inc({ model, kind }, amount);
      if (costUsd) cost.inc({ model }, costUsd);
    },
  };
}

export type RunMetrics = ReturnType<typeof createRunMetrics>;
