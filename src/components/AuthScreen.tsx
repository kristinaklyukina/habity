import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resendConfirmation, requestPasswordReset, signInWithEmail, signUpWithEmail } from "@/lib/auth-actions";

type Mode = "signin" | "signup" | "forgot";

type Props = {
  /** Сообщение от приложения: например, пароль обновлён или ссылка истекла. */
  notice?: string | null;
  noticeKind?: "error" | "info";
};

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const MIN_PASSWORD_LENGTH = 6;

export default function AuthScreen({ notice = null, noticeKind = "info" }: Props) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canResend, setCanResend] = useState(false);

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setInfo(null);
    setCanResend(false);
  }

  function validate(): string | null {
    if (!EMAIL_PATTERN.test(email.trim())) return "Введите электронную почту, например name@example.com.";
    if (mode === "forgot") return null;
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `Пароль слишком короткий: нужно минимум ${MIN_PASSWORD_LENGTH} символов.`;
    }
    if (mode === "signup" && displayName.trim() === "") return "Введите имя — оно показывается в приветствии.";
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setInfo(null);
    setCanResend(false);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setBusy(true);
    const trimmedEmail = email.trim();

    if (mode === "signin") {
      const result = await signInWithEmail(trimmedEmail, password);
      setBusy(false);
      if (result.ok) return;
      setError(result.message);
      setCanResend(result.message.includes("не подтверждена"));
      return;
    }

    if (mode === "signup") {
      const result = await signUpWithEmail(trimmedEmail, password, displayName.trim());
      setBusy(false);
      if (result.ok) {
        setInfo(result.message);
        setPassword("");
        return;
      }
      setError(result.message);
      return;
    }

    const result = await requestPasswordReset(trimmedEmail);
    setBusy(false);
    if (result.ok) {
      setInfo(result.message);
      return;
    }
    setError(result.message);
  }

  async function handleResend() {
    setBusy(true);
    const result = await resendConfirmation(email.trim());
    setBusy(false);
    if (result.ok) {
      setInfo(result.message);
      setError(null);
      setCanResend(false);
      return;
    }
    setError(result.message);
  }

  const shownNotice = error ?? info ?? notice;
  const shownNoticeKind = error || (notice && noticeKind === "error") ? "error" : "info";

  return (
    <div className="app auth">
      <header className="app__header">
        <h1 className="app__title">Habity</h1>
        <p className="app__date">
          Трекер привычек. Войдите в аккаунт — привычки и отметки хранятся в нём и доступны на любом
          устройстве.
        </p>
      </header>

      <form className="auth__form" onSubmit={handleSubmit} noValidate>
        <div className="auth__field">
          <label className="auth__label" htmlFor="auth-email">
            Электронная почта
          </label>
          <Input
            id="auth-email"
            className="add-form__input"
            type="email"
            value={email}
            autoFocus
            autoComplete="email"
            placeholder="name@example.com"
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        {mode === "signup" && (
          <div className="auth__field">
            <label className="auth__label" htmlFor="auth-name">
              Имя
            </label>
            <Input
              id="auth-name"
              className="add-form__input"
              type="text"
              value={displayName}
              maxLength={40}
              autoComplete="nickname"
              placeholder="Например, «Аня»"
              onChange={(event) => {
                setDisplayName(event.target.value);
                if (error) setError(null);
              }}
            />
          </div>
        )}

        {mode !== "forgot" && (
          <div className="auth__field">
            <label className="auth__label" htmlFor="auth-password">
              Пароль
            </label>
            <Input
              id="auth-password"
              className="add-form__input"
              type="password"
              value={password}
              maxLength={72}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder={`Минимум ${MIN_PASSWORD_LENGTH} символов`}
              aria-invalid={error ? true : undefined}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError(null);
              }}
            />
          </div>
        )}

        {shownNotice && (
          <p
            className={shownNoticeKind === "error" ? "auth__error" : "auth__hint"}
            role={shownNoticeKind === "error" ? "alert" : "status"}
          >
            {shownNotice}
          </p>
        )}

        {canResend && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="button button--secondary"
            disabled={busy}
            onClick={handleResend}
          >
            Отправить письмо с подтверждением ещё раз
          </Button>
        )}

        <Button
          variant="default"
          className="button button--primary auth__submit"
          type="submit"
          disabled={busy}
        >
          {mode === "signin" ? "Войти" : mode === "signup" ? "Создать аккаунт" : "Отправить письмо"}
        </Button>

        <div className="auth__hint">
          {mode === "signin" ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="button button--secondary"
                onClick={() => switchMode("signup")}
              >
                Зарегистрироваться
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="button button--secondary"
                onClick={() => switchMode("forgot")}
              >
                Забыли пароль?
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="button button--secondary"
              onClick={() => switchMode("signin")}
            >
              Назад ко входу
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
