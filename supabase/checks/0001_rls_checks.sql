-- Habity, этап Э1: ручная проверка RLS для public.habits и public.habit_checkins.
--
-- Как пользоваться:
--   1. Выполните подготовительный запрос в конце файла и скопируйте UUID двух
--      подтверждённых пользователей: A — владелец данных, B — «чужой».
--      Также нужны UUID привычки A и привычки B (запрос в конце файла).
--   2. Подставьте значения вместо <UUID_A>, <UUID_B>, <UUID_A_HABIT>, <UUID_B_HABIT>.
--   3. Выполняйте проверки по одной (выделить блок и Run). Каждый блок — своя
--      транзакция с rollback: после проверки данные в базе не остаются.
--
-- Ожидаемый результат: у пользователя A операции проходят только со своими
-- строками; чужие строки недоступны ни на чтение, ни на запись, ни на удаление.

-- Подготовка тестовых данных: по одной привычке для A и для B.
-- Выполняется от имени postgres, то есть в обход RLS — это подготовка, а не проверка.
insert into public.habits (user_id, title, position)
select '<UUID_A>', 'Тестовая привычка A', 0
where not exists (
  select 1 from public.habits where user_id = '<UUID_A>' and title = 'Тестовая привычка A'
);

insert into public.habits (user_id, title, position)
select '<UUID_B>', 'Тестовая привычка B', 0
where not exists (
  select 1 from public.habits where user_id = '<UUID_B>' and title = 'Тестовая привычка B'
);

-- Проверка 1. A видит только свои привычки и отметки.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<UUID_A>","role":"authenticated"}', true);

select count(*) as habits_of_a from public.habits;                                 -- только привычки A
select count(*) as foreign_rows from public.habits where user_id <> auth.uid();    -- 0
select count(*) as checkins_of_a from public.habit_checkins;                       -- только отметки A
select count(*) as foreign_checkins from public.habit_checkins
  join public.habits h on h.id = habit_id
  where h.user_id <> auth.uid();                                                   -- 0
rollback;

-- Проверка 2. A может создать, изменить и удалить свою привычку.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<UUID_A>","role":"authenticated"}', true);

insert into public.habits (title, position) values ('Проверка RLS', 999) returning id;  -- успех
update public.habits set title = 'Проверка RLS 2' where title = 'Проверка RLS';         -- 1 строка
delete from public.habits where title = 'Проверка RLS 2';                                -- 1 строка
rollback;

-- Проверка 3. Чужие привычки недоступны (savepoint нужен, чтобы ошибка INSERT
-- не прервала всю транзакцию).
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<UUID_A>","role":"authenticated"}', true);

savepoint before_foreign_insert;
insert into public.habits (user_id, title, position) values ('<UUID_B>', 'Чужая', 0);  -- ошибка RLS
rollback to savepoint before_foreign_insert;

update public.habits set title = 'Взлом' where user_id = '<UUID_B>';  -- 0 строк
delete from public.habits where user_id = '<UUID_B>';                 -- 0 строк
rollback;

-- Проверка 4. Отметки: к своей привычке можно, к чужой нельзя.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<UUID_A>","role":"authenticated"}', true);

insert into public.habit_checkins (habit_id, user_id, checkin_date)
  values ('<UUID_A_HABIT>', '<UUID_A>', current_date);  -- успех

savepoint before_foreign_habit;
insert into public.habit_checkins (habit_id, user_id, checkin_date)
  values ('<UUID_B_HABIT>', '<UUID_A>', current_date);  -- ошибка RLS: привычка чужая
rollback to savepoint before_foreign_habit;

savepoint before_foreign_user;
insert into public.habit_checkins (habit_id, user_id, checkin_date)
  values ('<UUID_A_HABIT>', '<UUID_B>', current_date);  -- ошибка RLS: user_id не совпадает
rollback to savepoint before_foreign_user;

update public.habit_checkins set checkin_date = checkin_date + 1 where user_id = '<UUID_B>';  -- 0 строк
delete from public.habit_checkins where user_id = '<UUID_B>';                                  -- 0 строк
rollback;

-- Проверка 5. Без входа (роль anon) данные недоступны.
begin;
set local role anon;
select count(*) from public.habits;          -- 0 строк или ошибка доступа
select count(*) from public.habit_checkins;  -- 0 строк или ошибка доступа
rollback;

-- Проверка 6. Итоговая сверка по базе: сколько привычек и отметок у каждого пользователя.
select u.email, count(distinct h.id) as habits, count(c.habit_id) as checkins
from auth.users u
left join public.habits h on h.user_id = u.id
left join public.habit_checkins c on c.user_id = u.id
group by u.email
order by u.email;

-- Подготовительный запрос: UUID пользователей, их привычек и отметок.
select u.id as user_id, u.email, h.id as habit_id, h.title,
       (select count(*) from public.habit_checkins c where c.habit_id = h.id) as checkins
from auth.users u
left join public.habits h on h.user_id = u.id
order by u.email, h.position;
