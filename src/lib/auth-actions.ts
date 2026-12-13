import { supabase } from "@/lib/supabase";
import { mapAuthError } from "./auth-errors";

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

const SIGNUP_OK = "Проверьте почту: мы отправили письмо со ссылкой подтверждения.";
const SIGNIN_OK = "Вы вошли в аккаунт.";
const RESET_OK =
  "Если такая почта зарегистрирована, мы отправили письмо со ссылкой для смены пароля.";
const RESEND_OK = "Письмо с подтверждением отправлено повторно.";
const PASSWORD_OK = "Пароль обновлён. Войдите с новым паролем.";

function currentOrigin(): string {
  return typeof window === "undefined" ? "" : window.location.origin;
}

/** Регистрация по почте и паролю с сохранением имени в user_metadata. */
export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<ActionResult> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName },
      emailRedirectTo: currentOrigin(),
    },
  });
  if (error) return { ok: false, message: mapAuthError(error, "signup") };

  // При включённом подтверждении почты сервер не создаёт сессию: нужно письмо.
  if (!data.session) return { ok: true, message: SIGNUP_OK };
  return { ok: true, message: "Аккаунт создан." };
}

/** Вход по почте и паролю. */
export async function signInWithEmail(email: string, password: string): Promise<ActionResult> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: mapAuthError(error, "signin") };
  return { ok: true, message: SIGNIN_OK };
}

/** Письмо со ссылкой восстановления пароля. */
export async function requestPasswordReset(email: string): Promise<ActionResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: currentOrigin(),
  });
  if (error) return { ok: false, message: mapAuthError(error, "reset") };
  return { ok: true, message: RESET_OK };
}

/** Повторная отправка письма с подтверждением почты. */
export async function resendConfirmation(email: string): Promise<ActionResult> {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: currentOrigin() },
  });
  if (error) return { ok: false, message: mapAuthError(error, "resend") };
  return { ok: true, message: RESEND_OK };
}

/** Новый пароль после перехода по ссылке восстановления. */
export async function setNewPassword(password: string): Promise<ActionResult> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: mapAuthError(error, "update") };
  return { ok: true, message: PASSWORD_OK };
}
