import { message } from "antd";
import { useEffect, useState, type FormEvent } from "react";
import api from "../api";
import { errorText } from "../constants";
import { validatePassword } from "../utility/Validation";
import { useAuth } from "./AuthContext";
import Page, { SignInPrompt } from "./layout/Page";

function NameForm() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");

  useEffect(() => setName(user?.name || ""), [user]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const { data } = await api.patch("/me", { name });
      setUser(data);
      message.success("Name updated.");
    } catch (error) {
      message.error(errorText(error, "Could not update your name."));
    }
  };

  return (
    <form onSubmit={submit} className="surface-card grid gap-3 p-6">
      <h2 className="text-xl font-black">Your details</h2>
      <p className="break-all text-slate-600 dark:text-slate-300">{user?.email}</p>
      <label className="field-label">
        Name
        <input
          className="field-input"
          required
          maxLength={18}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button type="submit" className="primary-action">
        Save name
      </button>
    </form>
  );
}

function EmailSettings() {
  const { user, setUser } = useAuth();
  const [saving, setSaving] = useState(false);

  const change = async (enabled: boolean) => {
    setSaving(true);
    try {
      const { data } = await api.patch("/me", { emailNotifications: enabled });
      setUser(data);
      message.success(enabled ? "Emails turned on." : "Emails turned off.");
    } catch (error) {
      message.error(errorText(error, "Could not update your settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="surface-card p-6">
      <h2 className="text-xl font-black">Email notifications</h2>
      <label className="mt-3 flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 accent-teal-500"
          checked={user?.emailNotifications ?? false}
          disabled={!user || saving}
          onChange={(event) => change(event.target.checked)}
        />
        <span>
          Email me about new replies, messages and reviews.
        </span>
      </label>
    </div>
  );
}

function PasswordForm() {
  const { login, user } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validatePassword(next)) {
      message.error(
        "New password needs 8+ characters with upper and lower case, a number and a symbol."
      );
      return;
    }
    try {
      const { data } = await api.post("/me/password", {
        currentPassword: current,
        newPassword: next,
      });
      login(data.token, user);
      setCurrent("");
      setNext("");
      message.success("Password changed. Other devices have been logged out.");
    } catch (error) {
      message.error(errorText(error, "Could not change your password."));
    }
  };

  return (
    <form onSubmit={submit} className="surface-card grid gap-3 p-6">
      <h2 className="text-xl font-black">Change password</h2>
      <label className="field-label">
        Current password
        <input
          type="password"
          autoComplete="current-password"
          className="field-input"
          required
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </label>
      <label className="field-label">
        New password
        <input
          type="password"
          autoComplete="new-password"
          className="field-input"
          required
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
      </label>
      <button type="submit" className="primary-action">
        Change password
      </button>
    </form>
  );
}

export default function Profile() {
  const { isLoggedIn } = useAuth();

  return (
    <Page eyebrow="Profile" title="Your account.">
      {isLoggedIn ? (
        <div className="grid items-start gap-6 md:grid-cols-2">
          <NameForm />
          <PasswordForm />
          <EmailSettings />
        </div>
      ) : (
        <SignInPrompt>Log in to manage your account.</SignInPrompt>
      )}
    </Page>
  );
}
