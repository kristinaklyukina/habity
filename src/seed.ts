import { createUuid } from "./lib/ids";
import { shiftISO, todayISO } from "./streaks";
import type { Habit, Store } from "./types";

type SeedSpec = {
  title: string;
  /** дни относительно сегодня: -1 — вчера, 0 — сегодня */
  days: number[];
};

/**
 * Демо-история за 7 дней. Разрывы специально разные, чтобы серия и рекорд
 * отличались: так на первом экране видно, что считается именно непрерывный ряд.
 * Эта история появляется только по кнопке «Сбросить демо-данные».
 */
const SEED_SPECS: SeedSpec[] = [
  { title: "Сон 8 часов", days: [-1, -2, -3, -4, -5, -6] },
  { title: "Вода 2 литра", days: [-1, -2, -4, -5] },
  { title: "Зарядка 15 минут", days: [-1, -3, -5] },
  { title: "Учёба 1 час", days: [-1, -2, -3] },
  { title: "Час без телефона", days: [-2, -4, -6] },
];

function createSeedHabits(): Habit[] {
  const createdAt = new Date().toISOString();

  return SEED_SPECS.map((spec) => ({
    id: createUuid(),
    title: spec.title,
    createdAt,
  }));
}

/** Первый запуск: те же 5 привычек, но без истории — у всех «без серии». */
export function createInitialStore(): Store {
  const habits = createSeedHabits();
  const checkins: Record<string, string[]> = {};

  for (const habit of habits) {
    checkins[habit.id] = [];
  }

  return { version: 1, habits, checkins };
}

/** Демо-набор с историей за 7 дней — для кнопки сброса и проверок. */
export function createSeedStore(): Store {
  const today = todayISO();
  const habits = createSeedHabits();

  const checkins: Record<string, string[]> = {};
  habits.forEach((habit, index) => {
    checkins[habit.id] = SEED_SPECS[index].days
      .map((offset) => shiftISO(today, offset))
      .sort();
  });

  return { version: 1, habits, checkins };
}
