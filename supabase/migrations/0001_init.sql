-- Habity, этап Э1: схема данных и Row Level Security.
-- Применять в Supabase -> SQL Editor (целиком, одним запуском).
-- Проверка политик после применения: supabase/checks/0001_rls_checks.sql

-- Привычки пользователя. position сохраняет порядок, в котором привычки
-- показывались до перехода на сервер (нужен для «Вернуть» на исходное место).
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint habits_title_length check (char_length(btrim(title)) between 1 and 60)
);

create index if not exists habits_user_position_idx
  on public.habits (user_id, position, created_at);

-- Правило «дубликаты не добавляются» из storage.ts: сравнение без учёта регистра
-- и повторных пробелов, включая архивные привычки (они остаются в таблице).
create unique index if not exists habits_title_per_user_idx
  on public.habits (user_id, lower(regexp_replace(btrim(title), '\s+', ' ', 'g')));

-- Отметки выполнения: одна отметка на привычку и дату.
create table if not exists public.habit_checkins (
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  checkin_date date not null,
  primary key (habit_id, checkin_date)
);

create index if not exists habit_checkins_user_idx
  on public.habit_checkins (user_id);

alter table public.habits enable row level security;
alter table public.habit_checkins enable row level security;

-- Доступ только вошедшим пользователям; без входа таблицы недоступны.
revoke all on public.habits from anon;
revoke all on public.habit_checkins from anon;
grant select, insert, update, delete on public.habits to authenticated;
grant select, insert, update, delete on public.habit_checkins to authenticated;

-- Привычки: пользователь работает только со строками, где он владелец.
create policy habits_select_own on public.habits
  for select to authenticated
  using (auth.uid() = user_id);

create policy habits_insert_own on public.habits
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy habits_update_own on public.habits
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy habits_delete_own on public.habits
  for delete to authenticated
  using (auth.uid() = user_id);

-- Отметки: принадлежность проверяется дважды — по user_id и по владельцу
-- привычки, поэтому отметку нельзя поставить или прочитать у чужой привычки.
create policy checkins_select_own on public.habit_checkins
  for select to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create policy checkins_insert_own on public.habit_checkins
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create policy checkins_update_own on public.habit_checkins
  for update to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create policy checkins_delete_own on public.habit_checkins
  for delete to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );
