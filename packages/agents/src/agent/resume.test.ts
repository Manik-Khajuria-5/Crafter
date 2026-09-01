import { expect, test } from "bun:test";
import type { ChatMessage } from "../llm/types";
import { CONTINUE_PROMPT, INTERRUPTED_TOOL_CALL, closeToolCalls, continuation } from "./resume";

const user: ChatMessage = { role: "user", content: [{ type: "text", text: "go" }] };
const said: ChatMessage = { role: "assistant", content: [{ type: "text", text: "Done." }] };
const calling: ChatMessage = {
  role: "assistant",
  content: [
    { type: "text", text: "Writing" },
    { type: "tool_use", id: "t1", name: "write_file", input: {} },
    { type: "tool_use", id: "t2", name: "run_command", input: {} },
  ],
};

test("answers tool calls that never got a result", () => {
  const closing = closeToolCalls([user, calling]);
  expect(closing).toEqual([
    {
      role: "user",
      content: ["t1", "t2"].map((toolUseId) => ({ type: "tool_result", toolUseId, content: INTERRUPTED_TOOL_CALL, isError: true })),
    },
  ]);
  expect(continuation([user, calling])).toEqual(closing);
});

test("asks for more only when the model had the last word", () => {
  expect(continuation([user, said])).toEqual([{ role: "user", content: [{ type: "text", text: CONTINUE_PROMPT }] }]);
  expect(closeToolCalls([user, said])).toEqual([]);
  expect(continuation([user])).toEqual([]);
});
