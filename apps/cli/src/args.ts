export type CliArgs = { prompt: string; preview: boolean; previewMinutes: number };

export const DEFAULT_PREVIEW_MINUTES = 30;
export const MAX_PREVIEW_MINUTES = 60;

export class UsageError extends Error {
  override readonly name = "UsageError";
}

export function parseArgs(argv: string[]): CliArgs {
  const words: string[] = [];
  let preview = false;
  let previewMinutes = DEFAULT_PREVIEW_MINUTES;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--preview") {
      preview = true;
      const next = argv[index + 1];
      if (next && /^\d+$/.test(next)) {
        previewMinutes = Number(next);
        index += 1;
      }
    } else if (arg.startsWith("--")) {
      throw new UsageError(`unknown option ${arg}`);
    } else {
      words.push(arg);
    }
  }
  const prompt = words.join(" ").trim();
  if (!prompt) throw new UsageError("describe the app to build");
  if (previewMinutes < 1 || previewMinutes > MAX_PREVIEW_MINUTES) {
    throw new UsageError(`--preview minutes must be between 1 and ${MAX_PREVIEW_MINUTES}`);
  }
  return { prompt, preview, previewMinutes };
}

export function waitForStop(ms: number, signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"]): Promise<"timeout" | "signal"> {
  return new Promise((resolve) => {
    const finish = (reason: "timeout" | "signal") => {
      clearTimeout(timer);
      for (const signal of signals) process.off(signal, onSignal);
      resolve(reason);
    };
    const onSignal = () => finish("signal");
    const timer = setTimeout(() => finish("timeout"), ms);
    for (const signal of signals) process.once(signal, onSignal);
  });
}
