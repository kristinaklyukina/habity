import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import App from "./App";
import { SESSION_KEY, buildUserKey } from "./auth";
import { storageKey } from "./storage";

async function loginAsAnna(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Имя"), "Аня");
  await user.type(screen.getByLabelText("Пароль"), "1234");
  await user.click(screen.getByRole("button", { name: "Войти" }));
}

async function addHabit(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(screen.getByRole("button", { name: "Привычки" }));
  await user.type(screen.getByLabelText("Название новой привычки"), title);
  await user.click(screen.getByRole("button", { name: "Добавить" }));
  await user.click(screen.getByRole("button", { name: "Сегодня" }));
}

describe("Экран входа", () => {
  it("показывает ошибку при пустых полях и не пускает дальше", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(
      await screen.findByText("Введите имя и пароль — оба поля обязательны."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Сегодня" })).not.toBeInTheDocument();
  });
});

describe("Основной пользовательский сценарий", () => {
  it("вход → добавление привычки → отметка выполнения", async () => {
    const user = userEvent.setup();
    render(<App />);

    await loginAsAnna(user);
    expect(await screen.findByRole("heading", { name: "Сегодня" })).toBeInTheDocument();

    await addHabit(user, "Прогулка");
    expect(screen.getByText("Прогулка")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Отметить «Прогулка»" }));

    expect(
      screen.getByRole("checkbox", { name: "Снять отметку «Прогулка»" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 из 6")).toBeInTheDocument();
  });
});

describe("Smoke-тест: сохранение после обновления страницы", () => {
  it("привычка и её отметка переживают перезагрузку", async () => {
    const user = userEvent.setup();
    const view = render(<App />);

    await loginAsAnna(user);
    await screen.findByRole("heading", { name: "Сегодня" });

    await addHabit(user, "Медитация");
    await user.click(screen.getByRole("checkbox", { name: "Отметить «Медитация»" }));
    expect(screen.getByText("1 из 6")).toBeInTheDocument();

    // Имитация перезагрузки страницы: размонтируем и монтируем приложение заново.
    // Данные и сессия должны остаться в localStorage.
    view.unmount();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Сегодня" })).toBeInTheDocument();
    expect(screen.getByText("Медитация")).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Снять отметку «Медитация»" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 из 6")).toBeInTheDocument();
  });
});

describe("Пограничные случаи", () => {
  it("дубликат привычки не добавляется", async () => {
    const user = userEvent.setup();
    render(<App />);

    await loginAsAnna(user);
    await screen.findByRole("heading", { name: "Сегодня" });

    await user.click(screen.getByRole("button", { name: "Привычки" }));
    await user.type(screen.getByLabelText("Название новой привычки"), "вода 2 ЛИТРА");
    await user.click(screen.getByRole("button", { name: "Добавить" }));

    expect(
      await screen.findByText("Такая привычка уже есть — в списке или в архиве."),
    ).toBeInTheDocument();
  });

  it("повреждённые сохранённые данные показывают уведомление о восстановлении", async () => {
    const key = buildUserKey("Аня", "1234");
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({ key, name: "Аня" }));
    window.localStorage.setItem(storageKey(key), "{ битый json");

    render(<App />);

    expect(
      await screen.findByText(/Сохранённые данные не удалось прочитать/),
    ).toBeInTheDocument();
  });
});
