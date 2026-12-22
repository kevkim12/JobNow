import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import api from "../api";
import SavedSearches from "../components/gigs/SavedSearches";

const saved = { id: 4, name: "Sofas", filters: { q: "sofa" } };

describe("SavedSearches", () => {
  it("saves the active filters", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: [] });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: saved });
    render(
      <SavedSearches
        params={new URLSearchParams("q=sofa&sort=price_asc&page=2")}
        onApply={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Save this search/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Save search" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/searches", {
        name: "sofa",
        filters: { q: "sofa" },
      })
    );
    expect(await screen.findByRole("button", { name: "Sofas" })).toBeTruthy();
  });

  it("applies a saved search and clears the other filters", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: [saved] });
    const onApply = vi.fn();
    render(<SavedSearches params={new URLSearchParams()} onApply={onApply} />);
    fireEvent.click(await screen.findByRole("button", { name: "Sofas" }));
    expect(onApply).toHaveBeenCalledWith({
      q: "sofa",
      location: "",
      category: "",
      min_price: "",
      max_price: "",
    });
  });
});
