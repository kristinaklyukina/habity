import { expect, test } from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  expectTracker,
  openAuthScreen,
  readDeployedUrl,
  requireWriteTest,
  signIn,
  skipWithoutCredentials,
} from "./helpers";

/**
 * Опубликованная версия Habity на Vercel.
 * Адрес должен быть задан явно через DEPLOYED_URL — только https, только внешний хост.
 */
const DEPLOYED_URL = readDeployedUrl(process.env.DEPLOYED_URL);

/**
 * Проверка опубликованной версии по HTTPS: ошибка входа и основной сценарий
 * выполняются против реального адреса, а не локальной сборки.
 *
 * Read-only тесты работают без E2E_ALLOW_WRITES.
 * Пишущие тесты требуют E2E_ALLOW_WRITES=1.
 */
test.describe("Habity: опубликованная версия", () => {
  test("страница открывается по HTTPS и показывает форму входа", async ({ page }) => {
    if (!DEPLOYED_URL) {
      test.skip(true, "DEPLOYED_URL не задан — задайте переменную окружения.");
      return;
    }

    await openAuthScreen(page, DEPLOYED_URL);

    await expect(page.getByLabel("Электронная почта")).toBeVisible();
    await expect(page.getByRole("button", { name: "Войти", exact: true })).toBeVisible();
  });

  test("неверный пароль показывает понятную ошибку", async ({ page }) => {
    skipWithoutCredentials();

    if (!DEPLOYED_URL) {
      test.skip(true, "DEPLOYED_URL не задан — задайте переменную окружения.");
      return;
    }

    await openAuthScreen(page, DEPLOYED_URL);
    await signIn(page, EMAIL, "заведомо-неверный-пароль-123");

    await expect(page.getByText("Неверная почта или пароль.")).toBeVisible();
  });

  test("вход и отметка привычки работают на боевом адресе", async ({ page }) => {
    requireWriteTest();

    if (!DEPLOYED_URL) {
      test.skip(true, "DEPLOYED_URL не задан — задайте переменную окружения.");
      return;
    }

    await openAuthScreen(page, DEPLOYED_URL);
    await signIn(page, EMAIL, PASSWORD);
    await expectTracker(page);

    const title = `E2E ${Date.now()}`;
    await page.getByRole("button", { name: "Привычки", exact: true }).click();
    await page.getByLabel("Название новой привычки").fill(title);
    await page.getByRole("button", { name: "Добавить", exact: true }).click();
    await page.getByRole("button", { name: "Сегодня", exact: true }).click();

    await page.getByRole("checkbox", { name: `Отметить «${title}»`, exact: true }).click();
    await page.reload();
    await expectTracker(page);
    await expect(
      page.getByRole("checkbox", { name: `Снять отметку «${title}»`, exact: true }),
    ).toBeVisible();
  });
});
