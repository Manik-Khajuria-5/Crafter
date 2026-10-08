import { AsyncLocalStorage } from "node:async_hooks";

export type LogContext = Record<string, string>;

const contexts = new AsyncLocalStorage<LogContext>();

export const logContext = (): LogContext => contexts.getStore() ?? {};

export const withLogContext = <T>(context: LogContext, work: () => T): T => contexts.run({ ...logContext(), ...context }, work);
