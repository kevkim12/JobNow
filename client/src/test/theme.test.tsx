import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api, { TOKEN_KEY } from "../api";
import { AuthProvider } from "../components/AuthContext";
import Navbar from "../components/layout/Navbar";
import { THEME_KEY, ThemeProvider } from "../components/ThemeContext";

const show = () =>
  render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthProvider>
          <Navbar />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );

const isDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => document.documentElement.classList.remove("dark"));

describe("theme", () => {
  it("switches and remembers the choice", () => {
    show();
    expect(isDark()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Use dark mode" }));
    expect(isDark()).toBe(true);
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("starts from the saved choice", () => {
    window.localStorage.setItem(THEME_KEY, "dark");
    show();
    expect(isDark()).toBe(true);
  });
});

describe("Navbar", () => {
  it("shows the name of the logged-in user", async () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    vi.spyOn(api, "get").mockResolvedValue({ data: { name: "Tess Lee" } });
    show();
    expect(await screen.findByText("Tess Lee")).toBeTruthy();
  });

  it("shows no name to a visitor", () => {
    show();
    expect(screen.queryByTitle("Your profile")).toBeNull();
  });
});
