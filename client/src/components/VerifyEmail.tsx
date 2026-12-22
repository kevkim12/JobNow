import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import api from "../api";
import { errorText } from "../constants";
import Page from "./layout/Page";

export default function VerifyEmail() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [state, setState] = useState<"ready" | "done" | string>("ready");

  // A button, so that mail scanners opening the link do not confirm it.
  const confirm = async () => {
    try {
      await api.post("/email/verify", { token });
      setState("done");
    } catch (error) {
      setState(errorText(error, "Could not confirm your address."));
    }
  };

  return (
    <Page eyebrow="Email" title="Confirm your email address.">
      <div className="surface-card mx-auto grid max-w-md gap-3 p-6 text-center">
        {state === "done" ? (
          <p role="status">Your address is confirmed.</p>
        ) : token ? (
          <>
            {state !== "ready" && (
              <p role="alert" className="form-error">
                {state}
              </p>
            )}
            <button type="button" className="primary-action" onClick={confirm}>
              Confirm my address
            </button>
          </>
        ) : (
          <p>This link is incomplete.</p>
        )}
        <NavLink to="/" className="font-bold text-teal-700 dark:text-teal-300">
          Go home
        </NavLink>
      </div>
    </Page>
  );
}
