import { defineConfig } from "@playwright/test";

// The tests drive a running stack: start it with `docker compose up -d --build`.
export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_URL ?? "http://localhost:8080",
    // Set PW_CHANNEL=chrome to use an installed Chrome instead of downloading one.
    channel: process.env.PW_CHANNEL,
    trace: "retain-on-failure",
  },
});
