import { describe, expect, it } from "vitest";
import { createInitialStore, createSeedStore } from "./seed";

/** UUID v4: именно такой формат принимает колонка habits.id типа uuid. */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function expectValidIds(store: ReturnType<typeof createSeedStore>): void {
  const ids = store.habits.map((habit) => habit.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) {
    expect(id).toMatch(UUID_V4);
    expect(store.checkins[id]).toBeDefined();
  }
}

describe("seed-набор", () => {
  it("createInitialStore создаёт 5 привычек с валидными UUID и пустыми отметками", () => {
    const store = createInitialStore();

    expect(store.habits).toHaveLength(5);
    expectValidIds(store);
    for (const dates of Object.values(store.checkins)) {
      expect(dates).toEqual([]);
    }
  });

  it("createSeedStore создаёт валидные UUID и привязывает историю к ним", () => {
    const store = createSeedStore();

    expect(store.habits).toHaveLength(5);
    expectValidIds(store);
    for (const habit of store.habits) {
      expect(store.checkins[habit.id].length).toBeGreaterThan(0);
    }
  });
});
