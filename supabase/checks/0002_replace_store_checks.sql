-- Habity, проверка public.replace_user_store (файл 0002).
--
-- ВАЖНО:
--   * Сначала примените 0002_replace_user_store.sql (только с согласия владельца).
--   * Проверяйте ТОЛЬКО на тестовом проекте и тестовых аккаунтах.
--   * Весь сценарий выполняется внутри begin ... rollback: в конце данные
--     возвращаются в исходное состояние, даже если какая-то проверка упала.
--   * Замените два плейсхолдера ниже на UUID двух РАЗНЫХ тестовых аккаунтов.
--     Оба аккаунта должны существовать в auth.users тестового проекта.
--   * Запускайте через psql с ON_ERROR_STOP=1 (рекомендуется) или вставьте
--     весь файл в SQL Editor одним запросом. Не запускайте по одной строке.
--
-- Что проверяется:
--   1. функция существует, security invoker, search_path зафиксирован;
--   2. EXECUTE есть у authenticated и нет у anon/service_role;
--   3. RLS включена на habits и habit_checkins;
--   4. невалидный UUID отклоняется, данные не меняются;
--   5. корректный вызов ставит 2 привычки и 1 уникальную отметку;
--   6. пустой p_habits отклоняется с 22023;
--   7. ошибка в checkins откатывает и удаление, и вставку привычек;
--   8. дубль названия отклоняется с 23505;
--   9. A не видит, не удаляет и не дополняет данные B;
--  10. anon не может вызвать функцию.
--
-- Ожидаемый итог: последний select возвращает строки, все начинаются с PASS.
-- Если есть FAIL — данные всё равно откатятся, но миграцию подключать нельзя.

begin;

-- Работаем от имени вошедшего пользователя, чтобы RLS действовала как в приложении.
set local role authenticated;

-- Накопитель результатов в рамках этой транзакции.
select set_config('habity.check_results', '', true);

-- ---------------------------------------------------------------------------
-- 1-3. Свойства функции, права EXECUTE, RLS
-- ---------------------------------------------------------------------------
do $$
declare
  v_results text := coalesce(current_setting('habity.check_results', true), '');
  v_proc oid;
  v_ok boolean;
  v_detail text;
  v_line text;
