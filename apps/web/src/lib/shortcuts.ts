import { useEffect, useRef } from "react";

export type KeyLike = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">;

export function matchesShortcut(event: KeyLike, shortcut: string, mac = isMac()): boolean {
  const parts = shortcut.toLowerCase().split("+");
  const key = parts.at(-1);
  const wants = new Set(parts.slice(0, -1));
  const mod = mac ? event.metaKey : event.ctrlKey;
  if (wants.has("mod") !== mod) return false;
  if (wants.has("shift") !== event.shiftKey || wants.has("alt") !== event.altKey) return false;
  if (!wants.has("mod") && (event.metaKey || event.ctrlKey)) return false;
  return event.key.toLowerCase() === key;
}

export const isMac = () => typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform);

export const shortcutLabel = (shortcut: string, mac = isMac()) =>
  shortcut
    .split("+")
    .map((part) => (part === "mod" ? (mac ? "⌘" : "Ctrl") : part === "shift" ? "⇧" : part.toUpperCase()))
    .join(mac ? "" : "+");

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function useShortcuts(bindings: Record<string, () => void>) {
  const current = useRef(bindings);
  current.current = bindings;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      for (const [shortcut, run] of Object.entries(current.current)) {
        if (!matchesShortcut(event, shortcut)) continue;
        if (!shortcut.includes("mod") && typing(event.target)) return;
        event.preventDefault();
        run();
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
