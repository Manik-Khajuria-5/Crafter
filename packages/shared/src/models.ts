export const CODER_MODELS = [
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", note: "Balanced speed and quality" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", note: "Most capable, slower" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", note: "Fastest, for small changes" },
] as const;

export type CoderModel = (typeof CODER_MODELS)[number]["id"];

export const DEFAULT_CODER_MODEL: CoderModel = "claude-sonnet-5-5";

export const isCoderModel = (value: string): value is CoderModel => CODER_MODELS.some((model) => model.id === value);
