import { render, screen } from "@testing-library/react";
import { expect, test } from "bun:test";
import { MemoryRouter } from "react-router";
import type { Access } from "@/lib/api/types";
import { AccessGate } from "./access-gate";
import { accessNotice } from "./describe";

const trial: Access = { tier: "trial", stepLimit: 150, stepsLeft: 12, expiresAt: null, ended: null, ownKey: false };

const show = (access: Access) =>
  render(
    <MemoryRouter>
      <AccessGate access={access}>
        <button>Send</button>
      </AccessGate>
    </MemoryRouter>,
  );

test("tells trial and guest users what they have left", () => {
  const now = Date.parse("2026-10-07T00:00:00Z");
  expect(accessNotice(trial)).toBe("12 build steps left");
  expect(accessNotice({ ...trial, tier: "guest", stepsLeft: 1, expiresAt: "2026-10-08T12:00:00Z" }, now)).toBe("1 build step left, access ends in 2 days");
  expect(accessNotice({ ...trial, ownKey: true })).toBeNull();
  expect(accessNotice({ ...trial, tier: "member", stepLimit: 5_000, stepsLeft: 4_000 })).toBeNull();
  expect(accessNotice({ ...trial, tier: "member", stepLimit: 5_000, stepsLeft: 300 })).toBe("300 build steps left");
});

test("replaces the composer once access has ended", () => {
  show({ ...trial, stepsLeft: 0, ended: "used_up" });
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  expect(screen.getByRole("link", { name: "Add your API key" })).toBeTruthy();
});

test("does not offer a key when the access itself expired", () => {
  show({ ...trial, ended: "expired" });
  expect(screen.getByRole("alert").textContent).toContain("Your access has ended");
  expect(screen.queryByRole("link")).toBeNull();
});
