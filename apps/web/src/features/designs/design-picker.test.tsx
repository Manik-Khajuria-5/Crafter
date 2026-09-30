import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { DesignPicker } from "./design-picker";

const realFetch = globalThis.fetch;
const variants = ["Calm", "Bold"].map((title, index) => ({ id: `d${index + 1}`, title, previewUrl: "/x" }));

beforeEach(() => {
  globalThis.fetch = mock(async (input: RequestInfo | URL) => {
    const id = String(input).split("/").at(-1)!;
    if (id === "d2") return Response.json({ error: { code: "not_found", message: "design not found" } }, { status: 404 });
    return Response.json({ design: { id, title: "Calm", html: "<html><head></head><body>Calm CRM</body></html>" } });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

function setup(sending = false) {
  const onPick = mock((_id?: string) => undefined);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DesignPicker runId="r1" variants={variants} sending={sending} error={null} onPick={onPick} />
    </QueryClientProvider>,
  );
  return onPick;
}

test("shows the mockup in a frame that can run nothing", async () => {
  const onPick = setup();
  const frame = await screen.findByTitle("Mockup: Calm");
  expect(frame.getAttribute("sandbox")).toBe("");
  expect(frame.getAttribute("srcdoc")).toContain("default-src 'none'");
  fireEvent.click(screen.getByRole("button", { name: "Use this design" }));
  expect(onPick).toHaveBeenCalledWith("d1");
});

test("switching designs changes the choice, even when a mockup fails to load", async () => {
  const onPick = setup();
  fireEvent.click(screen.getByRole("radio", { name: "Bold" }));
  expect(await screen.findByText("design not found")).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Bold" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Use this design" }));
  expect(onPick).toHaveBeenCalledWith("d2");
});

test("the choice can be left to crafter, but not sent twice", () => {
  const onPick = setup();
  fireEvent.click(screen.getByRole("button", { name: "Let Crafter decide" }));
  expect(onPick.mock.calls[0]).toEqual([]);
  setup(true);
  expect((screen.getByRole("button", { name: "Sending…" }) as HTMLButtonElement).disabled).toBe(true);
});
