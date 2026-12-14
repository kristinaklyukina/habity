import { expect, test } from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  expectTracker,
  openAuthScreen,
  readDeployedUrl,
  signIn,
  signOut,
} from "./helpers";

/**
 * Post-deploy smoke-тест для production-версии Habity.
 * Запускается через repository_dispatch после успешного деплоя на Vercel Production.
 *
 * Read-only: вход → проверка привычки → reload → выход.
 * Не создаёт, не изменяет и не удаляет данные.
 */
const DEPLOYED_URL = readDeployedUrl(process.env.E2E_BASE_URL);

test.describe("Habity: post-deploy smoke (read-only)", () => {
  test("вход, проверка привычки, reload и выход", async ({ page }) => {
    if (!DEPLOYED_URL) {
      test.skip(true, "E2E_BASE_URL не задан — задайте переменную окружения.");
      return;
    }

    try {
      // 1. Открытие экрана входа
      await openAuthScreen(page, DEPLOYED_URL);
      await expect(page.getByLabel("Электронная почта")).toBeVisible();
      await expect(page.getByLabel("Пароль")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Войти", exact: true }),
      ).toBeVisible();

      // 2. Вход в существующий подтверждённый аккаунт
      await signIn(page, EMAIL, PASSWORD);
      await expectTracker(page);

      // 3. Проверка: на главной есть хотя бы одна привычка
      //    (за ранее созданная в тестовом аккаунте).
      //    Неважно, отмечена привычка или нет — проверяем наличие checkbox.
      const firstHabitCheckbox = page.getByRole("checkbox", {
        name: /^(Отметить|Снять отметку) /,
      });
      await expect(firstHabitCheckbox).toBeVisible();

      // 4. Обновление страницы — привычка и отметки сохраняются
      await page.reload();
      await expectTracker(page);
      await expect(firstHabitCheckbox).toBeVisible();

      // 5. Выход — возврат на экран входа
      await signOut(page);

      // 6. Проверка: личные данные больше не отображаются
      await expect(page.getByRole("button", { name: "Войти", exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Сегодня" })).toHaveCount(0);
    } finally {
      // Гарантированный выход: если шаг 5 уже выполнился — signOut завершится без действия.
      // Если тест упал раньше — не скрываем первоначальную ошибку.
      try {
        await signOut(page);
      } catch {
        // Уже вышел или не смогли выйти — не маскируем основную ошибку теста
      }
    }
  });
});
