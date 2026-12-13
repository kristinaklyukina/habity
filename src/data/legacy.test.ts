import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEGACY_STORAGE_KEY } from "@/storage";
import type { Store } from "@/types";

const repo = vi.hoisted(() => ({ fetchCounts: vi.fn(), replaceAll: vi.fn() }));

vi.mock("./repository", () => ({
  fetchCounts: repo.fetchCounts,
  replaceAll: repo.replaceAll,
}));

import {
  backupLegacy,
  clearLegacy,
  findLegacyCandidates,
  importLegacyStore,
  pickLegacyCandidate,
  remapStoreIds,
  removeDemoSession,
} from "./legacy";

const BACKUP_KEY = "habit-tracker.local-backup.v1";
const DEMO_SESSION_KEY = "habit-tracker.session.v1";

/** UUID v4: именно такой формат принимает колонка habits.id типа uuid. */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeStore(habitCount: number, checkinCount: number): string {
  const habits = Array.from({ length: habitCount }, (_, index) => ({
    id: `h-${index + 1}`,
    title: `Привычка ${index + 1}`,
    createdAt: "2026-01-01T00:00:00.000Z",
  }));

  const checkins: Record<string, string[]> = {};
  for (const habit of habits) checkins[habit.id] = [];
  for (let index = 0; index < checkinCount && habits.length > 0; index++) {
    const day = String((index % 27) + 1).padStart(2, "0");
    const month = String(Math.floor(index / 27) + 1).padStart(2, "0");
    checkins[habits[0].id].push(`2026-${month}-${day}`);
  }

  return JSON.stringify({ version: 1, habits, checkins });
}

/** Набор, как его оставляла старая версия приложения: ID вида seed-1. */
function makeSeedStore(): string {
  return JSON.stringify({
    version: 1,
    habits: [
      {
        id: "seed-1",
        title: "Сон 8 часов",
        createdAt: "2026-01-01T00:00:00.000Z",
        archivedAt: "2026-02-01T00:00:00.000Z",
      },
      { id: "seed-2", title: "Вода 2 литра", createdAt: "2026-01-02T00:00:00.000Z" },
    ],
    checkins: {
      "seed-1": ["2026-01-02", "2026-01-01"],
      "seed-2": ["2026-01-03"],
    },
  });
}

beforeEach(() => {
  window.localStorage.clear();
  repo.fetchCounts.mockReset();
  repo.replaceAll.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("findLegacyCandidates / pickLegacyCandidate", () => {
  it("на пустом хранилище кандидатов нет", () => {
    expect(pickLegacyCandidate()).toBeNull();
    expect(findLegacyCandidates()).toEqual([]);
  });

  it("выбирает самый полный набор", () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeStore(1, 1));
    window.localStorage.setItem(`${LEGACY_STORAGE_KEY}.аня.abc`, makeStore(3, 4));

    const candidate = pickLegacyCandidate();
    expect(candidate).not.toBeNull();
    expect(candidate?.habits).toBe(3);
    expect(candidate?.checkins).toBe(4);
  });

  it("пропускает повреждённые наборы и не считает резервную копию за данные", () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, "{ битый json");
    window.localStorage.setItem(BACKUP_KEY, makeStore(5, 5));

    expect(findLegacyCandidates()).toEqual([]);
  });
});

describe("backupLegacy / clearLegacy / removeDemoSession", () => {
  it("создаёт резервную копию со всеми наборами", () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeStore(2, 3));

    expect(backupLegacy()).toBe(BACKUP_KEY);
    expect(window.localStorage.getItem(BACKUP_KEY)).toContain("Привычка");
  });

  it("clearLegacy удаляет только переданные ключи", () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeStore(2, 3));
    window.localStorage.setItem("чужой-ключ", "значение");

    clearLegacy([LEGACY_STORAGE_KEY]);

    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem("чужой-ключ")).toBe("значение");
  });

  it("removeDemoSession убирает ключ демо-сессии", () => {
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ name: "Аня" }));

    removeDemoSession();

    expect(window.localStorage.getItem(DEMO_SESSION_KEY)).toBeNull();
  });
});

