import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  subscribeToAuthChanges: vi.fn(),
  signOutUser: vi.fn(),
  readUrlAuthParams: vi.fn(),
  clearAuthParamsFromUrl: vi.fn(),
  isRecoveryUrl: vi.fn(),
}));

vi.mock("./lib/auth-session", () => ({
  getCurrentUser: mocks.getCurrentUser,
  subscribeToAuthChanges: mocks.subscribeToAuthChanges,
  signOutUser: mocks.signOutUser,
  readUrlAuthParams: mocks.readUrlAuthParams,
  clearAuthParamsFromUrl: mocks.clearAuthParamsFromUrl,
  isRecoveryUrl: mocks.isRecoveryUrl,
}));

vi.mock("./components/HabitApp", () => ({
  default: ({ user }: { user: { name: string } }) => <p>{`трекер для ${user.name}`}</p>,
}));

import App from "./App";

type Handler = (event: string, user: unknown) => void;
let handler: Handler | null = null;

beforeEach(() => {
  handler = null;
  mocks.getCurrentUser.mockReset().mockResolvedValue(null);
  mocks.subscribeToAuthChanges.mockReset().mockImplementation((fn: Handler) => {
    handler = fn;
    return () => {};
  });
  mocks.signOutUser.mockReset().mockResolvedValue(undefined);
  mocks.readUrlAuthParams.mockReset().mockReturnValue("");
  mocks.clearAuthParamsFromUrl.mockReset();
  mocks.isRecoveryUrl.mockReset().mockReturnValue(false);
});

describe("App: выбор экрана по состоянию сессии", () => {
  it("без входа показывает экран авторизации", async () => {
    render(<App />);

    expect(await screen.findByRole("button", { name: "Войти" })).toBeInTheDocument();
  });

  it("с активной сессией показывает трекер привычек", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "u-1", email: "anya@example.com", name: "Аня" });

    render(<App />);

    expect(await screen.findByText("трекер для Аня")).toBeInTheDocument();
  });

  it("событие восстановления пароля показывает экран нового пароля", async () => {
    render(<App />);
    await screen.findByRole("button", { name: "Войти" });

    act(() => handler?.("recovery", null));

    expect(
      await screen.findByRole("button", { name: "Сохранить новый пароль" }),
    ).toBeInTheDocument();
  });

  it("выход возвращает на экран авторизации и не оставляет трекер", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "u-1", email: "anya@example.com", name: "Аня" });
    render(<App />);
    await screen.findByText("трекер для Аня");

    act(() => handler?.("signedOut", null));

    expect(await screen.findByRole("button", { name: "Войти" })).toBeInTheDocument();
    expect(screen.queryByText(/трекер для/)).not.toBeInTheDocument();
  });
});
