/** Работа с локальными датами: везде YYYY-MM-DD, без UTC-сдвигов. */

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Сдвиг даты на days дней (может быть отрицательным). */
export function shiftISO(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = parseISODate(value);
  return !Number.isNaN(date.getTime()) && toISODate(date) === value;
}

/** Длина непрерывной серии, заканчивающейся сегодня или вчера. */
export function currentStreak(dates: Iterable<string>, today: string): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : shiftISO(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftISO(cursor, -1);
  }
  return streak;
}

/** Максимальная серия за всю историю. */
export function bestStreak(dates: Iterable<string>): number {
  const sorted = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;

  for (const iso of sorted) {
    run = previous !== null && shiftISO(previous, 1) === iso ? run + 1 : 1;
    if (run > best) best = run;
    previous = iso;
  }
  return best;
}

const RU_DATE = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  weekday: "long",
});

export function formatDateRu(iso: string): string {
  return RU_DATE.format(parseISODate(iso));
}

const RU_DAY_MONTH = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });

/** Дата архивации хранится ISO-строкой: «15 ноября». */
export function formatArchiveDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : RU_DAY_MONTH.format(date);
}

/** «1 день», «3 дня», «11 дней». */
export function pluralDays(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return "дней";
  if (mod10 === 1) return "день";
  if (mod10 >= 2 && mod10 <= 4) return "дня";
  return "дней";
}

/** «6 дней» или «без серии» — одна формулировка на обоих экранах. */
export function formatStreak(count: number): string {
  return count > 0 ? `${count} ${pluralDays(count)}` : "без серии";
}
