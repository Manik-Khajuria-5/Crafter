import { E2BSandbox, ProviderRegistry } from "@crafter/agents";
import { loadEnv } from "@crafter/shared";
import { z } from "zod";
import { buildApp } from "./build";
import { formatEvent } from "./format";

const env = loadEnv({
  E2B_API_KEY: z.string().min(1),
  E2B_TEMPLATE: z.string().min(1).default("crafter-react-dev"),
  ANTHROPIC_API_KEY: z.string().optional(),
});

const prompt = Bun.argv.slice(2).join(" ").trim();
if (!prompt) {
  console.error('usage: bun run build-app "<describe your app>"');
  process.exit(2);
}

const sandbox = await E2BSandbox.create({ apiKey: env.E2B_API_KEY, template: env.E2B_TEMPLATE });
let exitCode = 1;
try {
  const { result } = await buildApp(prompt, {
    sandbox,
    registry: ProviderRegistry.fromEnv(),
    onEvent: (event) => {
      const line = formatEvent(event);
      if (line) process.stdout.write(line);
    },
  });
  exitCode = result.status === "completed" && result.errors.length === 0 ? 0 : 1;
} finally {
  await sandbox.kill();
}
process.exit(exitCode);
