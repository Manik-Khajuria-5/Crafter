import { render, screen } from "@testing-library/react";
import { expect, test } from "bun:test";
import { ChatTranscript } from "./chat-transcript";

test("renders prompts, markdown replies, tool cards and errors", () => {
  render(
    <ChatTranscript
      entries={[
        { key: "1", role: "user", text: "Build a todo app" },
        { key: "2", role: "assistant", text: "Done. See **App.tsx**:\n\n- add\n- remove" },
        { key: "3", role: "tool", call: { callId: "c1", name: "write_file", input: { path: "src/App.tsx" }, ok: true, output: "ok" } },
        { key: "4", role: "error", text: "sandbox died" },
      ]}
    />,
  );
  expect(screen.getByText("Build a todo app")).toBeTruthy();
  expect(screen.getByText("App.tsx").tagName).toBe("STRONG");
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByText("Wrote src/App.tsx")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe("sandbox died");
});

test("prompts the user when there is nothing yet", () => {
  render(<ChatTranscript entries={[]} />);
  expect(screen.getByText("Describe what to build or change below.")).toBeTruthy();
});
