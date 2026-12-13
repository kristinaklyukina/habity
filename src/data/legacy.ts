import { createUuid } from "@/lib/ids";
import { LEGACY_STORAGE_KEY, parseStore } from "@/storage";
import type { Habit, Store } from "@/types";
import { countStore } from "./map";
import { fetchCounts, replaceAll } from "./repository";

/** Старый ключ демонстрационной сессии: хранит только имя и ключ, привычек в нём нет. */
const DEMO_SESSION_KEY = "habit-tracker.session.v1";
/** Копия локальных данных перед импортом: создаётся всегда, удаляется только вручную. */
const LOCAL_BACKUP_KEY = "habit-tracker.local-backup.v1";

export type LegacyCandidate = {
  key: string;
  store: Store;
  habits: number;
  checkins: number;
};

function hasLocalStorage(): boolean {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

/** Собирает все локальные наборы данных: общий ключ и персональные ключи демо-входа. */
export function findLegacyCandidates(): LegacyCandidate[] {
  if (!hasLocalStorage()) return [];
  const storage = window.localStorage;
  const candidates: LegacyCandidate[] = [];

  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key) continue;
    if (key === LOCAL_BACKUP_KEY) continue;
    if (key !== LEGACY_STORAGE_KEY && !key.startsWith(`${LEGACY_STORAGE_KEY}.`)) continue;

    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const store = parseStore(JSON.parse(raw));
      if (!store) continue;
      const { habits, checkins } = countStore(store);
      if (habits === 0) continue;
      candidates.push({ key, store, habits, checkins });
    } catch {
      // Повреждённый набор пропускаем: импортировать его нельзя, удалять тоже не нужно.
    }
  }

  return candidates;
}

/** Самый полный локальный набор: используется как предложение по умолчанию. */
export function pickLegacyCandidate(): LegacyCandidate | null {
  const candidates = findLegacyCandidates();
  if (candidates.length === 0) return null;
  return candidates.reduce((best, current) =>
    current.habits * 1000 + current.checkins > best.habits * 1000 + best.checkins ? current : best,
  );
}

/**
 * Старые наборы хранят ID вида seed-1 или h-1, а на сервере привычка имеет
 * uuid. Поэтому каждой привычке выдаётся новый UUID, и отметки переносятся
 * на новый ключ. Заголовки, даты создания и архив сохраняются.
 */
export function remapStoreIds(store: Store): Store {
  const habits: Habit[] = [];
  const checkins: Record<string, string[]> = {};

  for (const habit of store.habits) {
    const id = createUuid();
    habits.push({ ...habit, id });
    checkins[id] = [...(store.checkins[habit.id] ?? [])].sort();
  }

  return { version: 1, habits, checkins };
}

/** Сохраняет копию локальных данных в отдельном ключе — до любых изменений на сервере. */
export function backupLegacy(): string | null {
  if (!hasLocalStorage()) return null;
  const candidates = findLegacyCandidates();
  if (candidates.length === 0) return null;

  const snapshot: Record<string, Store> = {};
  for (const candidate of candidates) snapshot[candidate.key] = candidate.store;

  try {
    window.localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(snapshot));
    return LOCAL_BACKUP_KEY;
  } catch {
    return null;
  }
}

/** Удаляет локальные ключи. Вызывается только после успешного импорта и сверки. */
export function clearLegacy(keys: string[]): void {
  if (!hasLocalStorage()) return;
  for (const key of keys) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Если браузер запретил удаление, данные просто останутся на диске — это безопасно.
    }
  }
}

/** Убирает ключ демо-сессии: имя пользователя не должно достаться следующему вошедшему. */
export function removeDemoSession(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Не критично: ключ не содержит привычек.
  }
}

export type ImportResult = {
  habits: number;
  checkins: number;
  backupKey: string | null;
  clearedKeys: string[];
};

/**
 * Переносит локальный набор в Supabase. Порядок строгий:
 * 1) копия локальных данных, 2) запись на сервер, 3) сверка количества,
 * 4) и только после успешной сверки — удаление локальных ключей.
 */
export async function importLegacyStore(
  userId: string,
  candidate: LegacyCandidate,
): Promise<ImportResult> {
  const backupKey = backupLegacy();
  if (!backupKey) {
    throw new Error(
      "Не удалось создать резервную копию локальных данных. Импорт остановлен: ни сервер, ни браузер не изменены.",
    );
  }

  // ID из старого localStorage не подходят для uuid-колонки, поэтому заменяем их.
  const importedStore = remapStoreIds(candidate.store);
  const expected = countStore(importedStore);

  await replaceAll(importedStore);

  const actual = await fetchCounts(userId);
  if (actual.habits !== expected.habits || actual.checkins !== expected.checkins) {
    throw new Error(
      `На сервере ${actual.habits} привычек и ${actual.checkins} отметок, ожидалось ${expected.habits} и ${expected.checkins}. Локальные данные оставлены без изменений.`,
    );
  }

  // Удаляем только тот набор, который перенесли. Остальные данные в браузере не трогаем.
  const clearedKeys = [candidate.key];
  clearLegacy(clearedKeys);

  return {
    habits: actual.habits,
    checkins: actual.checkins,
    backupKey,
    clearedKeys,
  };
}
