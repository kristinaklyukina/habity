import { describe, expect, it } from "vitest";
import {
  bestStreak,
  currentStreak,
  formatStreak,
  isValidISODate,
  pluralDays,
  shiftISO,
  toISODate,
} from "./streaks";

describe("isValidISODate", () => {
  it("принимает корректную дату", () => {
    expect(isValidISODate("2026-05-15")).toBe(true);
  });

  it("отклоняет несуществующую дату", () => {
    expect(isValidISODate("2026-02-30")).toBe(false);
  });

  it("отклоняет строку другого формата", () => {
    expect(isValidISODate("15.05.2026")).toBe(false);
  });

  it("отклоняет не-строку", () => {
    expect(isValidISODate(20260515)).toBe(false);
  });
});

describe("toISODate / shiftISO", () => {
  it("строит локальную дату без UTC-сдвига", () => {
    expect(toISODate(new Date(2026, 4, 15, 23, 30))).toBe("2026-05-15");
  });

  it("сдвигает через границу месяца", () => {
    expect(shiftISO("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("currentStreak", () => {
  const today = "2026-05-15";

  it("считает непрерывную серию, заканчивающуюся сегодня", () => {
    expect(currentStreak(["2026-05-13", "2026-05-14", "2026-05-15"], today)).toBe(3);
  });

  it("продолжает серию, если последняя отметка была вчера", () => {
    expect(currentStreak(["2026-05-13", "2026-05-14"], today)).toBe(2);
  });

  it("обнуляется при пропуске дня", () => {
    expect(currentStreak(["2026-05-11", "2026-05-12"], today)).toBe(0);
  });

  it("равна нулю без отметок", () => {
    expect(currentStreak([], today)).toBe(0);
  });
});

describe("bestStreak", () => {
  it("находит самый длинный непрерывный отрезок", () => {
    expect(bestStreak(["2026-05-01", "2026-05-02", "2026-05-03", "2026-05-10"])).toBe(3);
  });

  it("игнорирует дубликаты дат", () => {
    expect(bestStreak(["2026-05-01", "2026-05-01", "2026-05-02"])).toBe(2);
  });

  it("равна нулю без отметок", () => {
    expect(bestStreak([])).toBe(0);
  });
});

describe("pluralDays / formatStreak", () => {
  it("склоняет слово «день»", () => {
    expect(pluralDays(1)).toBe("день");
    expect(pluralDays(3)).toBe("дня");
    expect(pluralDays(11)).toBe("дней");
    expect(pluralDays(21)).toBe("день");
  });

  it("формулирует серию", () => {
    expect(formatStreak(6)).toBe("6 дней");
    expect(formatStreak(0)).toBe("без серии");
  });
});
