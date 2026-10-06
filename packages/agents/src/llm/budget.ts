import type { ModelRole, ProviderRegistry, ResolvedModel } from "./registry";
import type { LLMProvider, LLMRequest, LLMResponse, StreamEvent } from "./types";

export type RoleRegistry = Pick<ProviderRegistry, "forRole">;

export type SpendStep = (provider: string) => Promise<boolean>;

export const OUT_OF_STEPS = "You have used all the build steps you were given. Add your own API key in settings to keep building.";

export class StepsExhaustedError extends Error {
  constructor() {
    super(OUT_OF_STEPS);
    this.name = "StepsExhaustedError";
  }
}

export class BudgetedProvider implements LLMProvider {
  readonly name: string;

  constructor(
    private readonly inner: LLMProvider,
    private readonly spend: () => Promise<boolean>,
  ) {
    this.name = inner.name;
  }

  private async pay(): Promise<void> {
    if (!(await this.spend())) throw new StepsExhaustedError();
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    await this.pay();
    return this.inner.complete(request);
  }

  async *stream(request: LLMRequest): AsyncIterable<StreamEvent> {
    await this.pay();
    yield* this.inner.stream(request);
  }
}

export const withBudget = (registry: RoleRegistry, spend: SpendStep): RoleRegistry => ({
  forRole(role: ModelRole): ResolvedModel {
    const model = registry.forRole(role);
    return { ...model, llm: new BudgetedProvider(model.llm, () => spend(model.provider)) };
  },
});
