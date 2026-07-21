import { expect, test } from "bun:test";
import { RUN_STATUSES } from "@crafter/shared";
import { runStatus } from "./schema";

test("database run_status enum matches shared RUN_STATUSES", () => {
  expect([...runStatus.enumValues]).toEqual([...RUN_STATUSES]);
});
