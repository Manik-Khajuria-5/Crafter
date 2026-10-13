import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { planOf } from "@/features/plan";
import { LiveDemo } from "./live-demo";
import { DEMO_FRAMES } from "./script";

afterEach(cleanup);

test("the script ends with a finished run and no task left open", () => {
  const last = DEMO_FRAMES.at(-1)!;
  expect(last.status).toBe("COMPLETED");
  expect(planOf(last).map(({ status }) => status)).toEqual(["DONE", "DONE", "DONE", "DONE"]);
});

test("plays to the end, leaves a working app and can replay", async () => {
  render(<LiveDemo beatMs={1} />);
  const walk = await screen.findByRole("button", { name: /Walk after lunch/ });
  await screen.findByText("4 days");
  fireEvent.click(walk);
  expect(walk.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("5 days")).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Replay" }));
  expect(screen.queryByRole("button", { name: "Replay" })).toBeNull();
});
