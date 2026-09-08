import { envelope, type RunStatus } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { initialFeed } from "./events-reducer";
import { changedApp, phaseOf } from "./phase";

const at = (status: RunStatus) => phaseOf(initialFeed("r1", status));

test("maps run status to what the builder allows", () => {
  expect(at("IN_PROGRESS")).toMatchObject({ running: true, waiting: false });
  for (const status of ["CLARIFICATION_NEEDED", "AWAITING_DESIGN_SELECTION", "AWAITING_UI_PREFERENCE"] as const) {
    expect(at(status)).toMatchObject({ running: false, waiting: true });
  }
  expect(at("CLARIFICATION_NEEDED").previewHint).toBe("Answer the questions to start the build.");
  for (const status of ["COMPLETED", "FAILED", "STOPPED"] as const) expect(at(status)).toMatchObject({ running: false, waiting: false });
  expect(phaseOf(initialFeed())).toMatchObject({ running: false, waiting: false });
  expect(phaseOf({ ...initialFeed("r1"), ended: true }).running).toBe(false);
});

test("tells chat replies apart from builds", () => {
  const reply = { ...initialFeed("r1"), events: [envelope(1, "r1", { type: "assistant_text", text: "Hi!" })] };
  expect(changedApp(reply)).toBe(false);
  expect(changedApp({ ...reply, events: [envelope(1, "r1", { type: "round_completed", round: 0 })] })).toBe(true);
});
