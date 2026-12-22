import { message } from "antd";
import { useState, type FormEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import api from "../api";
import { errorText } from "../constants";
import { validatePassword } from "../utility/Validation";
import { useAuth } from "./AuthContext";
import Page from "./layout/Page";

export default function ResetPassword() {
  // The token is in the fragment, which browsers do not send to web servers.
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { logout } = useAuth();
  const navigate = useNavigate();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validatePassword(password)) {
      setError(
        "Use 8+ characters with upper and lower case, a number and a symbol."
      );
      return;
    }
    try {
      await api.post("/password/reset", { token, password });
      logout();
      message.success("Password updated. Please log in.");
      navigate("/login");
    } catch (failure) {
      setError(errorText(failure, "Could not reset your password."));
    }
  };

  return (
    <Page eyebrow="Password reset" title="Choose a new password.">
      <form onSubmit={submit} className="surface-card mx-auto grid max-w-md gap-3 p-6">
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {token ? (
          <>
            <label className="field-label">
              New password
              <input
                type="password"
                autoComplete="new-password"
                required
                className="field-input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button type="submit" className="primary-action">
              Update password
            </button>
          </>
        ) : (
          <p>This reset link is incomplete.</p>
        )}
        <NavLink to="/forgot-password" className="text-center font-bold text-teal-700 dark:text-teal-300">
          Request a new link
        </NavLink>
      </form>
    </Page>
  );
}
