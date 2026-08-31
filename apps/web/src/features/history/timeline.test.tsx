import { fireEvent, render, screen } from "@testing-library/react";
import { expect, mock, test } from "bun:test";
import type { Version } from "@/lib/api/types";
import { Timeline } from "./timeline";

const version = (number: number, extra: Partial<Version> = {}): Version => ({
  id: `v${number}`,
  version: number,
  runId: "r1",
  round: 0,
  summary: `Change ${number}`,
  filesChanged: number,
  commitSha: String(number).repeat(40),
  status: "UPLOADED",
  createdAt: new Date().toISOString(),
  ...extra,
});

test("rewinds to an older version only after confirming", () => {
  const onRewind = mock((_version: Version) => undefined);
  render(<Timeline versions={[version(3), version(2), version(1)]} busy={false} onRewind={onRewind} />);
  expect(screen.queryByRole("button", { name: "Go back to version 3" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Go back to version 1" }));
  expect(onRewind).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(onRewind.mock.calls[0]![0].id).toBe("v1");
});

test("locks rewinding during a build and flags failed backups", () => {
  render(<Timeline versions={[version(2, { status: "FAILED" }), version(1)]} busy onRewind={() => undefined} />);
  expect((screen.getByRole("button", { name: "Go back to version 1" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText(/backup failed/)).toBeDefined();
  expect(screen.getByText(/1 file changed/)).toBeDefined();
});
