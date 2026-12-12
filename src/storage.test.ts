import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialStore } from "./seed";
import {
  addHabit,
  archiveHabit,
  deleteHabit,
  loadStoreResult,
  restoreDeletedHabit,
  restoreHabit,
  saveStore,
  storageKey,
  toggleCheckin,
} from "./storage";
import type { Store } from "./types";

const USER = "аня.deadbeef";

function emptyStore(): Store {
  return { version: 1, habits: [], checkins: {} };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("addHabit", () => {
  it("добавляет привычку и пустой список отметок", () => {
    const store = addHabit(emptyStore(), "Прогулка");
    expect(store.habits).toHaveLength(1);
    expect(store.habits[0].title).toBe("Прогулка");
    expect(store.checkins[store.habits[0].id]).toEqual([]);
  });

  it("обрезает лишние пробелы в названии", () => {
    const store = addHabit(emptyStore(), "  Вода  ");
    expect(store.habits[0].title).toBe("Вода");
  });

  it("отклоняет пустое название", () => {
    const store = emptyStore();
    expect(addHabit(store, "   ")).toBe(store);
  });

  it("отклоняет дубликат без учёта регистра и пробелов", () => {
    const first = addHabit(emptyStore(), "Вода 2 литра");
    const second = addHabit(first, "  вода   2 ЛИТРА ");
    expect(second).toBe(first);
    expect(second.habits).toHaveLength(1);
  });
});

describe("toggleCheckin", () => {
  it("ставит и снимает отметку", () => {
    const base = addHabit(emptyStore(), "Прогулка");
    const id = base.habits[0].id;

    const checked = toggleCheckin(base, id, "2026-05-15");
    expect(checked.checkins[id]).toEqual(["2026-05-15"]);

    const unchecked = toggleCheckin(checked, id, "2026-05-15");
    expect(unchecked.checkins[id]).toEqual([]);
  });

  it("хранит отметки отсортированными по дате", () => {
    const base = addHabit(emptyStore(), "Прогулка");
    const id = base.habits[0].id;

    let store = toggleCheckin(base, id, "2026-05-15");
    store = toggleCheckin(store, id, "2026-05-13");
    expect(store.checkins[id]).toEqual(["2026-05-13", "2026-05-15"]);
  });
});

describe("archiveHabit / restoreHabit", () => {
  it("архивирует и возвращает привычку вместе с историей", () => {
    const base = addHabit(emptyStore(), "Прогулка");
    const id = base.habits[0].id;
    const withCheck = toggleCheckin(base, id, "2026-05-15");

    const archived = archiveHabit(withCheck, id);
    expect(archived.habits[0].archivedAt).toBeTypeOf("string");
    expect(archived.checkins[id]).toEqual(["2026-05-15"]);

    const restored = restoreHabit(archived, id);
    expect(restored.habits[0].archivedAt).toBeUndefined();
    expect(restored.checkins[id]).toEqual(["2026-05-15"]);
  });
});

describe("deleteHabit / restoreDeletedHabit", () => {
  it("удаляет привычку и возвращает её на исходную позицию", () => {
    let store = addHabit(emptyStore(), "A");
    store = addHabit(store, "B");
    store = addHabit(store, "C");
    const target = store.habits[1];

    const result = deleteHabit(store, target.id);
    expect(result).not.toBeNull();
    expect(result?.store.habits.map((habit) => habit.title)).toEqual(["A", "C"]);

    const undone = restoreDeletedHabit(result!.store, result!.deleted);
    expect(undone.habits.map((habit) => habit.title)).toEqual(["A", "B", "C"]);
  });

  it("возвращает null для несуществующей привычки", () => {
    expect(deleteHabit(emptyStore(), "нет-такой")).toBeNull();
  });
});

describe("saveStore / loadStoreResult", () => {
  it("сохраняет и читает состояние пользователя", () => {
    const store = addHabit(emptyStore(), "Прогулка");
    expect(saveStore(USER, store)).toEqual({ ok: true });

    const loaded = loadStoreResult(USER);
    expect(loaded.recovered).toBe(false);
    expect(loaded.store.habits[0].title).toBe("Прогулка");
  });

  it("на пустом ключе отдаёт начальный набор из 5 привычек", () => {
    const loaded = loadStoreResult(USER);
    expect(loaded.recovered).toBe(false);
    expect(loaded.store.version).toBe(1);
    expect(loaded.store.habits.map((habit) => habit.title)).toEqual(
      createInitialStore().habits.map((habit) => habit.title),
    );
  });

  it("сообщает recovered при повреждённых данных", () => {
    window.localStorage.setItem(storageKey(USER), "{ это не json");
    const loaded = loadStoreResult(USER);
    expect(loaded.recovered).toBe(true);
  });

  it("возвращает причину quota при переполнении хранилища", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("переполнение", "QuotaExceededError");
    });
    expect(saveStore(USER, emptyStore())).toEqual({ ok: false, reason: "quota" });
    spy.mockRestore();
  });

  it("возвращает причину unavailable при запрете записи", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("запись запрещена");
    });
    expect(saveStore(USER, emptyStore())).toEqual({ ok: false, reason: "unavailable" });
    spy.mockRestore();
  });
});
