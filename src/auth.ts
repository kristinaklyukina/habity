import { LEGACY_STORAGE_KEY, storageKey } from "./storage";

/** Текущая сессия: ключ пользователя для доступа к данным и отображаемое имя. */
export type Session = { key: string; name: string };

/** Ключ, под которым хранится сессия: переживает перезагрузку и перезапуск браузера. */
export const SESSION_KEY = "habit-tracker.session.v1";

/** Приводит имя к ключу хранилища: без учёта регистра и лишних пробелов. */
export function normalizeUser(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru-RU");
}

/** Отображаемое имя: с сохранением регистра, но без лишних пробелов. */
export function formatUserName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

function hash32(value: string, seed: number): string {
  let hash = seed;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Отпечаток пароля: короткая необратимая свёртка. Сам пароль нигде не
 * сохраняется — в ключе хранилища лежит только отпечаток.
 */
export function passwordFingerprint(password: string): string {
  return `${hash32(password, 0x811c9dc5)}${hash32(password, 0x9747b28c)}`;
}

/**
 * Ключ пользователя собирается из имени и пароля: люди с одинаковыми именами,
 * но разными паролями получают разные наборы данных.
 */
export function buildUserKey(name: string, password: string): string {
  return `${normalizeUser(name)}.${passwordFingerprint(password)}`;
}

function hasLocalStorage(): boolean {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

/** Читает сохранённую сессию; при отсутствии или порче данных возвращает null. */
export function loadSession(): Session | null {
  if (!hasLocalStorage()) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (typeof value.key !== "string" || value.key === "") return null;
    if (typeof value.name !== "string" || value.name === "") return null;
    return { key: value.key, name: value.name };
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Сессия не сохранилась — вход всё равно действует до перезагрузки страницы.
  }
}

export function clearSession(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ничего страшного: сессия в памяти всё равно сбрасывается вызывающим кодом.
  }
}

/**
 * Первый вход: переносит данные старого общего ключа `habit-tracker.v1` этому
 * пользователю. Срабатывает один раз — только если у пользователя ещё нет
 * своих данных; после переноса старый ключ удаляется.
 */
export function migrateLegacyData(userKey: string): void {
  if (!hasLocalStorage()) return;
  try {
    const storage = window.localStorage;
    if (storage.getItem(storageKey(userKey)) !== null) return;
    const legacy = storage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return;
    storage.setItem(storageKey(userKey), legacy);
    storage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Миграция не критична: при отказе браузера просто не выполняется.
  }
}
