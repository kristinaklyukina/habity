import { expect, test, type Page } from "@playwright/test";

/**
 * Готовый подтверждённый аккаунт задаётся переменными окружения: письма в
 * автотестах не читаются, service_role в CI не передаётся.
 */
export const EMAIL = process.env.E2E_EMAIL ?? "";
export const PASSWORD = process.env.E2E_PASSWORD ?? "";

export const CREDENTIALS_HINT =
  "Задайте E2E_EMAIL и E2E_PASSWORD — подтверждённый аккаунт из Supabase Dashboard.";

export const WRITES_HINT =
  "Пишущие E2E отключены. Задайте E2E_ALLOW_WRITES=1 только для отдельного тестового аккаунта.";

/** Локально явно пропускает сценарии без аккаунта. */
export function skipWithoutCredentials(): void {
  if (EMAIL && PASSWORD) return;
  test.skip(true, CREDENTIALS_HINT);
}

/** Защита от случайного создания данных: включается только явным флагом. */
export function skipUnlessWritesAllowed(): void {
  if (process.env.E2E_ALLOW_WRITES === "1") return;
  test.skip(true, WRITES_HINT);
}

/** Пишущий сценарий требует и аккаунт, и явное разрешение на запись. */
export function requireWriteTest(): void {
  skipWithoutCredentials();
  skipUnlessWritesAllowed();
}

/**
 * Принимает только явно заданный внешний https-URL.
 * Локальные адреса и http отклоняются, чтобы deployed-тест не пошёл на preview.
 */
export function readDeployedUrl(value: string | undefined): string | null {
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("DEPLOYED_URL должен быть корректным URL.");
  }

  if (url.protocol !== "https:") {
    throw new Error("DEPLOYED_URL должен использовать https://.");
  }

  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "::1" ||
    host === "[::1]" ||
    host === "0.0.0.0" ||
    host.startsWith("127.")
  ) {
    throw new Error("DEPLOYED_URL не должен указывать на локальный сервер.");
  }

  return url.toString();
}

/** Открывает приложение и ждёт экран входа. */
export async function openAuthScreen(page: Page, baseUrl?: string): Promise<void> {
  await page.goto(baseUrl ?? "/", { waitUntil: "domcontentloaded" });
  // Ждём монтирования React — контейнер появляется только после рендера AuthScreen.
  await page.waitForSelector(".app.auth", { state: "visible", timeout: 30_000 });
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

/** Выход из аккаунта: кликает «Привычки» → «Выйти», ждёт экран входа. Безопасно, если уже вышел. */
export async function signOut(page: Page): Promise<void> {
  // Проверяем, на экране ли уже форма входа
  const signInButton = page.getByRole("button", { name: "Войти", exact: true });
  const isOnAuthScreen = await signInButton.isVisible().catch(() => false);

  if (isOnAuthScreen) {
    // Уже на экране входа — ничего не делаем
    return;
  }

  // Пользователь авторизован — выполняем выход
  // Явно ждём видимости кнопки «Привычки» с разумным таймаутом,
  // чтобы не ждать 60 секунд при недоступном элементе.
  const habitsButton = page.getByRole("button", { name: "Привычки", exact: true });
  await habitsButton.waitFor({ state: "visible", timeout: 10_000 });
  await habitsButton.click();
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  // Ждём, пока кнопка «Войти» станет видимой — это гарантирует, что переход завершён
  await expect(page.getByRole("button", { name: "Войти", exact: true })).toBeVisible();
}
