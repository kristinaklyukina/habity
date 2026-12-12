import { beforeEach, describe, expect, it } from "vitest";
import {
  buildUserKey,
  clearSession,
  formatUserName,
  loadSession,
  migrateLegacyData,
  normalizeUser,
  passwordFingerprint,
  saveSession,
} from "./auth";
import { LEGACY_STORAGE_KEY, storageKey } from "./storage";

beforeEach(() => {
  window.localStorage.clear();
});

describe("normalizeUser / formatUserName", () => {
  it("приводит имя к нижнему регистру без лишних пробелов", () => {
    expect(normalizeUser("  Аня  ")).toBe("аня");
    expect(normalizeUser("Аня   Иванова")).toBe("аня иванова");
  });

  it("сохраняет регистр в отображаемом имени", () => {
    expect(formatUserName("  Аня  Иванова ")).toBe("Аня Иванова");
  });
});

describe("passwordFingerprint / buildUserKey", () => {
  it("не содержит исходный пароль", () => {
    expect(passwordFingerprint("секрет123")).not.toContain("секрет123");
  });

  it("одинаковые имя и пароль дают одинаковый ключ", () => {
    expect(buildUserKey("Аня", "1234")).toBe(buildUserKey("аня", "1234"));
  });

  it("разные пароли дают разные ключи", () => {
    expect(buildUserKey("Аня", "1234")).not.toBe(buildUserKey("Аня", "5678"));
  });
});

describe("session", () => {
  it("сохраняет, читает и очищает сессию", () => {
    saveSession({ key: "аня.abc", name: "Аня" });
    expect(loadSession()).toEqual({ key: "аня.abc", name: "Аня" });

    clearSession();
    expect(loadSession()).toBeNull();
  });

  it("возвращает null при повреждённой сессии", () => {
    window.localStorage.setItem("habit-tracker.session.v1", "{ битый json");
    expect(loadSession()).toBeNull();
  });
});

describe("migrateLegacyData", () => {
  it("переносит старые данные один раз и удаляет старый ключ", () => {
    const legacy = JSON.stringify({ version: 1, habits: [], checkins: {} });
    window.localStorage.setItem(LEGACY_STORAGE_KEY, legacy);
    const key = "аня.abc";

    migrateLegacyData(key);

    expect(window.localStorage.getItem(storageKey(key))).toBe(legacy);
    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });

  it("не перезаписывает уже существующие данные пользователя", () => {
    const key = "аня.abc";
    window.localStorage.setItem(storageKey(key), "existing");
    window.localStorage.setItem(LEGACY_STORAGE_KEY, "legacy");

    migrateLegacyData(key);

    expect(window.localStorage.getItem(storageKey(key))).toBe("existing");
  });
});
