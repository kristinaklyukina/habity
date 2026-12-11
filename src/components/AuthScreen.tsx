import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  onLogin: (name: string, password: string) => void;
};

export default function AuthScreen({ onLogin }: Props) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "" || password === "") {
      setError("Введите имя и пароль — оба поля обязательны.");
      return;
    }
    onLogin(name, password);
  }

  return (
    <div className="app auth">
      <header className="app__header">
        <h1 className="app__title">Habity</h1>
        <p className="app__date">Трекер привычек. Войдите, чтобы продолжить. Данные хранятся в этом браузере.</p>
      </header>

      <form className="auth__form" onSubmit={handleSubmit} noValidate>
        <div className="auth__field">
          <label className="auth__label" htmlFor="auth-name">
            Имя
          </label>
          <Input
            id="auth-name"
            className="add-form__input"
            type="text"
            value={name}
            maxLength={40}
            autoFocus
            autoComplete="username"
            placeholder="Например, «Аня»"
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        <div className="auth__field">
          <label className="auth__label" htmlFor="auth-password">
            Пароль
          </label>
          <Input
            id="auth-password"
            className="add-form__input"
            type="password"
            value={password}
            maxLength={60}
            autoComplete="current-password"
            placeholder="Любой пароль"
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        {error && (
          <p className="auth__error" role="alert">
            {error}
          </p>
        )}

        <Button variant="default" className="button button--primary auth__submit" type="submit">
          Войти
        </Button>

        <p className="auth__hint">Демо-вход: подойдут любые имя и пароль.</p>
      </form>
    </div>
  );
}
