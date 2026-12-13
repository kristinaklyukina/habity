import { expect, test } from "@playwright/test";
import { openAuthScreen } from "./helpers";

/**
 * Read-only smoke-тест: проверяет, что приложение загружается и показывает
 * экран авторизации. Не требует аккаунта, не обращается к Supabase,
 * не создаёт и не изменяет данные.
 *
 * Этот тест запускается в CI для проверки доступности приложения.
 */
test.describe("Habity: проверка UI без авторизации", () => {
  test("отображается экран входа с полями и кнопкой", async ({ page }) => {
    await openAuthScreen(page);

    // Проверяем, что форма входа полностью отображается
    await expect(
      page.getByLabel("Электронная почта"),
    ).toBeVisible();
    await expect(
      page.getByLabel("Пароль"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Войти", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Зарегистрироваться", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Забыли пароль?", exact: true }),
    ).toBeVisible();
  });

  test("отображается кнопка регистрации", async ({ page }) => {
    await openAuthScreen(page);

    await expect(
      page.getByRole("button", { name: "Зарегистрироваться", exact: true }),
    ).toBeVisible();
  });

  test("отображается ссылка восстановления пароля", async ({ page }) => {
    await openAuthScreen(page);

    await expect(
      page.getByRole("button", { name: "Забыли пароль?", exact: true }),
    ).toBeVisible();
  });
});
