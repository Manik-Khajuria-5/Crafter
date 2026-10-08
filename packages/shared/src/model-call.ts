export type ModelCall = {
  role: string;
  provider: string;
  model: string;
  startedAt: Date;
  endedAt: Date;
  agent?: { id: string; title: string };
  tokens?: { input: number; output: number; cacheRead: number; cacheWrite: number };
  costUsd?: number;
  error?: string;
  input?: unknown;
  output?: unknown;
};

export type CallObserver = (call: ModelCall) => void;
