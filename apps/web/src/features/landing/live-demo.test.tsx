import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { planOf } from "@/features/plan";
import { rowsOf } from "./agent-list";
import { LiveDemo } from "./live-demo";
import { DEMO_FRAMES } from "./script";

afterEach(cleanup);

test("the script ends with a finished run and no task left open", () => {
  const last = DEMO_FRAMES.at(-1)!;
  expect(last.status).toBe("COMPLETED");
  expect(planOf(last).map(({ status }) => status)).toEqual(["DONE", "DONE", "DONE", "DONE"]);
});

test("the planner goes first and the tester last", () => {
  const [first, last] = [rowsOf(DEMO_FRAMES[0]!), rowsOf(DEMO_FRAMES.at(-1)!)];
  expect(first.map(({ agent, status }) => [agent, status])).toEqual([["Planner", "RUNNING"], ["Tester", "PENDING"]]);
  expect(last.every(({ status }) => status === "DONE")).toBe(true);
});

test("plays to the end, leaves a working app and can replay", async () => {
  render(<LiveDemo beatMs={1} />);
  const replay = await screen.findByRole("button", { name: "Replay" });
  fireEvent.click(screen.getByRole("button", { name: /New users/ }));
  expect(screen.getByText("Sat: 320")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ask: make it dark" }));
  expect(screen.getByRole("button", { name: "Ask: make it light" })).toBeTruthy();
  fireEvent.click(replay);
  expect(screen.queryByRole("button", { name: "Replay" })).toBeNull();
});
