import { useState } from "react";
import {
  type Session,
  buildUserKey,
  clearSession,
  formatUserName,
  loadSession,
  migrateLegacyData,
  saveSession,
} from "./auth";
import AuthScreen from "./components/AuthScreen";
import HabitApp from "./components/HabitApp";

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession());

  function handleLogin(name: string, password: string) {
    const key = buildUserKey(name, password);
    migrateLegacyData(key);
    const nextSession = { key, name: formatUserName(name) };
    saveSession(nextSession);
    setSession(nextSession);
  }

  function handleLogout() {
    clearSession();
    setSession(null);
  }

  if (!session) {
    return <AuthScreen onLogin={handleLogin} />;
  }

  return <HabitApp key={session.key} user={session} onLogout={handleLogout} />;
}
