import pino, { type Logger, type LoggerOptions } from "pino";

export type { Logger };

export function createLogger(name: string, options: LoggerOptions = {}): Logger {
  return pino({
    name,
    level: process.env.LOG_LEVEL ?? "info",
    base: { service: name },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: ["*.apiKey", "*.token", "*.password", "headers.authorization", "headers.cookie"],
      censor: "[redacted]",
    },
    ...options,
  });
}
