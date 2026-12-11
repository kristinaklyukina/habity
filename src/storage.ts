import { createInitialStore } from "./seed";
import { isValidISODate } from "./streaks";
import type { DeletedHabit, Habit, Store } from "./types";

/** Старый общий ключ: использовался до появления авторизации, данные переносятся первому вошедшему. */
export const LEGACY_STORAGE_KEY = "habit-tracker.v1";

/** Ключ хранилища конкретного пользователя: у каждого свой набор данных. */
export function storageKey(userKey: string): string {
  return `${LEGACY_STORAGE_KEY}.${userKey}`;
}

/** Названия сравниваем без учёта регистра и лишних пробелов. */
function titleKey(title: string): string {
  return title.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru-RU");
}

function hasDuplicateTitle(store: Store, title: string): boolean {
  const key = titleKey(title);
  if (key === "") return false;
  return store.habits.some((habit) => titleKey(habit.title) === key);
}

function normalizeHabit(value: unknown): Habit | null {
  if (!value || typeof value !== "object") return null;
  const habit = value as Record<string, unknown>;
  if (typeof habit.id !== "string" || habit.id === "") return null;
  if (typeof habit.title !== "string" || habit.title.trim() === "") return null;
  const createdAt =
    typeof habit.createdAt === "string" ? habit.createdAt : new Date().toISOString();
  const archivedAt = typeof habit.archivedAt === "string" ? habit.archivedAt : undefined;

  return { id: habit.id, title: habit.title, createdAt, archivedAt };
}

function normalize(value: unknown): Store | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1) return null;
  if (!Array.isArray(raw.habits)) return null;

  const habits: Habit[] = [];
  for (const item of raw.habits) {
    const habit = normalizeHabit(item);
    if (!habit) return null;
    habits.push(habit);
  }

  const checkins: Record<string, string[]> = {};
  const rawCheckins = raw.checkins;
  if (rawCheckins && typeof rawCheckins === "object") {
    for (const [habitId, dates] of Object.entries(rawCheckins as Record<string, unknown>)) {
      if (!Array.isArray(dates)) return null;
      checkins[habitId] = dates
        .filter(isValidISODate)
        .filter((iso, index, all) => all.indexOf(iso) === index)
        .sort();
    }
  }
  for (const habit of habits) {
    if (!checkins[habit.id]) checkins[habit.id] = [];
  }

  return { version: 1, habits, checkins };
}

/** Результат чтения: store + признак того, что данные пришлось заменить чистым набором. */
export type LoadStoreResult = {
  store: Store;
  recovered: boolean;
};

/** Читает состояние пользователя и сообщает, было ли повреждено сохранение. */
export function loadStoreResult(userKey: string): LoadStoreResult {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { store: createInitialStore(), recovered: false };
    }
    const raw = window.localStorage.getItem(storageKey(userKey));
    if (!raw) return { store: createInitialStore(), recovered: false };

    const normalized = normalize(JSON.parse(raw));
    if (!normalized) return { store: createInitialStore(), recovered: true };
    return { store: normalized, recovered: false };
  } catch {
    return { store: createInitialStore(), recovered: true };
  }
}

/** Причина, по которой запись не удалась. */
export type SaveFailureReason = "quota" | "unavailable";

/** Результат записи: успех либо причина отказа браузера. */
export type SaveResult = { ok: true } | { ok: false; reason: SaveFailureReason };

/** Переполнение хранилища отличается от запрета записи, чтобы сообщение было точным. */
function isQuotaError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22)
  );
}

/**
 * Сохраняет состояние. При отказе возвращает причину, а приложение продолжает
 * работать в памяти и показывает предупреждение.
 */
export function saveStore(userKey: string, store: Store): SaveResult {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { ok: false, reason: "unavailable" };
    }
    const serialized = JSON.stringify(store);
    if (window.localStorage.getItem(storageKey(userKey)) === serialized) return { ok: true };
    window.localStorage.setItem(storageKey(userKey), serialized);
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: isQuotaError(error) ? "quota" : "unavailable" };
  }
}

export function createHabitId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `habit-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function toggleCheckin(store: Store, habitId: string, date: string): Store {
  const dates = store.checkins[habitId] ?? [];
  const nextDates = dates.includes(date)
    ? dates.filter((iso) => iso !== date)
    : [...dates, date].sort();

  return {
    ...store,
    checkins: { ...store.checkins, [habitId]: nextDates },
  };
}

export function addHabit(store: Store, title: string): Store {
  const trimmed = title.trim();
  if (trimmed === "" || hasDuplicateTitle(store, trimmed)) return store;

  const habit: Habit = {
    id: createHabitId(),
    title: trimmed,
    createdAt: new Date().toISOString(),
  };

  return {
    ...store,
    habits: [...store.habits, habit],
    checkins: { ...store.checkins, [habit.id]: [] },
  };
}

/** Убирает привычку с экранов, но сохраняет её и все отметки в архиве. */
export function archiveHabit(store: Store, habitId: string): Store {
  const archivedAt = new Date().toISOString();

  return {
    ...store,
    habits: store.habits.map((habit) =>
      habit.id === habitId ? { ...habit, archivedAt } : habit,
    ),
  };
}

/** Возвращает привычку из архива вместе с историей выполнений. */
export function restoreHabit(store: Store, habitId: string): Store {
  return {
    ...store,
    habits: store.habits.map((habit) =>
      habit.id === habitId
        ? { id: habit.id, title: habit.title, createdAt: habit.createdAt }
        : habit,
    ),
  };
}

/**
 * Полностью удаляет привычку и её отметки. Снимок нужен, чтобы вернуть
 * привычку в течение 10 секунд; после этого срока удаление окончательное.
 */
export function deleteHabit(
  store: Store,
  habitId: string,
): { store: Store; deleted: DeletedHabit } | null {
  const index = store.habits.findIndex((habit) => habit.id === habitId);
  if (index === -1) return null;

  const habit = store.habits[index];
  const checkins = [...(store.checkins[habitId] ?? [])];
  const nextCheckins = { ...store.checkins };
  delete nextCheckins[habitId];

  return {
    store: {
      ...store,
      habits: store.habits.filter((item) => item.id !== habitId),
      checkins: nextCheckins,
    },
    deleted: { habit, checkins, index },
  };
}

/** Отменяет полное удаление: возвращает привычку и её отметки. */
export function restoreDeletedHabit(store: Store, deleted: DeletedHabit): Store {
  if (store.habits.some((habit) => habit.id === deleted.habit.id)) {
    return store;
  }

  const habits = [...store.habits];
  const index = Math.max(0, Math.min(deleted.index, habits.length));
  habits.splice(index, 0, deleted.habit);

  return {
    ...store,
    habits,
    checkins: { ...store.checkins, [deleted.habit.id]: deleted.checkins },
  };
}
