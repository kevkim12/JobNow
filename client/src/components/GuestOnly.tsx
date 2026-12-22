import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

/** Login and signup make no sense once someone is already logged in. */
export default function GuestOnly({ children }: { children: ReactNode }) {
  const { isLoggedIn } = useAuth();
  const location = useLocation();

  // Right after logging in, this goes back to where the visitor came from.
  return isLoggedIn ? (
    <Navigate to={location.state?.from || "/"} replace />
  ) : (
    children
  );
}