describe("remapStoreIds", () => {
  it("заменяет старые ID на UUID и переносит отметки", () => {
    const source: Store = {
      version: 1,
      habits: [
        {
          id: "seed-1",
          title: "Сон",
          createdAt: "2026-01-01T00:00:00.000Z",
          archivedAt: "2026-02-01T00:00:00.000Z",
        },
        { id: "seed-2", title: "Вода", createdAt: "2026-01-02T00:00:00.000Z" },
      ],
      checkins: {
        "seed-1": ["2026-01-02", "2026-01-01"],
        "seed-2": ["2026-01-03"],
        "без-привычки": ["2026-01-04"],
      },
    };

    const result = remapStoreIds(source);

    expect(result.habits).toHaveLength(2);
    expect(result.habits[0].title).toBe("Сон");
    expect(result.habits[0].archivedAt).toBe("2026-02-01T00:00:00.000Z");
    expect(result.habits[1].title).toBe("Вода");
    expect(result.checkins["seed-1"]).toBeUndefined();
    expect(result.checkins["без-привычки"]).toBeUndefined();

    for (const habit of result.habits) {
      expect(habit.id).toMatch(UUID_V4);
      expect(result.checkins[habit.id]).toBeDefined();
    }
    expect(new Set(result.habits.map((habit) => habit.id)).size).toBe(2);
    expect(result.checkins[result.habits[0].id]).toEqual(["2026-01-01", "2026-01-02"]);
    expect(result.checkins[result.habits[1].id]).toEqual(["2026-01-03"]);
  });
});

describe("importLegacyStore", () => {
  it("переносит данные, заменяет ID на UUID и чистит только импортированный ключ", async () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeSeedStore());
    repo.fetchCounts.mockResolvedValue({ habits: 2, checkins: 3 });
    const candidate = pickLegacyCandidate();
    expect(candidate).not.toBeNull();

    const result = await importLegacyStore("u-1", candidate!);
    const imported = repo.replaceAll.mock.calls[0]?.[0] as Store;

    expect(new Set(imported.habits.map((habit) => habit.id)).size).toBe(2);
    for (const habit of imported.habits) {
      expect(habit.id).toMatch(UUID_V4);
      expect(imported.checkins[habit.id]).toBeDefined();
    }
    expect(imported.checkins["seed-1"]).toBeUndefined();
    expect(imported.checkins["seed-2"]).toBeUndefined();
    const sleep = imported.habits.find((habit) => habit.title === "Сон 8 часов");
    const water = imported.habits.find((habit) => habit.title === "Вода 2 литра");
    expect(sleep?.archivedAt).toBe("2026-02-01T00:00:00.000Z");
    expect(imported.checkins[sleep!.id]).toEqual(["2026-01-01", "2026-01-02"]);
    expect(imported.checkins[water!.id]).toEqual(["2026-01-03"]);

    expect(result).toMatchObject({ habits: 2, checkins: 3, backupKey: BACKUP_KEY });
    expect(result.clearedKeys).toEqual([LEGACY_STORAGE_KEY]);
    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(BACKUP_KEY)).not.toBeNull();
  });

  it("сохраняет локальные наборы, которые не импортировались", async () => {
    const otherKey = `${LEGACY_STORAGE_KEY}.другой-пользователь`;
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeStore(1, 1));
    window.localStorage.setItem(otherKey, makeStore(3, 4));
    repo.fetchCounts.mockResolvedValue({ habits: 3, checkins: 4 });
    const candidate = pickLegacyCandidate();
    expect(candidate?.key).toBe(otherKey);

    const result = await importLegacyStore("u-1", candidate!);

    expect(result.clearedKeys).toEqual([otherKey]);
    expect(window.localStorage.getItem(otherKey)).toBeNull();
    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).not.toBeNull();
    expect(window.localStorage.getItem(BACKUP_KEY)).not.toBeNull();
  });

  it("не начинает импорт, если резервную копию создать не удалось", async () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeStore(2, 3));
    const candidate = pickLegacyCandidate();
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (key === BACKUP_KEY) throw new DOMException("переполнение", "QuotaExceededError");
      originalSetItem.call(this, key, value);
    });

    await expect(importLegacyStore("u-1", candidate!)).rejects.toThrow(/резервную копию/);

    expect(repo.replaceAll).not.toHaveBeenCalled();
    expect(repo.fetchCounts).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).not.toBeNull();
    expect(window.localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  it("при расхождении количества бросает ошибку и не трогает локальные данные", async () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, makeStore(2, 3));
    repo.fetchCounts.mockResolvedValue({ habits: 0, checkins: 0 });
    const candidate = pickLegacyCandidate();

    await expect(importLegacyStore("u-1", candidate!)).rejects.toThrow(/ожидалось/);

    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).not.toBeNull();
    expect(window.localStorage.getItem(BACKUP_KEY)).not.toBeNull();
  });
});
