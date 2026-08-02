import { E2BSandbox, ProviderRegistry } from "@crafter/agents";
import { loadEnv } from "@crafter/shared";
import { z } from "zod";
import { UsageError, parseArgs, waitForStop, type CliArgs } from "./args";
import { buildApp } from "./build";
import { formatEvent } from "./format";

const env = loadEnv({
  E2B_API_KEY: z.string().min(1),
  E2B_TEMPLATE: z.string().min(1).default("crafter-react-dev"),
  ANTHROPIC_API_KEY: z.string().optional(),
});

function readArgs(): CliArgs {
  try {
    return parseArgs(Bun.argv.slice(2));
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\nusage: bun run build-app [--preview [minutes]] "<describe your app>"`);
    process.exit(2);
  }
}

const args = readArgs();
const sandbox = await E2BSandbox.create({ apiKey: env.E2B_API_KEY, template: env.E2B_TEMPLATE });
let exitCode = 1;
try {
  const { result, previewUrl } = await buildApp(args.prompt, {
    sandbox,
    registry: ProviderRegistry.fromEnv(),
    onEvent: (event) => {
      const line = formatEvent(event);
      if (line) process.stdout.write(line);
    },
  });
  exitCode = result.status === "completed" && result.errors.length === 0 ? 0 : 1;
  if (args.preview) {
    const ms = args.previewMinutes * 60_000;
    await sandbox.keepAlive(ms + 60_000);
    console.log(`preview stays up at ${previewUrl} for ${args.previewMinutes} minutes. Press Ctrl+C to stop.`);
    await waitForStop(ms);
  }
} finally {
  await sandbox.kill();
}
process.exit(exitCode);
