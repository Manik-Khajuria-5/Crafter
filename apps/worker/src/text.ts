export const withoutNul = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value, (_key, item: unknown) => (typeof item === "string" ? item.replaceAll("\0", "") : item))) as T;
