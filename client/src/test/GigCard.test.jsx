import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GigCard from "../components/GigCard";

const post = { id: 7, name: "Tess Lee", subject: "Move a sofa", price: "40" };

describe("GigCard", () => {
  it("shows the gig with a formatted price", () => {
    render(<GigCard post={post} />);
    expect(screen.getByText("Move a sofa")).toBeTruthy();
    expect(screen.getByText("$40")).toBeTruthy();
  });

  it("hides the bookmark button when logged out", () => {
    render(<GigCard post={post} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("bookmarks the gig when logged in", () => {
    const onBookmark = vi.fn();
    render(<GigCard post={post} isLoggedIn onBookmark={onBookmark} />);
    fireEvent.click(screen.getByRole("button", { name: "Save gig" }));
    expect(onBookmark).toHaveBeenCalledWith(7);
  });
});
