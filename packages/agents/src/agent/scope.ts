import { AsyncLocalStorage } from "node:async_hooks";

export type AgentScope = { id: string; title: string };

const scopes = new AsyncLocalStorage<AgentScope>();

export const inAgentScope = <T>(title: string, work: () => Promise<T>): Promise<T> => scopes.run({ id: crypto.randomUUID(), title }, work);

export const currentAgent = (): AgentScope | undefined => scopes.getStore();
