import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api, { TOKEN_KEY } from "../api";
import { AuthProvider } from "../components/AuthContext";
import Gigs from "../components/Gigs";
import Login from "../components/Login";
import Saved from "../components/Saved";
import type { ReactElement } from "react";
import type { Gig } from "../types";

const gig: Gig = {
  id: 1,
  name: "Tess",
  subject: "Move a sofa",
  location: "Brooklyn",
  description: "Two flights.",
  price: 60,
  category: "Moving",
  status: "open",
  created_at: "2026-01-02T12:00:00Z",
  owned: false,
  saved: false,
  interested: false,
  photos: [],
  needed_date: null,
  expired: false,
  poster_id: 2,
  poster_rating: null,
  poster_reviews: 0,
  conversation_id: null,
};

const listOf = (items: Gig[], total = items.length) => ({
  data: { items, total, page: 1, pageSize: 10 },
});

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

const show = (
  path: string | { pathname: string; state: unknown },
  element: ReactElement
) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="*" element={element} />
        </Routes>
        <Address />
      </AuthProvider>
    </MemoryRouter>
  );

const address = () => screen.getByTestId("address").textContent;

describe("Gigs page", () => {
  it("keeps the search when changing page", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue(listOf([gig], 25));
    show("/gigs?q=sofa", <Gigs />);
    await screen.findByText("Move a sofa");

    fireEvent.click(screen.getByTitle("2"));
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith("/gigs", {
        params: { q: "sofa", page: "2", view: "all", page_size: 10 },
      })
    );
  });

  it("sends a logged-out visitor to log in before replying", async () => {
    vi.spyOn(api, "get").mockResolvedValue(listOf([gig]));
    show("/gigs", <Gigs />);
    fireEvent.click(
      await screen.findByRole("button", { name: "I'm interested" })
    );
    expect(address()).toBe("/login");
  });

  it("reports a load failure and can retry", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue(listOf([gig]));
    vi.spyOn(console, "error").mockImplementation(() => {});
    show("/gigs", <Gigs />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByText("Move a sofa");
    expect(get).toHaveBeenCalledTimes(2);
  });
});

describe("Saved page", () => {
  it("asks a visitor to log in without loading anything", () => {
    const get = vi.spyOn(api, "get");
    show("/saved", <Saved />);
    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
  });

  it("removes a bookmark and reloads the list", async () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    let saved = [{ ...gig, saved: true }];
    vi.spyOn(api, "get").mockImplementation(async (url) =>
      url === "/me" ? { data: {} } : listOf(saved)
    );
    const remove = vi.spyOn(api, "delete").mockImplementation(async () => {
      saved = [];
    });
    show("/saved", <Saved />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove saved gig" })
    );
    await screen.findByText("No saved gigs yet.");
    expect(remove).toHaveBeenCalledWith("/gigs/1/saved");
  });
});

describe("Login page", () => {
  it("stores the token and returns to the previous page", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { token: "abc", user: { name: "Tess" } } });
    show({ pathname: "/login", state: { from: "/gigs" } }, <Login />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "tess@example.test" },
    });
    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "Test-pass1!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Login/ }));

    await waitFor(() => expect(address()).toBe("/gigs"));
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe("abc");
    expect(post).toHaveBeenCalledWith("/login", {
      email: "tess@example.test",
      password: "Test-pass1!",
    });
  });
});
