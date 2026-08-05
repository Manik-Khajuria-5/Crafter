import { ClaudeProvider } from "./providers/claude";
import { OpenAICompatibleProvider } from "./providers/openai-compatible";
import { RetryingProvider } from "./retry";
import type { Effort, LLMProvider } from "./types";

export const MODEL_ROLES = [
  "planner",
  "coder",
  "uiExpert",
  "tester",
  "debugger",
  "researcher",
  "triage",
  "summarizer",
] as const;

export type ModelRole = (typeof MODEL_ROLES)[number];

export type ModelChoice = { provider: string; model: string; maxTokens: number; effort?: Effort };

const opus = (effort: Effort): ModelChoice => ({ provider: "anthropic", model: "claude-opus-5-5", maxTokens: 64000, effort });
const sonnet = (effort: Effort): ModelChoice => ({ provider: "anthropic", model: "claude-sonnet-5-5", maxTokens: 64000, effort });
const haiku = (effort: Effort): ModelChoice => ({ provider: "anthropic", model: "claude-haiku-5-5", maxTokens: 16000, effort });

export const DEFAULT_MODELS: Record<ModelRole, ModelChoice> = {
  planner: opus("high"),
  coder: sonnet("medium"),
  uiExpert: sonnet("medium"),
  tester: sonnet("low"),
  debugger: sonnet("medium"),
  researcher: haiku("low"),
  triage: haiku("low"),
  summarizer: haiku("low"),
};

export type Env = Record<string, string | undefined>;

function envKey(role: ModelRole): string {
  return `MODEL_${role.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`;
}

export function parseModelOverride(value: string, base: ModelChoice): ModelChoice {
  const separator = value.indexOf(":");
  if (separator <= 0) throw new Error(`model override "${value}" must look like provider:model`);
  return { ...base, provider: value.slice(0, separator), model: value.slice(separator + 1) };
}

export function loadModelConfig(env: Env): Record<ModelRole, ModelChoice> {
  const entries = MODEL_ROLES.map((role) => {
    const override = env[envKey(role)];
    return [role, override ? parseModelOverride(override, DEFAULT_MODELS[role]) : DEFAULT_MODELS[role]] as const;
  });
  return Object.fromEntries(entries) as Record<ModelRole, ModelChoice>;
}

export function createProviders(env: Env): Map<string, LLMProvider> {
  const providers = new Map<string, LLMProvider>();
  const claude = new ClaudeProvider({ maxRetries: 0, ...(env.ANTHROPIC_API_KEY ? { apiKey: env.ANTHROPIC_API_KEY } : {}) });
  providers.set("anthropic", new RetryingProvider(claude));
  if (env.OPENAI_COMPAT_API_KEY && env.OPENAI_COMPAT_BASE_URL) {
    const compatible = new OpenAICompatibleProvider({ apiKey: env.OPENAI_COMPAT_API_KEY, baseURL: env.OPENAI_COMPAT_BASE_URL });
    providers.set("openai-compatible", new RetryingProvider(compatible));
  }
  return providers;
}

export type ResolvedModel = ModelChoice & { llm: LLMProvider };

export class ProviderRegistry {
  constructor(
    private readonly providers: Map<string, LLMProvider>,
    private readonly models: Record<ModelRole, ModelChoice> = DEFAULT_MODELS,
  ) {}

  static fromEnv(env: Env = process.env): ProviderRegistry {
    return new ProviderRegistry(createProviders(env), loadModelConfig(env));
  }

  forRole(role: ModelRole): ResolvedModel {
    const choice = this.models[role];
    const llm = this.providers.get(choice.provider);
    if (!llm) throw new Error(`no provider "${choice.provider}" configured for role ${role}`);
    return { ...choice, llm };
  }
}
