import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Session } from "../auth";
import { createSeedStore } from "../seed";
import {
  addHabit,
  archiveHabit,
  deleteHabit,
  loadStoreResult,
  restoreDeletedHabit,
  restoreHabit,
  saveStore,
  storageKey,
  toggleCheckin,
} from "../storage";
import type { SaveFailureReason } from "../storage";
import { todayISO } from "../streaks";
import type { DeletedHabit, Store, TabId } from "../types";
import HabitsScreen from "./HabitsScreen";
import TabBar from "./TabBar";
import TodayScreen from "./TodayScreen";

type HabitsIntent = "add" | "archive" | null;

type Props = {
  user: Session;
  onLogout: () => void;
};

export default function HabitApp({ user, onLogout }: Props) {
  const [initialLoad] = useState(() => loadStoreResult(user.key));
  const [store, setStore] = useState<Store>(initialLoad.store);
  const [tab, setTab] = useState<TabId>("today");
  const [today, setToday] = useState(() => todayISO());
  const [habitsIntent, setHabitsIntent] = useState<HabitsIntent>(null);
  const [pendingDeletion, setPendingDeletion] = useState<DeletedHabit | null>(null);
  const [undoSeconds, setUndoSeconds] = useState(10);
  const [saveFailure, setSaveFailure] = useState<SaveFailureReason | null>(null);
  const [dataNotice, setDataNotice] = useState(initialLoad.recovered);
  const [newDayNoticeAt, setNewDayNoticeAt] = useState<number | null>(null);
  const previousTodayRef = useRef(today);

  useEffect(() => {
    const result = saveStore(user.key, store);
    setSaveFailure(result.ok ? null : result.reason);
  }, [user.key, store]);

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

    const refreshToday = () => setToday(todayISO());
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshToday();
    };

    scheduleNextMidnight();
    window.addEventListener("focus", refreshToday);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (midnightTimer !== undefined) window.clearTimeout(midnightTimer);
      window.removeEventListener("focus", refreshToday);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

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

  useEffect(() => {
    const activeKey = storageKey(user.key);
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== activeKey) return;

      const result = loadStoreResult(user.key);
      setStore(result.store);
      if (result.recovered) setDataNotice(true);
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [user.key]);

  useEffect(() => {
    if (!pendingDeletion) return;

    setUndoSeconds(10);
    const hideTimer = window.setTimeout(() => setPendingDeletion(null), 10_000);
    const tickTimer = window.setInterval(
      () => setUndoSeconds((seconds) => Math.max(0, seconds - 1)),
      1_000,
    );

    return () => {
      window.clearTimeout(hideTimer);
      window.clearInterval(tickTimer);
    };
  }, [pendingDeletion]);

  const activeHabits = store.habits.filter((habit) => !habit.archivedAt);
  const archivedHabits = store.habits
    .filter((habit) => habit.archivedAt)
    .sort((left, right) => (right.archivedAt ?? "").localeCompare(left.archivedAt ?? ""));

  function openHabits(intent: Exclude<HabitsIntent, null>) {
    setHabitsIntent(intent);
    setTab("habits");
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
    setStore(nextStore);
    return true;
  }

  function handleRetrySave() {
    const result = saveStore(user.key, store);
    setSaveFailure(result.ok ? null : result.reason);
  }

  return (
    <div className="app">
      {dataNotice && (
        <Alert className="data-notice" role="alert">
          <p className="data-notice__text">
            Сохранённые данные не удалось прочитать. Загружен чистый набор из 5 привычек — старые
            отметки не восстановить.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="button button--secondary data-notice__close"
            onClick={() => setDataNotice(false)}
          >
            Понятно
          </Button>
        </Alert>
      )}
      {saveFailure && (
        <Alert className="storage-warning" role="alert">
          <span className="storage-warning__text">
            {saveFailure === "quota"
              ? "Не удалось сохранить данные: в хранилище браузера закончилось место. Изменения останутся только до перезагрузки страницы."
              : "Не удалось сохранить данные: браузер запретил запись. Изменения останутся только до перезагрузки страницы."}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="button button--secondary storage-warning__retry"
            onClick={handleRetrySave}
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
      <main className="app__content">
        {tab === "today" ? (
          <TodayScreen
            habits={activeHabits}
            archivedCount={archivedHabits.length}
            checkins={store.checkins}
            today={today}
            userName={user.name}
            onToggle={(habitId) => setStore((current) => toggleCheckin(current, habitId, today))}
            onArchive={(habitId) => setStore((current) => archiveHabit(current, habitId))}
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
            onArchive={(habitId) => setStore((current) => archiveHabit(current, habitId))}
            onRestore={(habitId) => setStore((current) => restoreHabit(current, habitId))}
            onDelete={handleDelete}
            onLogout={onLogout}
            onReset={() => {
              setPendingDeletion(null);
              setDataNotice(false);
              setNewDayNoticeAt(null);
              setStore(createSeedStore());
            }}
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
