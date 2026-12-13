import { expect, test } from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  expectTracker,
  openAuthScreen,
  signIn,
  skipWithoutCredentials,
} from "./helpers";

/** Опубликованная версия Habity на Vercel. */
const DEPLOYED_URL =
  process.env.DEPLOYED_URL ?? process.env.E2E_BASE_URL ?? "https://habity-sigma.vercel.app";

/**
 * Проверка опубликованной версии по HTTPS: ошибка входа и основной сценарий
 * выполняются против реального адреса, а не локальной сборки.
 */
test.describe("Habity: опубликованная версия", () => {
  test("страница открывается по HTTPS и показывает форму входа", async ({ page }) => {
    await expect(DEPLOYED_URL.startsWith("https://")).toBe(true);

    await openAuthScreen(page, DEPLOYED_URL);

    await expect(page.getByLabel("Электронная почта")).toBeVisible();
    await expect(page.getByRole("button", { name: "Войти", exact: true })).toBeVisible();
  });

  test("неверный пароль показывает понятную ошибку", async ({ page }) => {
    skipWithoutCredentials();

    await openAuthScreen(page, DEPLOYED_URL);
    await signIn(page, EMAIL, "заведомо-неверный-пароль-123");

    await expect(page.getByText("Неверная почта или пароль.")).toBeVisible();
  });

  test("вход и отметка привычки работают на боевом адресе", async ({ page }) => {
    skipWithoutCredentials();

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
