import type { CallObserver, ModelCall } from "@crafter/shared";
import { currentAgent } from "../agent/scope";
import type { RoleRegistry } from "./budget";
import { costOf } from "./pricing";
import type { ModelRole, ResolvedModel } from "./registry";
import type { LLMProvider, LLMRequest, LLMResponse, StreamEvent } from "./types";

class ObservedProvider implements LLMProvider {
  readonly name: string;

  constructor(
    private readonly inner: LLMProvider,
    private readonly labels: Pick<ModelCall, "role" | "provider">,
    private readonly observe: CallObserver,
  ) {
    this.name = inner.name;
  }

  private begin(request: LLMRequest) {
    const agent = currentAgent();
    const call = { ...this.labels, model: request.model, startedAt: new Date(), input: [...request.messages], ...(agent ? { agent } : {}) };
    return (result: LLMResponse | Error) => {
      const endedAt = new Date();
      if (result instanceof Error) return this.observe({ ...call, endedAt, error: `${result.name}: ${result.message}` });
      const { inputTokens: input, outputTokens: output, cacheReadTokens: cacheRead, cacheWriteTokens: cacheWrite } = result.usage;
      this.observe({ ...call, endedAt, tokens: { input, output, cacheRead, cacheWrite }, costUsd: costOf(result.model, result.usage), output: result.content });
    };
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const end = this.begin(request);
    try {
      const response = await this.inner.complete(request);
      end(response);
      return response;
    } catch (error) {
      end(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  async *stream(request: LLMRequest): AsyncIterable<StreamEvent> {
    const end = this.begin(request);
    try {
      for await (const event of this.inner.stream(request)) {
        if (event.type === "done") end(event.response);
        yield event;
      }
    } catch (error) {
      end(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }
}

export const withObserver = (registry: RoleRegistry, observe: CallObserver): RoleRegistry => ({
  forRole(role: ModelRole): ResolvedModel {
    const model = registry.forRole(role);
    return { ...model, llm: new ObservedProvider(model.llm, { role, provider: model.provider }, observe) };
  },
});
