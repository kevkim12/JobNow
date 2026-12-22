import { describe, expect, it, vi } from "vitest";
import api, { SESSION_EXPIRED_EVENT, TOKEN_KEY } from "../api";
import type { InternalAxiosRequestConfig } from "axios";

// Stand-in for the network: answers every request with the given status.
const respond =
  (status: number) => async (config: InternalAxiosRequestConfig) => {
  const response = { status, statusText: "", data: {}, headers: {}, config };
  if (status >= 400) {
    throw Object.assign(new Error("Request failed"), { config, response });
  }
  return response;
};

function listenForExpiry() {
  const listener = vi.fn();
  window.addEventListener(SESSION_EXPIRED_EVENT, listener);
  return listener;
}

describe("api client", () => {
  it("sends the stored token", async () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    const { config } = await api.get("/load_saved", { adapter: respond(200) });
    expect(config.headers.Authorization).toBe("Bearer abc");
  });

  it("sends no token when logged out", async () => {
    const { config } = await api.get("/gigs", { adapter: respond(200) });
    expect(config.headers.Authorization).toBeUndefined();
  });

  it("reports an expired session when a token is rejected", async () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    const listener = listenForExpiry();
    await expect(
      api.get("/load_saved", { adapter: respond(401) })
    ).rejects.toThrow();
    expect(listener).toHaveBeenCalledOnce();
  });

  it("does not treat a failed login as an expired session", async () => {
    const listener = listenForExpiry();
    await expect(
      api.post("/login", {}, { adapter: respond(401) })
    ).rejects.toThrow();
    expect(listener).not.toHaveBeenCalled();
  });
});
