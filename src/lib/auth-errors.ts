export type AuthContext = "signin" | "signup" | "reset" | "update" | "resend";

const WRONG_CREDENTIALS = "Неверная почта или пароль.";
const EMAIL_NOT_CONFIRMED =
  "Почта не подтверждена. Откройте письмо со ссылкой подтверждения или запросите его повторно.";
const ALREADY_REGISTERED = "Такая почта уже зарегистрирована. Войдите или восстановите пароль.";
const WEAK_PASSWORD = "Пароль слишком короткий: нужно минимум 6 символов.";
const RATE_LIMIT = "Слишком много писем за короткое время. Подождите несколько минут и попробуйте снова.";
const EXPIRED_LINK = "Ссылка недействительна или истекла. Запросите новое письмо.";
const DIFFERENT_BROWSER =
  "Ссылка открыта в другом браузере или вкладке. Запросите новое письмо и откройте ссылку в том же браузере.";
const SAME_PASSWORD = "Новый пароль совпадает со старым. Придумайте другой пароль.";
const INVALID_EMAIL = "Проверьте адрес почты: он выглядит некорректно.";
const NETWORK = "Нет связи с сервером. Проверьте интернет и попробуйте снова.";
const UNKNOWN = "Не удалось выполнить действие. Попробуйте ещё раз.";

/** Ошибки Supabase Auth превращаются в понятные пользователю сообщения. */
export function mapAuthError(error: unknown, context: AuthContext = "signin"): string {
  if (!error) return UNKNOWN;

  const source = error as { message?: unknown; code?: unknown; status?: unknown };
  const rawMessage = typeof source.message === "string" ? source.message : String(error);
  const code = typeof source.code === "string" ? source.code : "";
  const message = rawMessage.toLowerCase();

  if (message === "" && !code) return UNKNOWN;

  if (code === "invalid_credentials" || /invalid login credentials/.test(message)) {
    return WRONG_CREDENTIALS;
  }
  if (code === "email_not_confirmed" || /email not confirmed/.test(message)) {
    return EMAIL_NOT_CONFIRMED;
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    /user already registered|already been registered/.test(message)
  ) {
    return context === "signup" ? ALREADY_REGISTERED : "Проверьте данные и попробуйте снова.";
  }
  if (code === "weak_password" || /password should be at least|weak password/.test(message)) {
    return WEAK_PASSWORD;
  }
  if (code === "same_password" || /different from the old password/.test(message)) {
    return SAME_PASSWORD;
  }
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    source.status === 429 ||
    /rate limit|for security purposes|too many requests/.test(message)
  ) {
    return RATE_LIMIT;
  }
  if (code === "otp_expired" || /link is invalid or has expired|token has expired|expired/.test(message)) {
    return EXPIRED_LINK;
  }
  if (/code verifier|pkce/.test(message)) {
    return DIFFERENT_BROWSER;
  }
  if (code === "email_address_invalid" || /invalid email|unable to validate email/.test(message)) {
    return INVALID_EMAIL;
  }
  if (/failed to fetch|networkerror|load failed|timeout/.test(message)) {
    return NETWORK;
  }

  return UNKNOWN;
}

/** Ошибка из адресной строки после перехода по письму (например, истёкшая ссылка). */
export function mapUrlAuthError(search: string): string | null {
  const params = new URLSearchParams(search);
  const errorCode = params.get("error_code") ?? "";
  const error = params.get("error") ?? "";
  const description = params.get("error_description") ?? "";

  if (!errorCode && !error) return null;
  if (errorCode === "otp_expired" || /expired|invalid/i.test(description)) return EXPIRED_LINK;
  if (error === "access_denied") return EXPIRED_LINK;
  return mapAuthError({ message: description || error }, "signin");
}
