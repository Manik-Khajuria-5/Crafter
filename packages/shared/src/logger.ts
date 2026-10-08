import pino, { type DestinationStream, type Logger, type LoggerOptions } from "pino";
import { logContext } from "./log-context";

export type { Logger };

export function createLogger(name: string, options: LoggerOptions = {}, destination?: DestinationStream): Logger {
  const settings: LoggerOptions = {
    name,
    level: process.env.LOG_LEVEL ?? "info",
    base: { service: name },
    mixin: logContext,
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: ["apiKey", "token", "password", "*.apiKey", "*.token", "*.password", "*.VERCEL_TOKEN", "*.ANTHROPIC_API_KEY", "*.E2B_API_KEY", "headers.authorization", "headers.cookie"],
      censor: "[redacted]",
    },
    ...options,
  };
  return destination ? pino(settings, destination) : pino(settings);
}
