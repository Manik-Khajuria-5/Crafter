import type { Question } from "@crafter/shared";
import { z } from "zod";
import { askGate, type GateDeps } from "./gate";

export const MAX_OPTIONS = 4;

export type QuestionGate = { name: string; description: string; system: string; idPrefix: string; max: number };

const distinct = (values: string[]) => [...new Map(values.map((value) => [value.toLowerCase(), value])).values()];

export async function askQuestions({ name, description, system, idPrefix, max }: QuestionGate, prompt: string, deps: GateDeps): Promise<Question[]> {
  const schema = z.object({
    questions: z
      .array(
        z.object({
          question: z.string().trim().min(1).max(200),
          options: z.array(z.string().trim().min(1).max(80)).max(MAX_OPTIONS).default([]).describe("Two to four short suggested answers"),
        }),
      )
      .max(max)
      .describe("Empty when nothing needs to be asked"),
  });
  const { questions } = await askGate({ name, description, system, prompt, schema, fallback: { questions: [] } }, deps);
  return questions.map(({ question, options }, index) => {
    const choices = distinct(options);
    return { id: `${idPrefix}${index + 1}`, question, ...(choices.length > 1 ? { options: choices } : {}) };
  });
}
