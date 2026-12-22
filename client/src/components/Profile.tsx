import { Popconfirm, message } from "antd";
import { useEffect, useState, type FormEvent } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import api from "../api";
import { avatarUrl, errorText } from "../constants";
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

function AboutForm() {
  const { user, setUser } = useAuth();
  const [bio, setBio] = useState(user?.bio ?? "");
  const [skills, setSkills] = useState(user?.skills ?? "");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setBio(user?.bio ?? "");
    setSkills(user?.skills ?? "");
  }, [user]);

  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      const { data } = await api.get("/me");
      setUser(data);
      setVersion((value) => value + 1);
      message.success(done);
    } catch (error) {
      message.error(errorText(error, "Could not update your profile."));
    }
  };

  const upload = (file: File | undefined) => {
    if (!file) return;
    const form = new FormData();
    form.append("photo", file);
    run(() => api.post("/me/avatar", form), "Picture updated.");
  };

  return (
    <form
      className="surface-card grid gap-3 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => api.patch("/me", { bio, skills }), "Profile saved.");
      }}
    >
      <h2 className="text-xl font-black">Public profile</h2>
      {user?.hasAvatar && (
        <div className="flex items-center gap-3">
          <img
            src={avatarUrl(user.id, version)}
            alt="Your profile picture"
            className="h-16 w-16 rounded-full object-cover"
          />
          <button
            type="button"
            className="small-action"
            onClick={() => run(() => api.delete("/me/avatar"), "Picture removed.")}
          >
            Remove picture
          </button>
        </div>
      )}
      <label className="field-label">
        Picture
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="field-input"
          onChange={(event) => upload(event.target.files?.[0])}
        />
      </label>
      <label className="field-label">
        About you
        <textarea
          className="field-input min-h-24"
          maxLength={500}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
      </label>
      <label className="field-label">
        Skills
        <input
          className="field-input"
          maxLength={200}
          value={skills}
          onChange={(event) => setSkills(event.target.value)}
        />
      </label>
      <button type="submit" className="primary-action">
        Save profile
      </button>
      {user && (
        <NavLink to={`/users/${user.id}`} className="text-center font-bold text-teal-700 dark:text-teal-300">
          View your public profile
        </NavLink>
      )}
    </form>
  );
}

function VerifyNotice() {
  const { user } = useAuth();
  if (!user || user.emailVerified) return null;

  const resend = async () => {
    try {
      await api.post("/email/resend");
      message.success("Check your inbox for the link.");
    } catch (error) {
      message.error(errorText(error, "Could not send the link."));
    }
  };

  return (
    <div role="status" className="surface-card mb-6 flex flex-wrap items-center gap-3 p-4">
      <p className="mr-auto">
        Confirm your email address to receive notification emails.
      </p>
      <button type="button" className="small-action" onClick={resend}>
        Send the link again
      </button>
    </div>
  );
}

function BlockedList() {
  const [blocked, setBlocked] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    api
      .get("/blocks")
      .then(({ data }) => setBlocked(Array.isArray(data) ? data : []))
      .catch((error) => console.error("Could not load blocked members:", error));
  }, []);

  if (blocked.length === 0) return null;

  const unblock = async (id: number) => {
    try {
      await api.delete(`/users/${id}/block`);
      setBlocked((current) => current.filter((item) => item.id !== id));
    } catch (error) {
      message.error(errorText(error, "Could not unblock."));
    }
  };

  return (
    <div className="surface-card p-6">
      <h2 className="text-xl font-black">Blocked members</h2>
      <ul className="mt-3 grid gap-2">
        {blocked.map((item) => (
          <li key={item.id} className="flex items-center justify-between">
            {item.name}
            <button type="button" className="small-action" onClick={() => unblock(item.id)}>
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DeleteAccount() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");

  const remove = async () => {
    try {
      await api.delete("/me", { data: { password } });
      navigate("/");
      logout();
      message.success("Your account was deleted.");
    } catch (error) {
      message.error(errorText(error, "Could not delete your account."));
    }
  };

  return (
    <div className="surface-card grid gap-3 border-red-200 p-6 dark:border-red-900">
      <h2 className="text-xl font-black">Delete account</h2>
      <p>This removes your gigs, messages and reviews. It cannot be undone.</p>
      <label className="field-label">
        Your password, to confirm
        <input
          type="password"
          autoComplete="current-password"
          className="field-input"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <Popconfirm
        title="Delete your account for good?"
        okText="Delete"
        okButtonProps={{ danger: true }}
        onConfirm={remove}
        disabled={!password}
      >
        <button type="button" disabled={!password} className="small-action text-red-700 disabled:opacity-50 dark:text-red-300">
          Delete my account
        </button>
      </Popconfirm>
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
        <>
        <VerifyNotice />
        {/* Separate columns, so a tall card does not leave a gap beside it. */}
        <div className="grid items-start gap-6 md:grid-cols-2">
          <div className="grid gap-6">
            <NameForm />
            <AboutForm />
          </div>
          <div className="grid gap-6">
            <PasswordForm />
            <EmailSettings />
            <BlockedList />
            <DeleteAccount />
          </div>
        </div>
        </>
      ) : (
        <SignInPrompt>Log in to manage your account.</SignInPrompt>
      )}
    </Page>
  );
}
