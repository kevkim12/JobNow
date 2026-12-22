import { createContext, useContext, type ReactNode } from "react";
import api from "../api";
import usePolling from "../hooks/usePolling";
import type { Notifications } from "../types";
import { useAuth } from "./AuthContext";

interface NotificationState extends Notifications {
  reload: () => Promise<void>;
  markAllRead: () => Promise<void>;
}

const EMPTY: Notifications = { items: [], unread: 0, unread_messages: 0 };

const NotificationsContext = createContext<NotificationState>({
  ...EMPTY,
  reload: async () => {},
  markAllRead: async () => {},
});

export const useNotifications = () => useContext(NotificationsContext);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { isLoggedIn } = useAuth();
  const { data, reload } = usePolling<Notifications>(
    isLoggedIn ? "/notifications" : null,
    15
  );

  const markAllRead = async () => {
    try {
      await api.post("/notifications/read");
      await reload();
    } catch (error) {
      console.error("Could not mark notifications read:", error);
    }
  };

  return (
    <NotificationsContext.Provider
      value={{ ...(data ?? EMPTY), reload, markAllRead }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}
