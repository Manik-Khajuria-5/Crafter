import { expect, test } from "bun:test";
import { cleanPrompt } from "./clean-prompt";

test("drops hidden characters and keeps real text, line breaks and emoji", () => {
  const family = String.fromCodePoint(0x1f468, 0x200d, 0x1f469);
  expect(cleanPrompt(`  Build\r\na\ttodo app ${family} für alle `)).toBe(`Build\na\ttodo app ${family} für alle`);
  const hidden = String.fromCodePoint(0, 0x1b, 0x200b, 0x202e, 0x2066, 0xfeff, 0xe0049, 0xe0067);
  expect(cleanPrompt(`Build${hidden} it`)).toBe("Build it");
  expect(cleanPrompt(hidden)).toBe("");
});
