import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api, { TOKEN_KEY } from "../api";
import { AuthProvider } from "../components/AuthContext";
import GuestOnly from "../components/GuestOnly";
import Home from "../components/Home";

const show = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/signup"
            element={
              <GuestOnly>
                <p>Signup form</p>
              </GuestOnly>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

describe("when logged in", () => {
  const logIn = () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    vi.spyOn(api, "get").mockResolvedValue({ data: { name: "Tess" } });
  };

  it("offers no signup or login links", () => {
    logIn();
    show("/");
    expect(screen.queryByRole("link", { name: /Create account/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Login" })).toBeNull();
    expect(screen.getByRole("link", { name: /Go to my gigs/ })).toBeTruthy();
  });

  it("is sent away from the signup page", () => {
    logIn();
    show("/signup");
    expect(screen.queryByText("Signup form")).toBeNull();
  });
});

describe("when logged out", () => {
  it("can reach signup", () => {
    show("/signup");
    expect(screen.getByText("Signup form")).toBeTruthy();
  });
});
