import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatStreak } from "../streaks";

type Props = {
  done: boolean;
  streak: number;
  title: string;
  onToggle: () => void;
  onArchive: () => void;
};

export default function HabitRow({ title, done, streak, onToggle, onArchive }: Props) {
  const streakLabel = formatStreak(streak);
  const checkboxRef = useRef<HTMLButtonElement | null>(null);

  function handleRowClick() {
    onToggle();
    checkboxRef.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className={done ? "habit-row habit-row--done" : "habit-row"}
      onClick={handleRowClick}
    >
      <Checkbox
        ref={checkboxRef}
        checked={done}
        onCheckedChange={onToggle}
        onClick={(event) => event.stopPropagation()}
        aria-label={done ? `Снять отметку «${title}»` : `Отметить «${title}»`}
        className="habit-row__checkbox"
      />
      <span className="habit-row__title" title={title}>
        {title}
      </span>
      <span className="habit-row__streak">{streakLabel}</span>
      <Button
        type="button"
        variant="ghost"
        className="habit-row__delete"
        aria-label={`Убрать привычку «${title}» в архив`}
        title="Убрать в архив"
        onClick={(event) => {
          event.stopPropagation();
          onArchive();
        }}
      >
        <span aria-hidden="true">×</span>
      </Button>
    </div>
  );
}
