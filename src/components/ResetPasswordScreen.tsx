import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setNewPassword } from "@/lib/auth-actions";

type Props = {
  /** Вызывается после успешной смены пароля: приложение уводит пользователя ко входу. */
  onDone: () => void;
};

const MIN_PASSWORD_LENGTH = 6;

/** Экран установки нового пароля после перехода по ссылке из письма. */
export default function ResetPasswordScreen({ onDone }: Props) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Пароль слишком короткий: нужно минимум ${MIN_PASSWORD_LENGTH} символов.`);
      return;
    }
    if (password !== confirmation) {
      setError("Пароли не совпадают. Введите одинаковый пароль в оба поля.");
      return;
    }

    setError(null);
    setBusy(true);
    const result = await setNewPassword(password);
    setBusy(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }
    onDone();
  }

  return (
    <div className="app auth">
      <header className="app__header">
        <h1 className="app__title">Habity</h1>
        <p className="app__date">Установите новый пароль для входа в аккаунт.</p>
      </header>

      <form className="auth__form" onSubmit={handleSubmit} noValidate>
        <div className="auth__field">
          <label className="auth__label" htmlFor="reset-password">
            Новый пароль
          </label>
          <Input
            id="reset-password"
            className="add-form__input"
            type="password"
            value={password}
            maxLength={72}
            autoFocus
            autoComplete="new-password"
            placeholder={`Минимум ${MIN_PASSWORD_LENGTH} символов`}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        <div className="auth__field">
          <label className="auth__label" htmlFor="reset-password-confirmation">
            Повторите пароль
          </label>
          <Input
            id="reset-password-confirmation"
            className="add-form__input"
            type="password"
            value={confirmation}
            maxLength={72}
            autoComplete="new-password"
            placeholder="Ещё раз"
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setConfirmation(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        {error && (
          <p className="auth__error" role="alert">
            {error}
          </p>
        )}

        <Button
          variant="default"
          className="button button--primary auth__submit"
          type="submit"
          disabled={busy}
        >
          Сохранить новый пароль
        </Button>
      </form>
    </div>
  );
}
