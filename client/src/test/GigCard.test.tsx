import { fireEvent, render as renderPlain, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import GigCard from "../components/GigCard";
import type { Gig } from "../types";

const gig: Gig = {
  id: 7,
  name: "Tess Lee",
  location: "Brooklyn",
  description: "Two flights.",
  category: "Moving",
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
  subject: "Move a sofa",
  price: 40,
  status: "open",
};

const render = (element: ReactElement) =>
  renderPlain(element, { wrapper: MemoryRouter });

describe("GigCard", () => {
  it("shows the gig with a formatted price", () => {
    render(<GigCard gig={gig} />);
    expect(screen.getByText("Move a sofa")).toBeTruthy();
    expect(screen.getByText("$40")).toBeTruthy();
  });

  it("hides the bookmark button when logged out", () => {
    render(<GigCard gig={gig} onToggleSaved={() => {}} />);
    expect(screen.queryByRole("button", { name: "Save gig" })).toBeNull();
  });

  it("bookmarks the gig when logged in", () => {
    const onToggleSaved = vi.fn();
    render(<GigCard gig={gig} isLoggedIn onToggleSaved={onToggleSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Save gig" }));
    expect(onToggleSaved).toHaveBeenCalledWith(gig);
  });

  it("gives the poster management actions instead of a reply button", () => {
    render(<GigCard gig={{ ...gig, owned: true, interest_count: 2 }} />);
    expect(screen.getByRole("button", { name: "Replies (2)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "I'm interested" })
    ).toBeNull();
  });
});
