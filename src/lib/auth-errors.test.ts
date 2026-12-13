import { describe, expect, it } from "vitest";
import { mapAuthError, mapUrlAuthError } from "./auth-errors";

describe("mapAuthError: понятные русские сообщения", () => {
  it("неверная почта или пароль", () => {
    expect(mapAuthError({ message: "Invalid login credentials" }, "signin")).toBe(
      "Неверная почта или пароль.",
    );
  });

  it("почта не подтверждена", () => {
    expect(mapAuthError({ code: "email_not_confirmed" }, "signin")).toContain("Почта не подтверждена");
  });

  it("почта уже зарегистрирована", () => {
    expect(mapAuthError({ code: "user_already_exists" }, "signup")).toContain("уже зарегистрирована");
  });

  it("слишком короткий пароль", () => {
    expect(mapAuthError({ code: "weak_password" }, "signup")).toContain("минимум 6 символов");
  });

  it("превышен лимит писем (429)", () => {
    expect(mapAuthError({ status: 429 }, "reset")).toContain("Слишком много писем");
  });

  it("истёкшая ссылка", () => {
    expect(mapAuthError({ code: "otp_expired" }, "update")).toContain("Ссылка недействительна");
  });

  it("ссылка открыта в другом браузере (PKCE)", () => {
    expect(mapAuthError({ message: "PKCE code verifier not found" }, "update")).toContain(
      "другом браузере",
    );
  });

  it("нет связи с сервером", () => {
    expect(mapAuthError({ message: "Failed to fetch" }, "signin")).toContain("Нет связи с сервером");
  });

  it("неизвестная ошибка даёт общий текст", () => {
    expect(mapAuthError({ message: "нечто непонятное" })).toBe(
      "Не удалось выполнить действие. Попробуйте ещё раз.",
    );
  });

  it("пустая ошибка даёт общий текст", () => {
    expect(mapAuthError(null)).toBe("Не удалось выполнить действие. Попробуйте ещё раз.");
  });
});

describe("mapUrlAuthError: ошибки из адресной строки", () => {
  it("без параметров сообщения нет", () => {
    expect(mapUrlAuthError("")).toBeNull();
  });

  it("истёкший переход по ссылке", () => {
    expect(mapUrlAuthError("?error=access_denied&error_code=otp_expired")).toContain(
      "Ссылка недействительна",
    );
  });
});
