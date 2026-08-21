import { expect, test } from "bun:test";
import { languageFor } from "./language";

test("maps file extensions to shiki languages", () => {
  expect(languageFor("src/App.tsx")).toBe("tsx");
  expect(languageFor("vite.config.TS")).toBe("typescript");
  expect(languageFor("public/logo.svg")).toBe("xml");
  expect(languageFor(".gitignore")).toBe("text");
  expect(languageFor("LICENSE")).toBe("text");
  expect(languageFor("data.bin")).toBe("text");
});
