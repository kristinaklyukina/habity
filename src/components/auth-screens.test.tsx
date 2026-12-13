import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  resendConfirmation: vi.fn(),
  setNewPassword: vi.fn(),
}));

vi.mock("@/lib/auth-actions", () => ({
  signInWithEmail: mocks.signInWithEmail,
  signUpWithEmail: mocks.signUpWithEmail,
  requestPasswordReset: mocks.requestPasswordReset,
  resendConfirmation: mocks.resendConfirmation,
  setNewPassword: mocks.setNewPassword,
}));

import AuthScreen from "./AuthScreen";
import ResetPasswordScreen from "./ResetPasswordScreen";

beforeEach(() => {
  mocks.signInWithEmail.mockReset();
  mocks.signUpWithEmail.mockReset();
  mocks.requestPasswordReset.mockReset();
  mocks.resendConfirmation.mockReset().mockResolvedValue({ ok: true, message: "Письмо отправлено." });
  mocks.setNewPassword.mockReset();
});

describe("AuthScreen: вход", () => {
  it("требует корректную почту", async () => {
    const user = userEvent.setup();
    render(<AuthScreen />);

    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(
      await screen.findByText("Введите электронную почту, например name@example.com."),
    ).toBeInTheDocument();
    expect(mocks.signInWithEmail).not.toHaveBeenCalled();
  });

  it("требует пароль не короче 6 символов", async () => {
    const user = userEvent.setup();
    render(<AuthScreen />);

    await user.type(screen.getByLabelText("Электронная почта"), "anya@example.com");
    await user.type(screen.getByLabelText("Пароль"), "123");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText(/минимум 6 символов/)).toBeInTheDocument();
    expect(mocks.signInWithEmail).not.toHaveBeenCalled();
  });

  it("показывает ошибку неверного пароля", async () => {
    mocks.signInWithEmail.mockResolvedValue({ ok: false, message: "Неверная почта или пароль." });
    const user = userEvent.setup();
    render(<AuthScreen />);

    await user.type(screen.getByLabelText("Электронная почта"), "anya@example.com");
    await user.type(screen.getByLabelText("Пароль"), "wrongpass");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Неверная почта или пароль.")).toBeInTheDocument();
    expect(mocks.signInWithEmail).toHaveBeenCalledWith("anya@example.com", "wrongpass");
  });

  it("для неподтверждённой почты предлагает отправить письмо повторно", async () => {
    mocks.signInWithEmail.mockResolvedValue({
      ok: false,
      message: "Почта не подтверждена. Откройте письмо со ссылкой подтверждения.",
    });
    const user = userEvent.setup();
    render(<AuthScreen />);

    await user.type(screen.getByLabelText("Электронная почта"), "anya@example.com");
    await user.type(screen.getByLabelText("Пароль"), "secret1");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    await user.click(
      await screen.findByRole("button", { name: "Отправить письмо с подтверждением ещё раз" }),
    );

    expect(mocks.resendConfirmation).toHaveBeenCalledWith("anya@example.com");
  });
});

describe("AuthScreen: регистрация и восстановление", () => {
  it("регистрация передаёт почту, пароль и имя", async () => {
    mocks.signUpWithEmail.mockResolvedValue({ ok: true, message: "Проверьте почту." });
    const user = userEvent.setup();
    render(<AuthScreen />);

    await user.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
    await user.type(screen.getByLabelText("Имя"), "Аня");
    await user.type(screen.getByLabelText("Электронная почта"), "anya@example.com");
    await user.type(screen.getByLabelText("Пароль"), "secret1");
    await user.click(screen.getByRole("button", { name: "Создать аккаунт" }));

    expect(mocks.signUpWithEmail).toHaveBeenCalledWith("anya@example.com", "secret1", "Аня");
  });

  it("восстановление пароля отправляет письмо на введённую почту", async () => {
    mocks.requestPasswordReset.mockResolvedValue({ ok: true, message: "Письмо отправлено." });
    const user = userEvent.setup();
    render(<AuthScreen />);

    await user.click(screen.getByRole("button", { name: "Забыли пароль?" }));
    await user.type(screen.getByLabelText("Электронная почта"), "anya@example.com");
    await user.click(screen.getByRole("button", { name: "Отправить письмо" }));

    expect(mocks.requestPasswordReset).toHaveBeenCalledWith("anya@example.com");
  });
});

describe("ResetPasswordScreen", () => {
  it("не принимает несовпадающие пароли", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordScreen onDone={() => {}} />);

    await user.type(screen.getByLabelText("Новый пароль"), "secret1");
    await user.type(screen.getByLabelText("Повторите пароль"), "secret2");
    await user.click(screen.getByRole("button", { name: "Сохранить новый пароль" }));

    expect(
      await screen.findByText("Пароли не совпадают. Введите одинаковый пароль в оба поля."),
    ).toBeInTheDocument();
    expect(mocks.setNewPassword).not.toHaveBeenCalled();
  });

  it("при успехе сообщает приложению о завершении", async () => {
    mocks.setNewPassword.mockResolvedValue({ ok: true, message: "Пароль обновлён." });
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(<ResetPasswordScreen onDone={onDone} />);

    await user.type(screen.getByLabelText("Новый пароль"), "secret1");
    await user.type(screen.getByLabelText("Повторите пароль"), "secret1");
    await user.click(screen.getByRole("button", { name: "Сохранить новый пароль" }));

    expect(mocks.setNewPassword).toHaveBeenCalledWith("secret1");
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
