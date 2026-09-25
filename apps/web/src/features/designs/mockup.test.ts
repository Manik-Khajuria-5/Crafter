import { envelope, type AgentEvent } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { feedReducer, initialFeed } from "@/features/run/events-reducer";
import { lockedDown, pendingDesigns } from "./mockup";

const variants = [{ id: "d1", title: "Calm", previewUrl: "/runs/r1/designs/d1" }];
const play = (events: AgentEvent[]) =>
  events.reduce((feed, event, index) => feedReducer(feed, { type: "message", message: envelope(index + 1, "r1", event) }), initialFeed("r1"));

test("designs are pending only while the run waits for a choice", () => {
  const asked: AgentEvent[] = [{ type: "select_design", variants }];
  expect(pendingDesigns(play(asked))).toEqual({ eventId: 1, variants });
  expect(pendingDesigns(play([...asked, { type: "run_resumed", designId: "d1" }]))).toBeNull();
});

test("every mockup gets a policy that blocks the network", () => {
  expect(lockedDown('<!doctype html><html><head lang="en"><title>x</title></head></html>')).toMatch(/<head lang="en"><meta http-equiv="Content-Security-Policy"[^>]+><title>/);
  expect(lockedDown("<html><body></body></html>")).toMatch(/^<html><meta [^>]+><body>/);
  expect(lockedDown("<p>hi</p>")).toMatch(/^<meta [^>]+><p>hi<\/p>$/);
});
