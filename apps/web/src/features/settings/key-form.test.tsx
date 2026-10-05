import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "bun:test";
import type { OwnKeyState } from "@/lib/api/types";
import { KeyForm } from "./key-form";

function show(state: OwnKeyState) {
  const calls: string[] = [];
  const save = (apiKey: string, saved: () => void) => {
    calls.push(apiKey);
    saved();
  };
  render(<KeyForm state={state} pending={false} error={null} onSave={save} onRemove={() => calls.push("removed")} />);
  return calls;
}

test("saves a key and clears it from the page", () => {
  const calls = show({ key: null, available: true });
  const input = screen.getByLabelText("Anthropic API key") as HTMLInputElement;
  const button = screen.getByRole("button", { name: "Save key" }) as HTMLButtonElement;
  expect(input.type).toBe("password");
  fireEvent.change(input, { target: { value: "hello" } });
  expect(button.disabled).toBe(true);
  fireEvent.change(input, { target: { value: " sk-ant-0123456789-abcd " } });
  fireEvent.click(button);
  expect(calls).toEqual(["sk-ant-0123456789-abcd"]);
  expect(input.value).toBe("");
});

test("shows only the end of a saved key and can remove it", () => {
  const calls = show({ key: { hint: "abcd", savedAt: "2026-10-05T00:00:00.000Z" }, available: true });
  expect(screen.getByText("abcd")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(calls).toEqual(["removed"]);
});

test("explains when keys cannot be stored", () => {
  show({ key: null, available: false });
  expect(screen.queryByRole("button")).toBeNull();
});
