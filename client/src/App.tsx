import { useEffect, useState } from "react";
import { api, type User } from "./api";
import AuthPage from "./AuthPage";
import Inbox from "./Inbox";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    await api("/auth/logout", "POST");
    setUser(null);
  }

  if (loading) return <p className="quiet loading">Loading...</p>;
  if (!user) return <AuthPage onLogin={setUser} />;
  return <Inbox user={user} onLogout={logout} />;
}
