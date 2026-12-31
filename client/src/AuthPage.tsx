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
      <h1>Invoice Inbox</h1>
      <form onSubmit={submit}>
        {isNew && (
          <label>
            Your name
            <input name="name" autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            autoComplete={isNew ? "new-password" : "current-password"}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {isNew ? "Create account" : "Log in"}
        </button>
      </form>
      <button
        onClick={() => {
          setIsNew(!isNew);
          setError("");
        }}
      >
        {isNew ? "I already have an account" : "Create a new account"}
      </button>
    </main>
  );
}
