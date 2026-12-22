import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api, { TOKEN_KEY } from "../api";
import { AuthProvider } from "../components/AuthContext";
import NotificationBell from "../components/layout/NotificationBell";
import Messages from "../components/Messages";
import Profile from "../components/Profile";
import { NotificationsProvider } from "../components/NotificationsContext";

const thread = {
  id: 3,
  gig_id: 1,
  gig_subject: "Move a sofa",
  gig_status: "filled",
  other_id: 2,
  other_name: "Other",
  last_message: "I can help",
  updated_at: "2026-01-02T12:00:00Z",
  unread: 0,
  can_review: true,
  messages: [
    { id: 1, mine: false, body: "I can help", created_at: "2026-01-02T12:00:00Z" },
  ],
};

const notifications = {
  unread: 1,
  unread_messages: 1,
  items: [
    {
      id: 1,
      kind: "message",
      conversation_id: 3,
      gig_id: 1,
      created_at: "2026-01-02T12:00:00Z",
      read: false,
      actor_name: "Other",
      gig_subject: "Move a sofa",
    },
  ],
};

function show(path: string) {
  window.localStorage.setItem(TOKEN_KEY, "abc");
  vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
    data:
      {
        "/me": { id: 1, name: "Tess" },
        "/notifications": notifications,
        "/conversations": [thread],
        "/conversations/3": thread,
      }[url] ?? {},
  }));
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <NotificationsProvider>
          <NotificationBell />
          <Routes>
            <Route path="/messages/:id" element={<Messages />} />
            <Route path="*" element={null} />
          </Routes>
        </NotificationsProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("email setting", () => {
  it("turns notification emails off", async () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    const me = { id: 1, name: "Tess", emailNotifications: true };
    vi.spyOn(api, "get").mockResolvedValue({ data: me });
    const patch = vi
      .spyOn(api, "patch")
      .mockResolvedValue({ data: { ...me, emailNotifications: false } });
    render(
      <MemoryRouter>
        <AuthProvider>
          <Profile />
        </AuthProvider>
      </MemoryRouter>
    );
    const box = (await screen.findByRole("checkbox")) as HTMLInputElement;
    await waitFor(() => expect(box.checked).toBe(true));
    fireEvent.click(box);

    await waitFor(() => expect(box.checked).toBe(false));
    expect(patch).toHaveBeenCalledWith("/me", { emailNotifications: false });
  });
});

describe("messaging", () => {
  it("sends a message and clears the box", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: {} });
    show("/messages/3");
    const box = (await screen.findByLabelText("Message")) as HTMLInputElement;
    fireEvent.change(box, { target: { value: "  Saturday?  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(box.value).toBe(""));
    expect(post).toHaveBeenCalledWith("/conversations/3/messages", {
      body: "Saturday?",
    });
  });

  it("posts the chosen star rating", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: {} });
    show("/messages/3");
    fireEvent.click(await screen.findByRole("radio", { name: "4 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Post review" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/conversations/3/review", {
        rating: 4,
        comment: "",
      })
    );
  });

  it("lists notifications under the bell", async () => {
    show("/");
    fireEvent.click(
      await screen.findByRole("button", { name: "Notifications, 1 unread" })
    );
    expect(
      await screen.findByText("New message from Other about “Move a sofa”")
    ).toBeTruthy();
  });
});
