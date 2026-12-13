-- Habity, этап P0: атомарная замена набора данных пользователя.
--
-- ВАЖНО: этот файл — предложение. Он НЕ применён к Supabase.
-- Применять только после отдельного согласия владельца проекта.
--
-- Зачем нужна функция:
--   Сейчас replaceAll в src/data/repository.ts делает три отдельных запроса:
--   удалить привычки -> вставить привычки -> вставить отметки. Если второй или
--   третий запрос упадёт, старые данные уже удалены, и пользователь останется
--   с пустым или частичным набором.
--
--   Функция ниже выполняет всё одной транзакцией. PostgreSQL либо применяет
--   удаление, вставку привычек и вставку отметок целиком, либо откатывает всё.
--
-- Что она делает:
--   1. Берёт user_id только из auth.uid(), а не из аргументов: подменить
--      владельца через тело запроса нельзя.
--   2. Удаляет привычки текущего пользователя. Отметки удаляются каскадом.
--   3. Вставляет привычки из p_habits, сохраняя id, title, position,
--      created_at и archived_at.
--   4. Вставляет отметки из p_checkins. Дубликаты игнорируются.
--   5. При любой ошибке (невалидный UUID, чужая привычка, слишком длинное
--      название) откатывается вся операция, включая удаление.
--
-- RLS остаётся включённой: функция security invoker, поэтому политики
-- habits_*_own и checkins_*_own проверяют каждую строку как обычно.
-- service_role не используется.
--
-- Применение через Supabase CLI (db push / migration up) и GitHub integration:
-- каждый файл миграции выполняется в одной транзакции, если в первой строке нет
-- директивы "-- pg-delta: transaction=false". В этом файле такой директивы нет,
-- поэтому begin/commit внутри файла не нужны и могут навредить.
-- При ручном запуске в SQL Editor выполните файл одной порцией либо оберните
-- его в begin/commit в самом редакторе, но не меняйте сам файл миграции.

create or replace function public.replace_user_store(
  p_habits jsonb,
  p_checkins jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'replace_user_store: пользователь не вошёл'
      using errcode = '42501';
  end if;

  if p_habits is null or jsonb_typeof(p_habits) <> 'array' then
    raise exception 'replace_user_store: p_habits должен быть JSON-массивом'
      using errcode = '22023';
  end if;

  if p_checkins is null or jsonb_typeof(p_checkins) <> 'array' then
    raise exception 'replace_user_store: p_checkins должен быть JSON-массивом'
      using errcode = '22023';
  end if;

  -- Пустой набор запрещён: иначе случайный вызов удалил бы все привычки.
  -- Для намеренной очистки нужна отдельная явная операция.
  if jsonb_array_length(p_habits) = 0 then
    raise exception 'replace_user_store: пустой набор привычек запрещён'
      using errcode = '22023';
  end if;

  -- Сериализуем замену для одного пользователя: два одновременных вызова
  -- не должны смешать наборы. Блокировка снимется в конце транзакции.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  -- Удаление и вставки ниже — одна транзакция вызова функции.
  delete from public.habits
  where user_id = v_user_id;

  insert into public.habits (id, user_id, title, position, created_at, archived_at)
  select
    (item.value ->> 'id')::uuid,
    v_user_id,
    item.value ->> 'title',
    coalesce((item.value ->> 'position')::integer, 0),
    coalesce(
      nullif(item.value ->> 'created_at', '')::timestamptz,
      now()
    ),
    nullif(item.value ->> 'archived_at', '')::timestamptz
  from jsonb_array_elements(p_habits) as item(value);

  insert into public.habit_checkins (habit_id, user_id, checkin_date)
  select
    (item.value ->> 'habit_id')::uuid,
    v_user_id,
    (item.value ->> 'checkin_date')::date
  from jsonb_array_elements(p_checkins) as item(value)
  on conflict (habit_id, checkin_date) do nothing;
end;
$$;

comment on function public.replace_user_store(jsonb, jsonb) is
  'Атомарно заменяет привычки и отметки текущего пользователя. Пустой набор привычек запрещён. Вызывать только после проверки на тестовом аккаунте.';

-- По умолчанию PostgreSQL разрешает выполнение функции всем ролям,
-- а Supabase дополнительно выдаёт execute ролям anon, authenticated и
-- service_role через default privileges. Оставляем только вошедшим
-- пользователям: public, anon и service_role отзываем.
revoke all on function public.replace_user_store(jsonb, jsonb) from public;
revoke all on function public.replace_user_store(jsonb, jsonb) from anon;
revoke all on function public.replace_user_store(jsonb, jsonb) from service_role;
grant execute on function public.replace_user_store(jsonb, jsonb) to authenticated;
