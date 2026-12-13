import { supabase } from "@/lib/supabase";
import type { Store } from "@/types";
import {
  habitToRow,
  rowsToStore,
  storeToReplaceArgs,
  type CheckinRow,
  type HabitRow,
} from "./map";

const NETWORK_MESSAGE = "Нет связи с сервером. Проверьте интернет и попробуйте снова.";
const RIGHTS_MESSAGE = "Сервер отклонил запрос: нет прав на эту запись.";
const DUPLICATE_MESSAGE = "Такая привычка уже есть в списке.";
const UNKNOWN_MESSAGE = "Не удалось получить данные с сервера. Попробуйте обновить страницу.";
const UNAVAILABLE_MESSAGE =
  "Серверная функция замены данных недоступна или ещё не обновилась. Попробуйте позже.";
const EMPTY_STORE_MESSAGE = "Нельзя сохранить пустой список привычек: добавьте хотя бы одну.";

/** Ошибки базы превращаются в понятные русские сообщения. */
export function mapDataError(error: unknown): string {
  const message = readErrorMessage(error);
  const code = (error as { code?: string } | null)?.code ?? "";
  if (code === "PGRST202" || /could not find the function|schema cache/i.test(message)) {
    return UNAVAILABLE_MESSAGE;
  }
  if (code === "42501" || /row-level security|permission denied/i.test(message)) return RIGHTS_MESSAGE;
  if (code === "23505" || /duplicate key/i.test(message)) return DUPLICATE_MESSAGE;
  if (/failed to fetch|networkerror|timeout|load failed/i.test(message)) return NETWORK_MESSAGE;
  return UNKNOWN_MESSAGE;
}

/** Ошибки Supabase — обычные объекты, поэтому message читаем не только у Error. */
function readErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return String(error ?? "");
}

function throwDataError(error: unknown): never {
  throw new Error(mapDataError(error));
}

/** Читает привычки и отметки пользователя. RLS отдаёт только его собственные строки. */
export async function fetchStore(userId: string): Promise<Store> {
  const habitsResponse = await supabase
    .from("habits")
    .select("id,title,position,created_at,archived_at")
    .eq("user_id", userId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (habitsResponse.error) throwDataError(habitsResponse.error);

  const checkinsResponse = await supabase
    .from("habit_checkins")
    .select("habit_id,checkin_date")
    .eq("user_id", userId);
  if (checkinsResponse.error) throwDataError(checkinsResponse.error);

  return rowsToStore(
    (habitsResponse.data ?? []) as HabitRow[],
    (checkinsResponse.data ?? []) as CheckinRow[],
  );
}

/** Количество привычек и отметок на сервере: используется для сверки после импорта. */
export async function fetchCounts(userId: string): Promise<{ habits: number; checkins: number }> {
  const habitsResponse = await supabase
    .from("habits")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (habitsResponse.error) throwDataError(habitsResponse.error);

  const checkinsResponse = await supabase
    .from("habit_checkins")
    .select("habit_id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (checkinsResponse.error) throwDataError(checkinsResponse.error);

  return { habits: habitsResponse.count ?? 0, checkins: checkinsResponse.count ?? 0 };
}

/** Добавляет привычку в конец списка. */
export async function insertHabit(
  userId: string,
  habit: { id: string; title: string; createdAt: string },
  position: number,
): Promise<void> {
  const response = await supabase
    .from("habits")
    .insert(habitToRow(userId, habit, position))
    .select("id");
  if (response.error) throwDataError(response.error);
}

/** Убирает привычку в архив или возвращает её обратно. */
export async function setHabitArchived(
  userId: string,
  habitId: string,
  archivedAt: string | null,
): Promise<void> {
  const response = await supabase
    .from("habits")
    .update({ archived_at: archivedAt })
    .eq("id", habitId)
    .eq("user_id", userId)
    .select("id");
  if (response.error) throwDataError(response.error);
}

/** Безвозвратно удаляет привычку; отметки уходят каскадом. */
export async function deleteHabitRow(userId: string, habitId: string): Promise<void> {
  const response = await supabase.from("habits").delete().eq("id", habitId).eq("user_id", userId);
  if (response.error) throwDataError(response.error);
}

/** Ставит отметку за дату; повторная вставка не считается ошибкой. */
export async function insertCheckin(
  userId: string,
  habitId: string,
  date: string,
): Promise<void> {
  const response = await supabase
    .from("habit_checkins")
    .upsert(
      { user_id: userId, habit_id: habitId, checkin_date: date },
      { onConflict: "habit_id,checkin_date", ignoreDuplicates: true },
    );
  if (response.error) throwDataError(response.error);
}

/** Снимает отметку за дату. */
export async function deleteCheckin(
  userId: string,
  habitId: string,
  date: string,
): Promise<void> {
  const response = await supabase
    .from("habit_checkins")
    .delete()
    .eq("habit_id", habitId)
    .eq("checkin_date", date)
    .eq("user_id", userId);
  if (response.error) throwDataError(response.error);
}

/**
 * Полностью заменяет набор данных пользователя одной транзакцией.
 * Владелец берётся из auth.uid() на сервере, поэтому user_id не передаётся.
 * Пустой набор отклоняется и на клиенте, и в самой функции.
 */
export async function replaceAll(store: Store): Promise<void> {
  if (store.habits.length === 0) {
    throw new Error(EMPTY_STORE_MESSAGE);
  }

  const response = await supabase.rpc("replace_user_store", storeToReplaceArgs(store));
  if (response.error) throwDataError(response.error);
}
