import type { Session, Subscription } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { removeDemoSession } from "@/data/legacy";

/** Пользователь, под которым работает приложение. */
export type AppUser = {
  id: string;
  email: string;
  /** Отображаемое имя из user_metadata.display_name, иначе почта. */
  name: string;
};

/** Отображаемое имя: без лишних пробелов, но с сохранением регистра. */
export function formatUserName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Преобразует пользователя Supabase в модель приложения. */
export function toAppUser(user: Session["user"] | null | undefined): AppUser | null {
  if (!user) return null;
  const email = user.email ?? "";
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName = typeof metadata.display_name === "string" ? metadata.display_name : "";

  return {
    id: user.id,
    email,
    name: formatUserName(rawName) || email,
  };
}

/** Читает текущую сессию (при PKCE обмен кода уже выполнен клиентом). */
export async function getCurrentUser(): Promise<AppUser | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return toAppUser(data.session?.user);
}

export type AuthEvent = "signedIn" | "signedOut" | "recovery" | "updated";

/** Подписка на изменения сессии: вход, выход, переход по ссылке восстановления. */
export function subscribeToAuthChanges(
  handler: (event: AuthEvent, user: AppUser | null) => void,
): () => void {
  const { data }: { data: { subscription: Subscription } } = supabase.auth.onAuthStateChange(
    (event, session) => {
      const user = toAppUser(session?.user);
      if (event === "PASSWORD_RECOVERY") {
        handler("recovery", user);
        return;
      }
      if (event === "SIGNED_OUT") {
        handler("signedOut", null);
        return;
      }
      if (event === "USER_UPDATED") {
        handler("updated", user);
        return;
      }
      handler(user ? "signedIn" : "signedOut", user);
    },
  );

  return () => data.subscription.unsubscribe();
}

/** Выход из аккаунта: серверная сессия и демо-ключ в localStorage очищаются. */
export async function signOutUser(): Promise<void> {
  removeDemoSession();
  await supabase.auth.signOut();
}

/** Параметры из адресной строки: и query, и hash — Supabase кладёт ошибки в оба места. */
export function readUrlAuthParams(): string {
  if (typeof window === "undefined") return "";
  const search = window.location.search;
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return search;
  return `${search}${search ? "&" : "?"}${hash}`;
}

/** Убирает служебные параметры ссылки из адресной строки. */
export function clearAuthParamsFromUrl(): void {
  if (typeof window === "undefined") return;
  if (window.location.search === "" && window.location.hash === "") return;
  window.history.replaceState({}, document.title, window.location.pathname);
}

/** Признак перехода по ссылке восстановления: `type=recovery` в query или hash. */
export function isRecoveryUrl(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(readUrlAuthParams()).get("type") === "recovery";
}
