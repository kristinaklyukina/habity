import { expect, test } from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  expectTracker,
  openAuthScreen,
  requireWriteTest,
  signIn,
  skipWithoutCredentials,
} from "./helpers";

/**
 * Smoke-тест Habity: реальный вход в Supabase Auth, добавление привычки,
 * отметка, сохранение после перезагрузки и выход.
 * Адрес берётся из E2E_BASE_URL (по умолчанию — локальный preview).
 *
 * Read-only тесты (ошибка входа) работают без E2E_ALLOW_WRITES.
 * Пишущие тесты (создание/удаление данных) требуют E2E_ALLOW_WRITES=1.
 */
test.describe("Habity: основной сценарий", () => {
  test("неверный пароль показывает понятную ошибку", async ({ page }) => {
    skipWithoutCredentials();

    await openAuthScreen(page);
    await signIn(page, EMAIL, "заведомо-неверный-пароль-123");

    await expect(page.getByText("Неверная почта или пароль.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Сегодня" })).toHaveCount(0);
  });

  test("вход, добавление привычки и сохранение после обновления", async ({ page }) => {
    requireWriteTest();

    await openAuthScreen(page);
    await signIn(page, EMAIL, PASSWORD);
    await expectTracker(page);

    const title = `E2E ${Date.now()}`;
    await page.getByRole("button", { name: "Привычки", exact: true }).click();
    await page.getByLabel("Название новой привычки").fill(title);
    await page.getByRole("button", { name: "Добавить", exact: true }).click();
    await page.getByRole("button", { name: "Сегодня", exact: true }).click();

    await page.getByRole("checkbox", { name: `Отметить «${title}»`, exact: true }).click();
    await expect(
      page.getByRole("checkbox", { name: `Снять отметку «${title}»`, exact: true }),
    ).toBeVisible();

    // Данные хранятся на сервере: после перезагрузки привычка и отметка на месте.
    await page.reload();
    await expectTracker(page);
    await expect(
      page.getByRole("checkbox", { name: `Снять отметку «${title}»`, exact: true }),
    ).toBeVisible();
  });

  test("выход возвращает к экрану входа и не показывает прежние данные", async ({ page }) => {
    requireWriteTest();

    await openAuthScreen(page);
    await signIn(page, EMAIL, PASSWORD);
    await expectTracker(page);

    await page.getByRole("button", { name: "Привычки", exact: true }).click();
    await page.getByRole("button", { name: "Выйти", exact: true }).click();

    await expect(page.getByRole("button", { name: "Войти", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Сегодня" })).toHaveCount(0);
  });
});
