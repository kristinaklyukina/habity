import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmptyState from "./EmptyState";
import { bestStreak, currentStreak, formatArchiveDate, formatStreak } from "../streaks";
import type { Checkins, Habit } from "../types";

type Props = {
  habits: Habit[];
  archivedHabits: Habit[];
  checkins: Checkins;
  today: string;
  userName: string;
  focusAddInput: boolean;
  initialArchiveOpen: boolean;
  onAdd: (title: string) => boolean;
  onArchive: (habitId: string) => void;
  onRestore: (habitId: string) => void;
  onDelete: (habitId: string) => void;
  onLogout: () => void;
  onReset: () => void;
};

function findButtonByAriaLabel(label: string): HTMLButtonElement | null {
  return (
    [...document.querySelectorAll<HTMLButtonElement>("[aria-label]")].find(
      (button) => button.getAttribute("aria-label") === label,
    ) ?? null
  );
}

export default function HabitsScreen({
  habits,
  archivedHabits,
  checkins,
  today,
  userName,
  focusAddInput,
  initialArchiveOpen,
  onAdd,
  onArchive,
  onRestore,
  onDelete,
  onLogout,
  onReset,
}: Props) {
  const [title, setTitle] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [pendingArchiveId, setPendingArchiveId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [resetPending, setResetPending] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(initialArchiveOpen);
  const [focusArchiveToggle, setFocusArchiveToggle] = useState(false);
  const deleteConfirmRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cancelFocusRef = useRef<(() => void) | null>(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    if (!pendingArchiveId && !pendingDeleteId && !resetPending) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      cancelPending();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [pendingArchiveId, pendingDeleteId, resetPending]);

  useEffect(() => {
    if (!pendingDeleteId) return;
    deleteConfirmRef.current?.scrollIntoView({ block: "nearest" });
  }, [pendingDeleteId]);

  const trimmed = title.trim();
  const canSubmit = trimmed !== "";

  useEffect(() => {
    const isPending = Boolean(pendingArchiveId || pendingDeleteId || resetPending);
    if (isPending) {
      wasPendingRef.current = true;
      return;
    }
    if (!wasPendingRef.current) return;

    wasPendingRef.current = false;
    const restoreFocus = cancelFocusRef.current;
    cancelFocusRef.current = null;
    restoreFocus?.();
  }, [pendingArchiveId, pendingDeleteId, resetPending]);

  useEffect(() => {
    if (!archiveOpen || !focusArchiveToggle) return;
    setFocusArchiveToggle(false);
    document.querySelector<HTMLElement>(".archive__toggle")?.focus();
  }, [archiveOpen, focusArchiveToggle]);

  function cancelPending() {
    setPendingArchiveId(null);
    setPendingDeleteId(null);
    setResetPending(false);
  }

  function openArchive() {
    setArchiveOpen(true);
    setFocusArchiveToggle(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    if (!onAdd(trimmed)) {
      setAddError("Такая привычка уже есть — в списке или в архиве.");
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    setTitle("");
    setAddError(null);
  }

  return (
    <section>
      <header className="app__header">
        <h1 className="app__title">Привычки</h1>
        <p className="app__date">Изменения сразу появятся на «Сегодня».</p>
      </header>

      <form className="add-form" onSubmit={handleSubmit}>
        <div className="add-form__row">
          <Input
            ref={inputRef}
            className="add-form__input"
            type="text"
            value={title}
            maxLength={60}
            placeholder="Например, «Прогулка»"
            aria-label="Название новой привычки"
            aria-invalid={addError ? true : undefined}
            aria-describedby={addError ? "add-form-error" : undefined}
            autoFocus={focusAddInput}
            onChange={(event) => {
              setTitle(event.target.value);
              if (addError) setAddError(null);
            }}
          />
          <Button
            variant="default"
            className="button button--primary"
            type="submit"
            disabled={!canSubmit}
          >
            Добавить
          </Button>
        </div>
        {addError && (
          <p id="add-form-error" className="add-form__error" role="alert">
            {addError}
          </p>
        )}
      </form>

      {habits.length === 0 ? (
        archivedHabits.length > 0 ? (
          <EmptyState
            title="Все привычки в архиве"
            description="Верните нужную ниже или добавьте новую в поле выше."
            actionLabel={archiveOpen ? undefined : "Открыть архив"}
            actionVariant="secondary"
            onAction={archiveOpen ? undefined : openArchive}
          />
        ) : (
          <EmptyState
            title="Список пуст"
            description="Добавьте привычку в поле выше — она появится на экране «Сегодня»."
          />
        )
      ) : (
        <ul className="manage-list">
          {habits.map((habit) => {
            const dates = checkins[habit.id] ?? [];
            const streak = currentStreak(dates, today);
            const best = bestStreak(dates);
            const isConfirming = pendingArchiveId === habit.id;
            const streakMeta = streak > 0 ? `Серия ${formatStreak(streak)}` : "Без серии";

            return (
              <li
                key={habit.id}
                className={isConfirming ? "manage-item manage-item--confirming" : "manage-item"}
              >
                <div className="manage-item__text">
                  <p className="manage-item__title" title={habit.title}>
                    {habit.title}
                  </p>
                  <p className="manage-item__meta">
                    {streakMeta}
                    {best > 0 ? (
                      <>
                        {" "}· рекорд <span className="record-value">{best}</span>
                      </>
                    ) : null}
                  </p>
                </div>

                {isConfirming ? (
                  <div
                    className="confirm"
                    role="group"
                    aria-label={`Убрать привычку «${habit.title}» с экранов?`}
                  >
                    <span className="confirm__text">Убрать?</span>
                    <Button
                      type="button"
                      variant="default"
                      className="button button--primary"
                      onClick={() => {
                        onArchive(habit.id);
                        setPendingArchiveId(null);
                        setArchiveOpen(true);
                      }}
                    >
                      Да, убрать
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="button button--secondary"
                      autoFocus
                      onClick={cancelPending}
                    >
                      Отмена
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    className="button button--quiet"
                    aria-label={`Убрать привычку «${habit.title}»`}
                    onClick={() => {
                      setPendingDeleteId(null);
                      setPendingArchiveId(habit.id);
                      setResetPending(false);
                      cancelFocusRef.current = () => {
                        findButtonByAriaLabel(`Убрать привычку «${habit.title}»`)?.focus();
                      };
                    }}
                  >
                    Убрать
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {archivedHabits.length > 0 && (
        <section className="archive">
          <Button
            type="button"
            variant="outline"
            className="archive__toggle"
            aria-expanded={archiveOpen}
            aria-controls="archive-list"
            onClick={() => {
              if (archiveOpen) setPendingDeleteId(null);
              setArchiveOpen((open) => !open);
            }}
          >
            <span>В архиве: {archivedHabits.length}</span>
            <span className="archive__chevron" aria-hidden="true">
              {archiveOpen ? "▾" : "▸"}
            </span>
          </Button>

          {archiveOpen && (
            <p className="archive__hint">
              Убранные привычки сохраняют историю. Удалить навсегда можно здесь.
            </p>
          )}

          {archiveOpen && (
            <ul id="archive-list" className="manage-list archive__list">
              {archivedHabits.map((habit) => {
                const dates = checkins[habit.id] ?? [];
                const best = bestStreak(dates);
                const isDeleting = pendingDeleteId === habit.id;

                return (
                  <li
                    key={habit.id}
                    className={
                      isDeleting
                        ? "manage-item manage-item--archived manage-item--confirming"
                        : "manage-item manage-item--archived"
                    }
                  >
                    <div className="manage-item__text">
                      <p className="manage-item__title" title={habit.title}>
                        {habit.title}
                      </p>
                      <p className="manage-item__meta">
                        Рекорд <span className="record-value">{best}</span> · убрана{" "}
                        {formatArchiveDate(habit.archivedAt ?? "")}
                      </p>
                    </div>
                    {isDeleting ? (
                      <div
                        ref={deleteConfirmRef}
                        className="confirm confirm--delete"
                        role="group"
                        aria-label={`Удалить привычку «${habit.title}» навсегда?`}
                      >
                        <span className="confirm__text">Удалить навсегда?</span>
                        <Button
                          type="button"
                          variant="destructive"
                          className="button button--danger"
                          onClick={() => {
                            onDelete(habit.id);
                            setPendingDeleteId(null);
                          }}
                        >
                          Да, удалить
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="button button--secondary"
                          autoFocus
                          onClick={cancelPending}
                        >
                          Отмена
                        </Button>
                      </div>
                    ) : (
                      <div className="archive-actions">
                        <Button
                          type="button"
                          variant="ghost"
                          className="button button--secondary"
                          aria-label={`Вернуть привычку «${habit.title}»`}
                          onClick={() => {
                            setPendingDeleteId(null);
                            onRestore(habit.id);
                          }}
                        >
                          Вернуть
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="button button--danger-text"
                          aria-label={`Удалить привычку «${habit.title}» навсегда`}
                          onClick={() => {
                            setPendingArchiveId(null);
                            setPendingDeleteId(habit.id);
                            setResetPending(false);
                            cancelFocusRef.current = () => {
                              findButtonByAriaLabel(
                                `Удалить привычку «${habit.title}» навсегда`,
                              )?.focus();
                            };
                          }}
                        >
                          Удалить
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {resetPending ? (
        <div className="confirm confirm--reset" role="group" aria-label="Сбросить демо-данные?">
          <span className="confirm__text">Заменить текущие данные и архив демо-набором?</span>
          <Button
            type="button"
            variant="destructive"
            className="button button--danger"
            onClick={() => {
              onReset();
              setPendingArchiveId(null);
              setPendingDeleteId(null);
              setResetPending(false);
              setArchiveOpen(false);
            }}
          >
            Да, сбросить
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="button button--secondary"
            autoFocus
            onClick={cancelPending}
          >
            Отмена
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="reset-button"
          onClick={() => {
            setPendingDeleteId(null);
            setPendingArchiveId(null);
            setResetPending(true);
            cancelFocusRef.current = () => {
              document.querySelector<HTMLElement>(".reset-button")?.focus();
            };
          }}
        >
          Сбросить демо-данные
        </Button>
      )}

      <div className="account">
        <p className="account__text">
          Вы вошли как <span className="account__name">«{userName}»</span>
        </p>
        <Button
          type="button"
          variant="ghost"
          className="button button--secondary account__logout"
          onClick={onLogout}
        >
          Выйти
        </Button>
      </div>
    </section>
  );
}
