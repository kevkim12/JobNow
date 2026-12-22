import { useState, type FormEvent } from "react";
import { NavLink } from "react-router-dom";
import api from "../api";
import { errorText } from "../constants";
import Page from "./layout/Page";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/password/forgot", { email });
      setNotice(data.message);
    } catch (failure) {
      setError(errorText(failure, "Could not request a reset link."));
    }
  };

  return (
    <Page eyebrow="Password reset" title="Forgot your password?">
      <form onSubmit={submit} className="surface-card mx-auto grid max-w-md gap-3 p-6">
        {notice ? (
          <p role="status">{notice}</p>
        ) : (
          <>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <label className="field-label">
              Email address
              <input
                type="email"
                required
                className="field-input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <button type="submit" className="primary-action">
              Send reset link
            </button>
          </>
        )}
        <NavLink to="/login" className="text-center font-bold text-teal-700 dark:text-teal-300">
          Back to login
        </NavLink>
      </form>
    </Page>
  );
}
