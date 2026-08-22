import { expect, test } from "bun:test";
import { matchesShortcut, shortcutLabel, type KeyLike } from "./shortcuts";

const key = (value: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: value, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...mods });

test("matches mod to cmd on mac and ctrl elsewhere", () => {
  expect(matchesShortcut(key("1", { metaKey: true }), "mod+1", true)).toBe(true);
  expect(matchesShortcut(key("1", { ctrlKey: true }), "mod+1", true)).toBe(false);
  expect(matchesShortcut(key("1", { ctrlKey: true }), "mod+1", false)).toBe(true);
});

test("requires the exact modifiers", () => {
  expect(matchesShortcut(key("K", { metaKey: true, shiftKey: true }), "mod+shift+k", true)).toBe(true);
  expect(matchesShortcut(key("k", { metaKey: true }), "mod+shift+k", true)).toBe(false);
  expect(matchesShortcut(key("/", { metaKey: true }), "/", true)).toBe(false);
  expect(matchesShortcut(key("/"), "/", true)).toBe(true);
});

test("labels shortcuts per platform", () => {
  expect(shortcutLabel("mod+shift+k", true)).toBe("⌘⇧K");
  expect(shortcutLabel("mod+1", false)).toBe("Ctrl+1");
});
