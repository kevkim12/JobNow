import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Node 25+ defines its own localStorage, which hides the one from jsdom.
Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: globalThis.jsdom.window.localStorage,
});

// jsdom lacks matchMedia, which Ant Design uses for responsive layouts.
window.matchMedia = (query) => ({
  matches: false,
  media: query,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});
