import { useCallback, useEffect, useState } from "react";
import AuthScreen from "./components/AuthScreen";
import HabitApp from "./components/HabitApp";
import ResetPasswordScreen from "./components/ResetPasswordScreen";
import { mapUrlAuthError } from "./lib/auth-errors";
import {
  clearAuthParamsFromUrl,
  getCurrentUser,
  isRecoveryUrl,
  readUrlAuthParams,
  signOutUser,
  subscribeToAuthChanges,
  type AppUser,
} from "./lib/auth-session";
import { isSupabaseConfigured } from "./lib/supabase";

type NoticeKind = "error" | "info";

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(() => isRecoveryUrl());
  const [notice, setNotice] = useState<string | null>(() => mapUrlAuthError(readUrlAuthParams()));
  const [noticeKind, setNoticeKind] = useState<NoticeKind>("error");

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    let active = true;

    // Ошибка из ссылки (истёкший токен и т. п.) показывается один раз и убирается из адреса.
    if (mapUrlAuthError(readUrlAuthParams())) clearAuthParamsFromUrl();

    const unsubscribe = subscribeToAuthChanges((event, nextUser) => {
      if (!active) return;
      if (event === "recovery") {
        setRecovery(true);
        setLoading(false);
        return;
      }
      // Смена пароля на экране восстановления: остаёмся на нём до выхода из аккаунта.
      if (event === "updated") return;
      if (event === "signedOut") {
        setRecovery(false);
        setUser(null);
        setLoading(false);
        return;
      }
      setRecovery(false);
      setUser(nextUser);
      setLoading(false);
    });

    void getCurrentUser().then((current) => {
      if (!active) return;
      setUser(current);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleLogout = useCallback(() => {
    setNotice(null);
    void signOutUser();
  }, []);

  const handlePasswordResetDone = useCallback(() => {
    setRecovery(false);
    setNotice("Пароль обновлён. Войдите в аккаунт с новым паролем.");
    setNoticeKind("info");
    void signOutUser();
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <div className="app auth">
        <header className="app__header">
          <h1 className="app__title">Habity</h1>
        </header>
        <p className="auth__error" role="alert">
          Приложение не подключено к Supabase. Задайте переменные окружения VITE_SUPABASE_URL и
          VITE_SUPABASE_PUBLISHABLE_KEY и пересоберите проект.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="app auth">
        <header className="app__header">
          <h1 className="app__title">Habity</h1>
        </header>
        <p className="auth__hint" role="status">
          Проверяем вход…
        </p>
      </div>
    );
  }

  if (recovery) {
    return <ResetPasswordScreen onDone={handlePasswordResetDone} />;
  }

  if (!user) {
    return <AuthScreen notice={notice} noticeKind={noticeKind} />;
  }

  return <HabitApp key={user.id} user={user} onLogout={handleLogout} />;
}
