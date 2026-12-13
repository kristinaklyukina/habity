import { expect, test, type Page } from "@playwright/test";

/**
 * Готовый подтверждённый аккаунт задаётся переменными окружения: письма в
 * автотестах не читаются, service_role в CI не передаётся.
 */
export const EMAIL = process.env.E2E_EMAIL ?? "";
export const PASSWORD = process.env.E2E_PASSWORD ?? "";

export const CREDENTIALS_HINT =
  "Задайте E2E_EMAIL и E2E_PASSWORD — подтверждённый аккаунт из Supabase Dashboard.";

/** Локально явно пропускает сценарии без аккаунта; в CI конфиг падает раньше. */
export function skipWithoutCredentials(): void {
  if (EMAIL && PASSWORD) return;
  test.skip(true, CREDENTIALS_HINT);
}

/** Открывает приложение и ждёт экран входа. */
export async function openAuthScreen(page: Page, baseUrl?: string): Promise<void> {
  await page.goto(baseUrl ?? "/");
  await expect(page.getByRole("button", { name: "Войти" })).toBeVisible();
}

/** Вход по почте и паролю. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.getByLabel("Электронная почта").fill(email);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
}

/** Проверяет, что открылась главный экран трекера. */
export async function expectTracker(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { name: "Сегодня" })).toBeVisible();
}
