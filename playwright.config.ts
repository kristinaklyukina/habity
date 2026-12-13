import { defineConfig, devices } from "@playwright/test";

const LOCAL_PREVIEW_URL = "http://127.0.0.1:4173";
/** Базовый адрес можно переопределить: локальный preview или опубликованная версия. */
const BASE_URL = process.env.E2E_BASE_URL ?? LOCAL_PREVIEW_URL;

/** Локальный preview нужен только когда тесты идут против стандартного адреса. */
function isLocalPreview(value: string): boolean {
  try {
    const url = new URL(value);
    return ["127.0.0.1", "localhost"].includes(url.hostname) && url.port === "4173";
  } catch {
    return false;
  }
}

const START_PREVIEW = !process.env.E2E_BASE_URL || isLocalPreview(BASE_URL);

if (process.env.CI && (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD)) {
  throw new Error(
    "Для E2E в CI задайте E2E_EMAIL и E2E_PASSWORD — подтверждённый тестовый аккаунт Supabase.",
  );
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  webServer: START_PREVIEW
    ? {
        command: "npm run build && npm run preview",
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      }
    : undefined,
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
