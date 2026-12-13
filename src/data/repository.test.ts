import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Store } from "@/types";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/supabase", () => ({
  supabase: { rpc: mocks.rpc },
}));

import { replaceAll } from "./repository";

const CREATED = "2026-01-01T10:00:00.000Z";
const ARCHIVED = "2026-02-01T10:00:00.000Z";

function store(): Store {
  return {
    version: 1,
    habits: [
      { id: "h-1", title: "Вода", createdAt: CREATED },
      { id: "h-2", title: "Сон", createdAt: CREATED, archivedAt: ARCHIVED },
    ],
    checkins: { "h-1": ["2026-01-02", "2026-01-01"], "h-2": ["2026-01-03"] },
  };
}

beforeEach(() => {
  mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null });
});

describe("replaceAll", () => {
  it("вызывает один RPC replace_user_store с привычками и отметками", async () => {
    await replaceAll(store());

    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("replace_user_store", {
      p_habits: [
        {
          id: "h-1",
          title: "Вода",
          position: 0,
          created_at: CREATED,
          archived_at: null,
        },
        {
          id: "h-2",
          title: "Сон",
          position: 1,
          created_at: CREATED,
          archived_at: ARCHIVED,
        },
      ],
      p_checkins: [
        { habit_id: "h-1", checkin_date: "2026-01-02" },
        { habit_id: "h-1", checkin_date: "2026-01-01" },
        { habit_id: "h-2", checkin_date: "2026-01-03" },
      ],
    });
  });

  it("не отправляет user_id: владельца определяет auth.uid()", async () => {
    await replaceAll(store());

    const args = mocks.rpc.mock.calls[0]?.[1];
    expect(JSON.stringify(args)).not.toContain("user_id");
  });

  it("отклоняет пустой набор, не обращаясь к серверу", async () => {
    await expect(replaceAll({ version: 1, habits: [], checkins: {} })).rejects.toThrow(
      "Нельзя сохранить пустой список привычек: добавьте хотя бы одну.",
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("ошибка RLS 42501 превращается в сообщение о правах", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "new row violates row-level security policy" },
    });

    await expect(replaceAll(store())).rejects.toThrow(
      "Сервер отклонил запрос: нет прав на эту запись.",
    );
  });

  it("дубль названия 23505 превращается в понятное сообщение", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });

    await expect(replaceAll(store())).rejects.toThrow("Такая привычка уже есть в списке.");
  });

  it("сетевая ошибка превращается в сообщение о связи", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "", message: "TypeError: Failed to fetch" },
    });

    await expect(replaceAll(store())).rejects.toThrow(
      "Нет связи с сервером. Проверьте интернет и попробуйте снова.",
    );
  });

  it("отсутствие функции в schema cache (PGRST202) сообщает о недоступной серверной функции", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "PGRST202",
        message:
          "Could not find the function public.replace_user_store(p_checkins, p_habits) in the schema cache",
      },
    });

    await expect(replaceAll(store())).rejects.toThrow(
      "Серверная функция замены данных недоступна или ещё не обновилась. Попробуйте позже.",
    );
  });

  it("неизвестная ошибка RPC превращается в общее сообщение", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: "internal error" },
    });

    await expect(replaceAll(store())).rejects.toThrow(
      "Не удалось получить данные с сервера. Попробуйте обновить страницу.",
    );
  });
});
