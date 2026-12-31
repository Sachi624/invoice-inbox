import { useState, type FormEvent } from "react";
import { api, messageOf, type User } from "./api";

export default function AuthPage({
  onLogin,
}: {
  onLogin: (user: User) => void;
}) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      onLogin(
        await api<User>(isNew ? "/auth/register" : "/auth/login", "POST", body),
      );
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <h1>{isNew ? "Create your account" : "Log in"}</h1>
        <form onSubmit={submit}>
          {isNew && (
            <label className="field">
              Your name
              <input
                className="input"
                name="name"
                autoComplete="name"
                placeholder="Full name"
                maxLength={80}
                required
              />
            </label>
          )}
          <label className="field">
            Email
            <input
              className="input"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              required
            />
          </label>
          <label className="field">
            Password
            <input
              className="input"
              name="password"
              type="password"
              minLength={8}
              placeholder={isNew ? "Choose a password" : "Your password"}
              autoComplete={isNew ? "new-password" : "current-password"}
              required
            />
            {isNew && <small>At least 8 characters</small>}
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary" disabled={busy}>
            {isNew ? "Create account" : "Log in"}
          </button>
        </form>
        <p className="auth-switch">
          {isNew ? "Already have an account?" : "New here?"}{" "}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setIsNew(!isNew);
              setError("");
            }}
          >
            {isNew ? "Log in" : "Create an account"}
          </button>
        </p>
      </div>
    </main>
  );
}