begin
  select p.oid into v_proc
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname = 'replace_user_store'
    and p.pronargs = 2;

  -- 1. Существует, security invoker, search_path зафиксирован.
  v_ok := false;
  v_detail := '';
  if v_proc is null then
    v_detail := 'функция public.replace_user_store(jsonb, jsonb) не найдена';
  else
    select (not p.prosecdef)
           and p.proconfig is not null
           and exists (select 1 from unnest(p.proconfig) as cfg where cfg like 'search_path=%')
      into v_ok
      from pg_proc p
      where p.oid = v_proc;
    if not v_ok then
      v_detail := 'ожидалось security invoker и set search_path = ''''';
    end if;
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — функция существует, security invoker, search_path зафиксирован';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 2. Права EXECUTE: только authenticated.
  v_ok := false;
  v_detail := '';
  if v_proc is null then
    v_detail := 'функция не найдена';
  else
    v_ok := has_function_privilege('authenticated', v_proc, 'execute')
            and not has_function_privilege('anon', v_proc, 'execute')
            and not has_function_privilege('service_role', v_proc, 'execute');
    if not v_ok then
      v_detail := format('authenticated=%s, anon=%s, service_role=%s',
        has_function_privilege('authenticated', v_proc, 'execute'),
        has_function_privilege('anon', v_proc, 'execute'),
        has_function_privilege('service_role', v_proc, 'execute'));
    end if;
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — EXECUTE только у authenticated, у anon/service_role нет';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 3. RLS включена на обеих таблицах.
  v_ok := false;
  v_detail := '';
  select count(*) = 2 and bool_and(c.relrowsecurity)
    into v_ok
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relname in ('habits', 'habit_checkins')
    and c.relkind = 'r';
  v_ok := coalesce(v_ok, false);
  if not v_ok then
    v_detail := 'RLS выключена хотя бы на одной таблице или таблица не найдена';
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — RLS включена на habits и habit_checkins';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  perform set_config('habity.check_results', v_results, true);
end $$;

-- ---------------------------------------------------------------------------
-- 4-9. Поведение функции и изоляция двух пользователей
-- ---------------------------------------------------------------------------
do $$
declare
  v_results text := coalesce(current_setting('habity.check_results', true), '');
  v_a uuid := '<UUID_ТЕСТОВОГО_ПОЛЬЗОВАТЕЛЯ_A>'::uuid;
  v_b uuid := '<UUID_ТЕСТОВОГО_ПОЛЬЗОВАТЕЛЯ_B>'::uuid;
  v_ok boolean;
  v_detail text;
  v_line text;
  v_h1 uuid;
  v_h2 uuid;
  v_h3 uuid;
  v_h4 uuid;
  v_h5 uuid;
  v_b_habit uuid;
  v_b_title text;
  v_base_habits bigint;
  v_base_checkins bigint;
  v_b_base_habits bigint;
  v_b_base_checkins bigint;
  v_now_habits bigint;
  v_now_checkins bigint;
  v_seen bigint;
  v_deleted integer;
  v_archived bigint;
begin
  -- A и B должны быть разными аккаунтами.
  v_ok := v_a <> v_b;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — A и B — разные тестовые аккаунты';
  if not v_ok then v_line := v_line || ' [UUID A и B совпадают]'; end if;
  v_results := v_results || E'\n' || v_line;

  -- Дальше работаем от имени A.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);

  select count(*) into v_base_habits from public.habits;
  select count(*) into v_base_checkins from public.habit_checkins;

  -- 4. Невалидный UUID: ошибка 22P02, данные не меняются.
  v_ok := false;
  v_detail := '';
  begin
    perform public.replace_user_store(
      jsonb_build_array(jsonb_build_object(
        'id', 'not-a-uuid', 'title', 'Плохая привычка', 'position', 0)),
      '[]'::jsonb);
    raise exception 'unexpected success' using errcode = 'P0001';
  exception
    when sqlstate '22P02' then v_ok := true;
    when sqlstate 'P0001' then v_detail := 'вызов неожиданно прошёл';
    when others then v_detail := sqlstate || ': ' || sqlerrm;
  end;
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  if v_ok and (v_now_habits <> v_base_habits or v_now_checkins <> v_base_checkins) then
    v_ok := false;
    v_detail := format('количество изменилось: %s/%s -> %s/%s',
      v_base_habits, v_base_checkins, v_now_habits, v_now_checkins);
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — невалидный UUID отклонён (22P02), данные A не изменились';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 5. Корректная замена: 2 привычки, 1 уникальная отметка, архив сохранён.
  v_h1 := gen_random_uuid();
  v_h2 := gen_random_uuid();
  v_ok := false;
  v_detail := '';
  begin
    perform public.replace_user_store(
      jsonb_build_array(
        jsonb_build_object('id', v_h1::text, 'title', 'Тестовая привычка 1',
                           'position', 0, 'created_at', '2026-01-01T00:00:00Z'),
        jsonb_build_object('id', v_h2::text, 'title', 'Тестовая привычка 2',
                           'position', 1, 'archived_at', '2026-02-01T00:00:00Z')
      ),
      jsonb_build_array(
        jsonb_build_object('habit_id', v_h1::text, 'checkin_date', '2026-01-01'),
        jsonb_build_object('habit_id', v_h1::text, 'checkin_date', '2026-01-01')
      ));
  exception
    when others then v_detail := sqlstate || ': ' || sqlerrm;
  end;
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  select count(*) into v_archived
    from public.habits where id = v_h2 and archived_at is not null;
  if v_detail = '' then
    v_ok := v_now_habits = 2 and v_now_checkins = 1 and v_archived = 1;
    if not v_ok then
      v_detail := format('получено %s привычек, %s отметок, архивных=%s; ожидалось 2/1/1',
        v_now_habits, v_now_checkins, v_archived);
    end if;
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — корректная замена даёт 2 привычки, 1 отметку, архив сохраняется';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;
  -- Для следующих проверок сравниваем уже с фактическим состоянием после замены.
  v_base_habits := v_now_habits;
  v_base_checkins := v_now_checkins;

  -- 6. Пустой p_habits: ошибка 22023, данные не меняются.
  v_ok := false;
  v_detail := '';
  begin
    perform public.replace_user_store('[]'::jsonb, '[]'::jsonb);
    raise exception 'unexpected success' using errcode = 'P0001';
  exception
    when sqlstate '22023' then v_ok := true;
    when sqlstate 'P0001' then v_detail := 'вызов неожиданно прошёл';
    when others then v_detail := sqlstate || ': ' || sqlerrm;
  end;
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  if v_ok and (v_now_habits <> v_base_habits or v_now_checkins <> v_base_checkins) then
    v_ok := false;
    v_detail := format('количество изменилось: %s/%s -> %s/%s',
      v_base_habits, v_base_checkins, v_now_habits, v_now_checkins);
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — пустой p_habits отклонён (22023), данные A не изменились';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 7. Ошибка на этапе checkins откатывает и удаление, и вставку привычек.
  v_h3 := gen_random_uuid();
  v_ok := false;
  v_detail := '';
  begin
    perform public.replace_user_store(
      jsonb_build_array(jsonb_build_object(
        'id', v_h3::text, 'title', 'Привычка для отката', 'position', 0)),
      jsonb_build_array(jsonb_build_object(
        'habit_id', v_h3::text, 'checkin_date', 'not-a-date')));
    raise exception 'unexpected success' using errcode = 'P0001';
  exception
    when sqlstate '22007' or sqlstate '22008' then v_ok := true;
    when sqlstate 'P0001' then v_detail := 'вызов неожиданно прошёл';
    when others then v_detail := sqlstate || ': ' || sqlerrm;
  end;
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  select count(*) into v_seen from public.habits where id = v_h3;
  if v_ok and (v_now_habits <> v_base_habits
               or v_now_checkins <> v_base_checkins
               or v_seen <> 0) then
    v_ok := false;
    v_detail := format('после ошибки %s/%s (ожидалось %s/%s), h3 существует=%s',
      v_now_habits, v_now_checkins, v_base_habits, v_base_checkins, v_seen);
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — ошибка checkins откатила удаление и вставку привычек';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 8. Дубль названия без учёта регистра и пробелов: 23505, данные не меняются.
  v_h4 := gen_random_uuid();
  v_h5 := gen_random_uuid();
  v_ok := false;
  v_detail := '';
  begin
    perform public.replace_user_store(
      jsonb_build_array(
        jsonb_build_object('id', v_h4::text, 'title', 'Дубль', 'position', 0),
        jsonb_build_object('id', v_h5::text, 'title', '  дубль  ', 'position', 1)),
      '[]'::jsonb);
    raise exception 'unexpected success' using errcode = 'P0001';
  exception
    when sqlstate '23505' then v_ok := true;
    when sqlstate 'P0001' then v_detail := 'вызов неожиданно прошёл';
    when others then v_detail := sqlstate || ': ' || sqlerrm;
  end;
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  if v_ok and (v_now_habits <> v_base_habits or v_now_checkins <> v_base_checkins) then
    v_ok := false;
    v_detail := format('количество изменилось: %s/%s -> %s/%s',
      v_base_habits, v_base_checkins, v_now_habits, v_now_checkins);
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — дубль названия отклонён (23505), данные A не изменились';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 9a. Готовим данные B: одна тестовая привычка.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  v_b_habit := gen_random_uuid();
  v_b_title := 'Тест B ' || left(v_b_habit::text, 8);
  insert into public.habits (id, title, position)
    values (v_b_habit, v_b_title, 0);
  select count(*) into v_b_base_habits from public.habits;
  select count(*) into v_b_base_checkins from public.habit_checkins;

  -- Возвращаемся к A.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);

  -- 9b. A не видит привычку B.
  select count(*) into v_seen from public.habits where id = v_b_habit;
  v_ok := v_seen = 0;
  v_detail := case when v_ok then '' else format('A видит %s строк(и) B', v_seen) end;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — A не видит привычку B';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 9c. A не может удалить привычку B напрямую: RLS отфильтрует строку.
  delete from public.habits where id = v_b_habit;
  get diagnostics v_deleted = row_count;
  v_ok := v_deleted = 0;
  v_detail := case when v_ok then '' else format('удалено строк: %s', v_deleted) end;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — прямое удаление чужой привычки затронуло 0 строк';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 9d. A не может добавить отметку к привычке B через функцию.
  v_ok := false;
  v_detail := '';
  begin
    perform public.replace_user_store(
      jsonb_build_array(jsonb_build_object(
        'id', gen_random_uuid()::text, 'title', 'A пытается', 'position', 0)),
      jsonb_build_array(jsonb_build_object(
        'habit_id', v_b_habit::text, 'checkin_date', '2026-01-01')));
    raise exception 'unexpected success' using errcode = 'P0001';
  exception
    when sqlstate '42501' then v_ok := true;
    when sqlstate 'P0001' then v_detail := 'вызов неожиданно прошёл';
    when others then v_detail := sqlstate || ': ' || sqlerrm;
  end;
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  if v_ok and (v_now_habits <> v_base_habits or v_now_checkins <> v_base_checkins) then
    v_ok := false;
    v_detail := format('данные A изменились: %s/%s -> %s/%s',
      v_base_habits, v_base_checkins, v_now_habits, v_now_checkins);
  end if;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — чужая отметка отклонена (42501), данные A не изменились';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- 9e. Данные B не изменились после попыток A.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  v_ok := v_now_habits = v_b_base_habits and v_now_checkins = v_b_base_checkins;
  v_detail := case when v_ok then ''
    else format('B было %s/%s, стало %s/%s',
      v_b_base_habits, v_b_base_checkins, v_now_habits, v_now_checkins) end;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — данные B не изменились';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  -- Возвращаемся к A и проверяем, что его набор тоже цел.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  select count(*) into v_now_habits from public.habits;
  select count(*) into v_now_checkins from public.habit_checkins;
  v_ok := v_now_habits = v_base_habits and v_now_checkins = v_base_checkins;
  v_detail := case when v_ok then ''
    else format('A было %s/%s, стало %s/%s',
      v_base_habits, v_base_checkins, v_now_habits, v_now_checkins) end;
  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — итоговое состояние A не изменилось';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;

  perform set_config('habity.check_results', v_results, true);
end $$;

-- ---------------------------------------------------------------------------
-- 10. anon не может вызвать функцию
-- ---------------------------------------------------------------------------
do $$
declare
  v_results text := coalesce(current_setting('habity.check_results', true), '');
  v_ok boolean := false;
  v_detail text := '';
  v_line text;
begin
  begin
    set local role anon;
    begin
      perform public.replace_user_store(
        jsonb_build_array(jsonb_build_object(
          'id', gen_random_uuid()::text, 'title', 'anon test', 'position', 0)),
        '[]'::jsonb);
      raise exception 'unexpected success' using errcode = 'P0001';
    exception
      when sqlstate '42501' then v_ok := true;
      when sqlstate 'P0001' then v_detail := 'вызов неожиданно прошёл';
      when others then v_detail := sqlstate || ': ' || sqlerrm;
    end;
  exception
    when others then
      v_detail := 'не удалось переключиться на anon: ' || sqlstate || ': ' || sqlerrm;
  end;

  v_line := (case when v_ok then 'PASS' else 'FAIL' end)
    || ' — anon не может вызвать replace_user_store';
  if v_detail <> '' then v_line := v_line || ' [' || v_detail || ']'; end if;
  v_results := v_results || E'\n' || v_line;
  perform set_config('habity.check_results', v_results, true);
end $$;

-- Возвращаем роль сессии; данные всё равно откатываются ниже.
reset role;

-- Итоговая таблица: каждая строка должна начинаться с PASS.
select current_setting('habity.check_results', true) as check_results;

rollback;
