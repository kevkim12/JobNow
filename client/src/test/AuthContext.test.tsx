import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SESSION_EXPIRED_EVENT, TOKEN_KEY } from "../api";
import { AuthProvider, useAuth } from "../components/AuthContext";

const renderAuth = () => renderHook(useAuth, { wrapper: AuthProvider });

describe("AuthContext", () => {
  it("stores the token on login and removes it on logout", () => {
    const { result } = renderAuth();
    expect(result.current.isLoggedIn).toBe(false);

    act(() => result.current.login("abc"));
    expect(result.current.isLoggedIn).toBe(true);
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe("abc");

    act(() => result.current.logout());
    expect(result.current.isLoggedIn).toBe(false);
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("starts logged in with a stored token and logs out when it expires", () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    const { result } = renderAuth();
    expect(result.current.isLoggedIn).toBe(true);

    act(() => {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });
    expect(result.current.isLoggedIn).toBe(false);
  });
});
