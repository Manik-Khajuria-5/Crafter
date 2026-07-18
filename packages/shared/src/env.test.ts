import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { EnvError, commonEnv, loadEnv } from "./env";

describe("loadEnv", () => {
  test("parses values and applies defaults", () => {
    const env = loadEnv({ ...commonEnv, PORT: z.coerce.number() }, { PORT: "4000" });
    expect(env).toEqual({ NODE_ENV: "development", LOG_LEVEL: "info", PORT: 4000 });
  });

  test("reports every invalid key", () => {
    const shape = { DATABASE_URL: z.url(), PORT: z.coerce.number().int() };
    try {
      loadEnv(shape, { DATABASE_URL: "nope", PORT: "1.5" });
      throw new Error("expected EnvError");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError);
      const issues = (error as EnvError).issues;
      expect(issues).toHaveLength(2);
      expect(issues[0]).toStartWith("DATABASE_URL");
      expect(issues[1]).toStartWith("PORT");
    }
  });
});
