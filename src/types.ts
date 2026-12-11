export type Habit = {
  id: string;
  title: string;
  createdAt: string;
  /** Если поле есть, привычка убрана в архив: скрыта с экранов, история сохранена. */
  archivedAt?: string;
};

/** Снимок привычки для отмены полного удаления в течение 10 секунд. */
export type DeletedHabit = {
  habit: Habit;
  checkins: string[];
  /** Позиция в общем списке, чтобы «Вернуть» поставило привычку на место. */
  index: number;
};

/** habitId -> список локальных дат в формате YYYY-MM-DD */
export type Checkins = Record<string, string[]>;

export type Store = {
  version: 1;
  habits: Habit[];
  checkins: Checkins;
};

export type TabId = "today" | "habits";
