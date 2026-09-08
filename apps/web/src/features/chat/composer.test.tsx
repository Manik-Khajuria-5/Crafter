import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, mock, test } from "bun:test";
import { Composer } from "./composer";

const props = (overrides: Partial<Parameters<typeof Composer>[0]> = {}) => ({
  busy: false,
  placeholder: "Ask for a change…",
  sending: false,
  stopping: false,
  error: null,
  onSend: mock(async () => undefined),
  onStop: mock(() => undefined),
  ...overrides,
});

describe("Composer", () => {
  test("sends the trimmed prompt on enter and clears the box", async () => {
    const options = props();
    render(<Composer {...options} />);
    const box = screen.getByLabelText("Follow-up prompt") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "  add a footer " } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(options.onSend).toHaveBeenCalledWith("add a footer");
    await screen.findByDisplayValue("");
  });

  test("keeps shift+enter for new lines", () => {
    const options = props();
    render(<Composer {...options} />);
    const box = screen.getByLabelText("Follow-up prompt");
    fireEvent.change(box, { target: { value: "line one" } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(options.onSend).not.toHaveBeenCalled();
  });

  test("offers stop instead of send while a build runs", () => {
    const options = props({ busy: true });
    render(<Composer {...options} />);
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(options.onStop).toHaveBeenCalledTimes(1);
  });

  test("shows send errors", () => {
    render(<Composer {...props({ error: "a run is already in progress" })} />);
    expect(screen.getByRole("alert").textContent).toBe("a run is already in progress");
  });
});
