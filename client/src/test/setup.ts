import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { clearJobHistory } from "../jobSearch";

// Node 25+ defines its own localStorage, which hides the one from jsdom.
Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: (globalThis as unknown as { jsdom: { window: Window } }).jsdom.window
    .localStorage,
});

// jsdom lacks matchMedia, which Ant Design uses for responsive layouts.
window.matchMedia = (query: string) => ({
  matches: false,
  media: query,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  onchange: null,
  dispatchEvent: () => false,
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearJobHistory();
  vi.restoreAllMocks();
});
