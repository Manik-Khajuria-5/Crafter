import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach } from "bun:test";

const reportError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  if (args.some((arg) => String(arg).includes("Iframe page loading is disabled"))) return;
  reportError(...args);
};

GlobalRegistrator.register({
  url: "http://localhost:5173/",
  settings: { disableIframePageLoading: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true },
});

const { cleanup } = await import("@testing-library/react");

afterEach(() => {
  cleanup();
  localStorage.clear();
});
