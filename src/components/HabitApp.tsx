import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import ImportLocalData from "./ImportLocalData";
import type { AppUser } from "../lib/auth-session";
import {
  deleteCheckin,
  deleteHabitRow,
  fetchStore,
  insertCheckin,
  insertHabit,
  mapDataError,
  replaceAll,
  setHabitArchived,
} from "../data/repository";
import { createSeedStore } from "../seed";
import {
  addHabit,
  archiveHabit,
  deleteHabit,
  restoreDeletedHabit,
  restoreHabit,
  toggleCheckin,
} from "../storage";
import { todayISO } from "../streaks";
import type { DeletedHabit, Store, TabId } from "../types";
import HabitsScreen from "./HabitsScreen";
import TabBar from "./TabBar";
import TodayScreen from "./TodayScreen";

type HabitsIntent = "add" | "archive" | null;
type LoadState = "loading" | "ready" | "error";

type Props = {
  user: AppUser;
  onLogout: () => void;
};

/** Сообщение об ошибке: репозиторий уже отдаёт понятный русский текст. */
function errorText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return mapDataError(error);
}

export default function HabitApp({ user, onLogout }: Props) {
  const [store, setStore] = useState<Store>({ version: 1, habits: [], checkins: {} });
  const [state, setState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("today");
  const [today, setToday] = useState(() => todayISO());
  const [habitsIntent, setHabitsIntent] = useState<HabitsIntent>(null);
  const [pendingDeletion, setPendingDeletion] = useState<DeletedHabit | null>(null);
  const [undoSeconds, setUndoSeconds] = useState(10);
  const [newDayNoticeAt, setNewDayNoticeAt] = useState<number | null>(null);
  const previousTodayRef = useRef(today);

  /** Первая загрузка и повтор по кнопке «Повторить»: данные читаются с сервера. */
  const load = useCallback(async () => {
    setState("loading");
    setLoadError(null);
    try {
      const next = await fetchStore(user.id);
      setStore(next);
      setState("ready");
    } catch (error) {
      setLoadError(errorText(error));
      setState("error");
    }
  }, [user.id]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Тихая перезагрузка: используется при ошибке записи и при возврате на вкладку. */
  const reload = useCallback(async () => {
    try {
      const next = await fetchStore(user.id);
      setStore(next);
      setSyncError(null);
    } catch (error) {
      setSyncError(errorText(error));
    }
  }, [user.id]);

  /** Запись на сервер: при ошибке показываем сообщение и перечитываем данные. */
  async function runMutation(action: () => Promise<void>) {
    try {
      await action();
      setSyncError(null);
    } catch (error) {
      setSyncError(errorText(error));
      const next = await fetchStore(user.id).catch(() => null);
      if (next) setStore(next);
    }
  }

  useEffect(() => {
    let midnightTimer: number | undefined;

    const scheduleNextMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const wait = Math.max(1_000, nextMidnight.getTime() - now.getTime() + 500);

      midnightTimer = window.setTimeout(() => {
        setToday(todayISO());
        scheduleNextMidnight();
      }, wait);
    };

    const refresh = () => {
      setToday(todayISO());
      void reload();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };

    scheduleNextMidnight();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (midnightTimer !== undefined) window.clearTimeout(midnightTimer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [reload]);

  useEffect(() => {
    if (previousTodayRef.current === today) return;
    previousTodayRef.current = today;
    setNewDayNoticeAt(Date.now());
  }, [today]);

  useEffect(() => {
    if (newDayNoticeAt === null) return;
    const hideTimer = window.setTimeout(() => setNewDayNoticeAt(null), 6_000);
    return () => window.clearTimeout(hideTimer);
  }, [newDayNoticeAt]);

  // Удаление на сервере откладывается на время «Вернуть»: если отменить, привычка остаётся цела.
  useEffect(() => {
    if (!pendingDeletion) return;

    setUndoSeconds(10);
    const deletedId = pendingDeletion.habit.id;
    const hideTimer = window.setTimeout(() => {
      setPendingDeletion(null);
      void runMutation(() => deleteHabitRow(user.id, deletedId));
    }, 10_000);
    const tickTimer = window.setInterval(
      () => setUndoSeconds((seconds) => Math.max(0, seconds - 1)),
      1_000,
    );

    return () => {
      window.clearTimeout(hideTimer);
      window.clearInterval(tickTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDeletion, user.id]);

  const activeHabits = store.habits.filter((habit) => !habit.archivedAt);
  const archivedHabits = store.habits
    .filter((habit) => habit.archivedAt)
    .sort((left, right) => (right.archivedAt ?? "").localeCompare(left.archivedAt ?? ""));

  function openHabits(intent: Exclude<HabitsIntent, null>) {
    setHabitsIntent(intent);
    setTab("habits");
  }

  function handleToggle(habitId: string) {
    const isChecked = (store.checkins[habitId] ?? []).includes(today);
    setStore((current) => toggleCheckin(current, habitId, today));
    void runMutation(() =>
      isChecked ? deleteCheckin(user.id, habitId, today) : insertCheckin(user.id, habitId, today),
    );
  }

  function handleArchive(habitId: string) {
    const archivedAt = new Date().toISOString();
    setStore((current) => archiveHabit(current, habitId));
    void runMutation(() => setHabitArchived(user.id, habitId, archivedAt));
  }

  function handleRestore(habitId: string) {
    setStore((current) => restoreHabit(current, habitId));
    void runMutation(() => setHabitArchived(user.id, habitId, null));
  }

  function handleDelete(habitId: string) {
    const result = deleteHabit(store, habitId);
    if (!result) return;
    setStore(result.store);
    setPendingDeletion(result.deleted);
  }

  function handleUndoDelete() {
    if (!pendingDeletion) return;
    setStore((current) => restoreDeletedHabit(current, pendingDeletion));
    setPendingDeletion(null);
  }

  function handleAdd(title: string): boolean {
    const nextStore = addHabit(store, title);
    if (nextStore === store) return false;
    const habit = nextStore.habits[nextStore.habits.length - 1];
    setStore(nextStore);
    void runMutation(() => insertHabit(user.id, habit, nextStore.habits.length - 1));
    return true;
  }

  function handleReset() {
    const seed = createSeedStore();
    setPendingDeletion(null);
    setNewDayNoticeAt(null);
    setStore(seed);
    void runMutation(() => replaceAll(seed));
  }

  if (state === "loading") {
    return (
      <div className="app auth">
        <header className="app__header">
          <h1 className="app__title">Habity</h1>
        </header>
        <p className="auth__hint" role="status">
          Загружаем ваши привычки…
        </p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="app auth">
        <header className="app__header">
          <h1 className="app__title">Habity</h1>
        </header>
        <p className="auth__error" role="alert">
          {loadError ?? "Не удалось загрузить данные."}
        </p>
        <Button
          type="button"
          variant="default"
          className="button button--primary auth__submit"
          onClick={() => void load()}
        >
          Повторить
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="button button--secondary"
          onClick={onLogout}
        >
          Выйти
        </Button>
      </div>
    );
  }

  return (
    <div className="app">
      {syncError && (
        <Alert className="storage-warning" role="alert">
          <span className="storage-warning__text">{syncError}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="button button--secondary storage-warning__retry"
            onClick={() => void reload()}
          >
            Повторить
          </Button>
        </Alert>
      )}
      {newDayNoticeAt !== null && (
        <Alert className="day-notice" role="status">
          <p>Новый день. Отметки за вчера сохранены — можно отмечать заново.</p>
        </Alert>
      )}
      <ImportLocalData
        userId={user.id}
        enabled={store.habits.length === 0}
        onImported={() => void reload()}
      />
      <main className="app__content">
        {tab === "today" ? (
          <TodayScreen
            habits={activeHabits}
            archivedCount={archivedHabits.length}
            checkins={store.checkins}
            today={today}
            userName={user.name}
            onToggle={handleToggle}
            onArchive={handleArchive}
            onGoToHabits={() => openHabits("add")}
            onGoToArchive={() => openHabits("archive")}
          />
        ) : (
          <HabitsScreen
            habits={activeHabits}
            archivedHabits={archivedHabits}
            checkins={store.checkins}
            today={today}
            userName={user.name}
            focusAddInput={habitsIntent === "add"}
            initialArchiveOpen={habitsIntent === "archive"}
            onAdd={handleAdd}
            onArchive={handleArchive}
            onRestore={handleRestore}
            onDelete={handleDelete}
            onLogout={onLogout}
            onReset={handleReset}
          />
        )}
      </main>
      {pendingDeletion && (
        <div className="toast" role="status" aria-live="polite" aria-atomic="true">
          <span className="toast__text">«{pendingDeletion.habit.title}» удалена</span>
          <Button
            type="button"
            className="toast__undo"
            aria-label={`Вернуть привычку «${pendingDeletion.habit.title}»`}
            onClick={handleUndoDelete}
          >
            Вернуть
            <span className="toast__timer" aria-hidden="true">
              {" "}
              · {undoSeconds} с
            </span>
          </Button>
        </div>
      )}
      <TabBar
        active={tab}
        onChange={(nextTab) => {
          setHabitsIntent(null);
          setTab(nextTab);
        }}
      />
    </div>
  );
}
