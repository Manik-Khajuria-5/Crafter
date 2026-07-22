import { Template, defaultBuildLogger } from "e2b";
import { z } from "zod";
import { createLogger, loadEnv } from "@crafter/shared";
import { template } from "./template";

const PROFILES = {
  dev: { suffix: "dev", cpuCount: 2, memoryMB: 2048 },
  prod: { suffix: "prod", cpuCount: 4, memoryMB: 4096 },
} as const;

const env = loadEnv({
  E2B_API_KEY: z.string().min(1),
  E2B_TEMPLATE_BASE: z.string().default("crafter-react"),
});

const profileName = z.enum(["dev", "prod"]).parse(Bun.argv[2] ?? "dev");
const profile = PROFILES[profileName];
const name = `${env.E2B_TEMPLATE_BASE}-${profile.suffix}`;
const log = createLogger("sandbox-template");

log.info({ name }, "building sandbox template");
const info = await Template.build(template, name, {
  apiKey: env.E2B_API_KEY,
  cpuCount: profile.cpuCount,
  memoryMB: profile.memoryMB,
  onBuildLogs: defaultBuildLogger(),
});
log.info({ name: info.name, templateId: info.templateId }, "sandbox template ready");
