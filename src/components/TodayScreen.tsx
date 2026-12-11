import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import HabitRow from "./HabitRow";
import ProgressBar from "./ProgressBar";
import EmptyState from "./EmptyState";
import { currentStreak, formatDateRu } from "../streaks";
import type { Checkins, Habit } from "../types";

type Props = {
  habits: Habit[];
  archivedCount: number;
  checkins: Checkins;
  today: string;
  userName: string;
  onToggle: (habitId: string) => void;
  onArchive: (habitId: string) => void;
  onGoToHabits: () => void;
  onGoToArchive: () => void;
};

export default function TodayScreen({
  habits,
  archivedCount,
  checkins,
  today,
  userName,
  onToggle,
  onArchive,
  onGoToHabits,
  onGoToArchive,
}: Props) {
  const isDone = (habit: Habit) => (checkins[habit.id] ?? []).includes(today);
  const doneCount = habits.filter(isDone).length;
  const total = habits.length;
  const allDone = total > 0 && doneCount === total;
  const hasArchived = archivedCount > 0;

  // Выполненные уезжают вниз, но внутри каждой группы сохраняется исходный порядок.
  const orderedHabits = [
    ...habits.filter((habit) => !isDone(habit)),
    ...habits.filter(isDone),
  ];

  return (
    <section>
      <header className="app__header">
        <h1 className="app__title">Сегодня</h1>
        <p className="app__date">{formatDateRu(today)}</p>
        <p className="greeting">Привет, {userName}</p>
      </header>

      {total > 0 && (
        <div className="card progress-card">
          <div className="progress-card__top">
            <span className="progress-card__label">Прогресс дня</span>
            <span className="progress-card__count">
              {doneCount} из {total}
            </span>
          </div>
          <ProgressBar value={doneCount} total={total} />
        </div>
      )}

      {allDone && (
        <Alert className="banner" role="status">
          <p>Все привычки выполнены — так держать.</p>
        </Alert>
      )}

      {total === 0 ? (
        hasArchived ? (
          <EmptyState
            title="Все привычки в архиве"
            description="Отметки и рекорды сохранены — нужную привычку можно вернуть."
            actionLabel="Вернуть из архива"
            onAction={onGoToArchive}
          />
        ) : (
          <EmptyState
            title="Пока ни одной привычки"
            description="Добавьте первую — например, «Вода 2 литра» или «Учёба 1 час»."
            actionLabel="Добавить привычку"
            onAction={onGoToHabits}
          />
        )
      ) : (
        <ul className="habit-list">
          {orderedHabits.map((habit) => {
            const dates = checkins[habit.id] ?? [];
            const streak = currentStreak(dates, today);
            return (
              <li key={habit.id}>
                <HabitRow
                  title={habit.title}
                  done={isDone(habit)}
                  streak={streak}
                  onToggle={() => onToggle(habit.id)}
                  onArchive={() => onArchive(habit.id)}
                />
              </li>
            );
          })}
        </ul>
      )}

      {total > 0 && (
        <Button
          type="button"
          variant="outline"
          className="add-link"
          onClick={onGoToHabits}
        >
          + Добавить привычку
        </Button>
      )}

      {total > 0 && !allDone && (
        <p className="hint">
          Серия — дни подряд. Отметьте привычку, чтобы продлить её; пропуск дня начинает счёт заново.
        </p>
      )}
    </section>
  );
}
