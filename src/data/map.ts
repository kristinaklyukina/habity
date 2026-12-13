import type { Checkins, Habit, Store } from "@/types";

/** Строка таблицы public.habits. */
export type HabitRow = {
  id: string;
  title: string;
  position: number;
  created_at: string;
  archived_at: string | null;
};

/** Строка таблицы public.habit_checkins. */
export type CheckinRow = {
  habit_id: string;
  checkin_date: string;
};

/** Строки базы превращаются в привычную приложению модель Store. */
export function rowsToStore(habits: HabitRow[], checkins: CheckinRow[]): Store {
  const sortedHabits = [...habits].sort(
    (left, right) => left.position - right.position || left.created_at.localeCompare(right.created_at),
  );

  const result: Checkins = {};
  for (const habit of sortedHabits) {
    result[habit.id] = [];
  }
  for (const row of checkins) {
    if (!result[row.habit_id]) continue;
    result[row.habit_id].push(row.checkin_date);
  }
  for (const habitId of Object.keys(result)) {
    result[habitId] = [...new Set(result[habitId])].sort();
  }

  return {
    version: 1,
    habits: sortedHabits.map(
      (row): Habit => ({
        id: row.id,
        title: row.title,
        createdAt: row.created_at,
        ...(row.archived_at ? { archivedAt: row.archived_at } : {}),
      }),
    ),
    checkins: result,
  };
}

/** Привычка превращается в строку таблицы; position сохраняет порядок списка. */
export function habitToRow(userId: string, habit: Habit, position: number) {
  return {
    id: habit.id,
    user_id: userId,
    title: habit.title,
    position,
    created_at: habit.createdAt,
    archived_at: habit.archivedAt ?? null,
  };
}

/**
 * Аргументы RPC replace_user_store. Владельца функция берёт из auth.uid(),
 * поэтому user_id сюда не передаётся. Порядок привычек сохраняется через position,
 * архив и дата создания переносятся как есть, отметки — только существующих привычек.
 */
export function storeToReplaceArgs(store: Store): {
  p_habits: HabitRow[];
  p_checkins: CheckinRow[];
} {
  const p_habits = store.habits.map(
    (habit, position): HabitRow => ({
      id: habit.id,
      title: habit.title,
      position,
      created_at: habit.createdAt,
      archived_at: habit.archivedAt ?? null,
    }),
  );

  const p_checkins: CheckinRow[] = [];
  for (const habit of store.habits) {
    for (const date of store.checkins[habit.id] ?? []) {
      p_checkins.push({ habit_id: habit.id, checkin_date: date });
    }
  }

  return { p_habits, p_checkins };
}

/** Отметки превращаются в строки таблицы. */
export function checkinsToRows(userId: string, store: Store) {
  const rows: { user_id: string; habit_id: string; checkin_date: string }[] = [];
  for (const habit of store.habits) {
    for (const date of store.checkins[habit.id] ?? []) {
      rows.push({ user_id: userId, habit_id: habit.id, checkin_date: date });
    }
  }
  return rows;
}

/** Сколько привычек и отметок в наборе: считаем только отметки существующих привычек. */
export function countStore(store: Store): { habits: number; checkins: number } {
  const checkins = store.habits.reduce(
    (total, habit) => total + (store.checkins[habit.id]?.length ?? 0),
    0,
  );
  return { habits: store.habits.length, checkins };
}
