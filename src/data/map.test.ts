import { describe, expect, it } from "vitest";
import type { Store } from "@/types";
import { checkinsToRows, countStore, habitToRow, rowsToStore, storeToReplaceArgs } from "./map";

const CREATED = "2026-01-01T10:00:00.000Z";

function store(): Store {
  return {
    version: 1,
    habits: [
      { id: "h-1", title: "Вода", createdAt: CREATED },
      { id: "h-2", title: "Сон", createdAt: CREATED, archivedAt: "2026-02-01T10:00:00.000Z" },
    ],
    checkins: { "h-1": ["2026-01-02", "2026-01-01"], "h-2": ["2026-01-03"] },
  };
}

describe("rowsToStore", () => {
  it("сортирует привычки по position и переносит отметки", () => {
    const result = rowsToStore(
      [
        { id: "h-2", title: "Сон", position: 1, created_at: CREATED, archived_at: "2026-02-01T10:00:00.000Z" },
        { id: "h-1", title: "Вода", position: 0, created_at: CREATED, archived_at: null },
      ],
      [
        { habit_id: "h-1", checkin_date: "2026-01-02" },
        { habit_id: "h-1", checkin_date: "2026-01-01" },
        { habit_id: "h-2", checkin_date: "2026-01-03" },
      ],
    );

    expect(result.habits.map((habit) => habit.id)).toEqual(["h-1", "h-2"]);
    expect(result.habits[1].archivedAt).toBe("2026-02-01T10:00:00.000Z");
    expect(result.habits[0].archivedAt).toBeUndefined();
    expect(result.checkins["h-1"]).toEqual(["2026-01-01", "2026-01-02"]);
  });

  it("игнорирует отметки несуществующих привычек", () => {
    const result = rowsToStore(
      [{ id: "h-1", title: "Вода", position: 0, created_at: CREATED, archived_at: null }],
      [{ habit_id: "чужой", checkin_date: "2026-01-01" }],
    );

    expect(result.checkins["чужой"]).toBeUndefined();
    expect(result.checkins["h-1"]).toEqual([]);
  });
});

describe("habitToRow", () => {
  it("переносит привычку в строку таблицы с владельцем и позицией", () => {
    expect(habitToRow("u-1", store().habits[1], 3)).toEqual({
      id: "h-2",
      user_id: "u-1",
      title: "Сон",
      position: 3,
      created_at: CREATED,
      archived_at: "2026-02-01T10:00:00.000Z",
    });
  });

  it("для активной привычки archived_at равен null", () => {
    expect(habitToRow("u-1", store().habits[0], 0).archived_at).toBeNull();
  });
});

describe("checkinsToRows", () => {
  it("разворачивает отметки в строки", () => {
    const rows = checkinsToRows("u-1", store());
    expect(rows).toHaveLength(3);
    expect(rows).toContainEqual({ user_id: "u-1", habit_id: "h-1", checkin_date: "2026-01-01" });
  });
});

describe("countStore", () => {
  it("считает привычки и суммарное число отметок", () => {
    expect(countStore(store())).toEqual({ habits: 2, checkins: 3 });
  });

  it("не считает отметки, у которых нет привычки: они всё равно не импортируются", () => {
    const withOrphan: Store = {
      ...store(),
      checkins: { ...store().checkins, "без-привычки": ["2026-01-04"] },
    };

    expect(countStore(withOrphan)).toEqual({ habits: 2, checkins: 3 });
  });
});

describe("storeToReplaceArgs", () => {
  it("переносит привычки с позициями, датой создания и архивом", () => {
    const args = storeToReplaceArgs(store());

    expect(args.p_habits).toEqual([
      {
        id: "h-1",
        title: "Вода",
        position: 0,
        created_at: CREATED,
        archived_at: null,
      },
      {
        id: "h-2",
        title: "Сон",
        position: 1,
        created_at: CREATED,
        archived_at: "2026-02-01T10:00:00.000Z",
      },
    ]);
  });

  it("не передаёт user_id: владельца определяет auth.uid() на сервере", () => {
    const args = storeToReplaceArgs(store());

    expect(Object.keys(args.p_habits[0])).not.toContain("user_id");
    expect(JSON.stringify(args)).not.toContain("user_id");
  });

  it("разворачивает отметки только для привычек из набора", () => {
    const withOrphan: Store = {
      ...store(),
      checkins: { ...store().checkins, "без-привычки": ["2026-01-04"] },
    };

    const args = storeToReplaceArgs(withOrphan);

    expect(args.p_checkins).toEqual([
      { habit_id: "h-1", checkin_date: "2026-01-02" },
      { habit_id: "h-1", checkin_date: "2026-01-01" },
      { habit_id: "h-2", checkin_date: "2026-01-03" },
    ]);
  });

  it("возвращает пустые массивы для пустого набора: решение об отказе принимает replaceAll", () => {
    expect(storeToReplaceArgs({ version: 1, habits: [], checkins: {} })).toEqual({
      p_habits: [],
      p_checkins: [],
    });
  });
});
