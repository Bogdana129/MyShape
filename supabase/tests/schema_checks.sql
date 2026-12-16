-- MyShape: перевірка схеми після міграції extend_schema_to_15_tables.
-- Структура, зв'язки, індекси, права, валідація даних, RLS і каскадне видалення.
--
-- Запуск: увесь файл одним запитом через Supabase MCP (execute_sql).
-- Файл — один блок DO, тобто одна транзакція. Наприкінці блок навмисно кидає
-- виняток, тож усі тестові дані й тимчасова функція відкочуються.
-- Як читати результат (це завжди текст помилки):
--   «SCHEMA CHECKS PASSED» — усі перевірки пройдено;
--   «FAIL: …» або будь-яке інше повідомлення — перша невдала перевірка.

do $test$
declare
  a            constant uuid := '00000000-0000-4000-8000-00000000000a';
  b            constant uuid := '00000000-0000-4000-8000-00000000000b';
  stranger     constant uuid := '00000000-0000-4000-8000-0000000000ff';
  meal_a       constant uuid := '10000000-0000-4000-8000-000000000001';
  product_a    constant text := '20000000-0000-4000-8000-000000000001';
  product_b    constant text := '20000000-0000-4000-8000-000000000002';
  catalog_id   constant text := 'catalog-schema-check';
  category_1   constant uuid := '30000000-0000-4000-8000-000000000001';
  diet_1       constant uuid := '40000000-0000-4000-8000-000000000001';
  workout_a    constant uuid := '50000000-0000-4000-8000-000000000001';
  exercise_sys constant uuid := '60000000-0000-4000-8000-000000000001';
  goal_a       constant uuid := '70000000-0000-4000-8000-000000000001';

  all_tables constant text[] := array[
    'profiles', 'goals', 'weight_history', 'products', 'categories', 'meals',
    'meal_items', 'diets', 'user_diets', 'workouts', 'exercises',
    'workout_exercises', 'water_intake', 'meal_plans', 'notifications'];
  user_tables constant text[] := array[
    'profiles', 'goals', 'weight_history', 'meals', 'user_diets', 'workouts',
    'water_intake', 'meal_plans', 'notifications'];
  updated_at_tables constant text[] := array[
    'profiles', 'categories', 'products', 'goals', 'meals', 'meal_items', 'diets',
    'user_diets', 'workouts', 'exercises', 'workout_exercises', 'meal_plans'];

  t text;
  r record;
  n integer;
  d date;
  ts timestamptz;
begin
  -- Допоміжна функція: запит має впасти саме з цим SQLSTATE
  execute $ddl$
    create function pg_temp.expect_error(p_label text, p_sql text, p_state text)
    returns void language plpgsql as $fn$
    declare raised boolean := false;
    begin
      begin
        execute p_sql;
      exception when others then
        if sqlstate <> p_state then
          raise exception 'FAIL: % — очікувалась помилка %, отримано %: %',
            p_label, p_state, sqlstate, sqlerrm;
        end if;
        raised := true;
      end;
      if not raised then
        raise exception 'FAIL: % — очікувалась помилка %, але запит пройшов', p_label, p_state;
      end if;
    end $fn$
  $ddl$;

  -- ASSERT можна вимкнути (plpgsql.check_asserts = off), і тоді перевірки мовчки пройдуть
  begin
    assert false, 'probe';
    raise exception 'FAIL: ASSERT вимкнено (plpgsql.check_asserts = off), перевірки недійсні';
  exception when assert_failure then null;
  end;

  -- ==========================================================
  -- 1. Структура
  -- ==========================================================
  assert (select count(*) from pg_tables where schemaname = 'public') = 15,
    'FAIL: у схемі public не 15 таблиць';

  foreach t in array all_tables loop
    assert to_regclass('public.' || t) is not null, format('FAIL: немає таблиці %s', t);
    assert (select relrowsecurity from pg_class where oid = ('public.' || t)::regclass),
      format('FAIL: RLS вимкнено в %s', t);
    assert exists (select 1 from pg_policies where schemaname = 'public' and tablename = t),
      format('FAIL: немає жодної політики в %s', t);
    assert exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = t and column_name = 'created_at'
                     and is_nullable = 'NO'),
      format('FAIL: немає created_at not null у %s', t);
    -- первинний ключ — одна колонка uuid; products.id — свідомий виняток (text, catalog-*)
    if t <> 'products' then
      assert exists (
        select 1 from pg_constraint c
        join pg_attribute att on att.attrelid = c.conrelid and att.attnum = c.conkey[1]
        where c.conrelid = ('public.' || t)::regclass and c.contype = 'p'
          and cardinality(c.conkey) = 1 and att.atttypid = 'uuid'::regtype),
        format('FAIL: первинний ключ %s не uuid', t);
    end if;
  end loop;

  foreach t in array array['user_profile', 'weight_entries', 'food_entries'] loop
    assert to_regclass('public.' || t) is null, format('FAIL: лишилася стара таблиця %s', t);
  end loop;

  foreach t in array user_tables loop
    assert (select attnotnull from pg_attribute
            where attrelid = ('public.' || t)::regclass and attname = 'user_id'),
      format('FAIL: %s.user_id може бути NULL', t);
  end loop;

  foreach t in array updated_at_tables loop
    assert exists (select 1 from pg_trigger
                   where tgrelid = ('public.' || t)::regclass and tgname = t || '_set_updated_at'),
      format('FAIL: немає тригера updated_at у %s', t);
  end loop;

  -- варіант Б: date і meal_type лишаються в meal_items
  assert (select count(*) from information_schema.columns
          where table_schema = 'public' and table_name = 'meal_items'
            and column_name in ('meal_id', 'date', 'meal_type') and is_nullable = 'NO') = 3,
    'FAIL: meal_items має мати meal_id, date і meal_type not null';

  -- ==========================================================
  -- 2. Зв'язки (зовнішні ключі та дія on delete)
  --    confdeltype: c — cascade, a — no action, r — restrict, n — set null
  -- ==========================================================
  for r in
    select * from (values
      ('profiles',          'user_id',     'auth.users',        'c'),
      ('products',          'user_id',     'public.profiles',   'c'),
      ('products',          'category_id', 'public.categories', 'n'),
      ('goals',             'user_id',     'public.profiles',   'c'),
      ('weight_history',    'user_id',     'public.profiles',   'c'),
      ('meals',             'user_id',     'public.profiles',   'c'),
      ('meal_items',        'meal_id',     'public.meals',      'c'),
      ('meal_items',        'product_id',  'public.products',   'a'),
      ('user_diets',        'user_id',     'public.profiles',   'c'),
      ('user_diets',        'diet_id',     'public.diets',      'r'),
      ('workouts',          'user_id',     'public.profiles',   'c'),
      ('exercises',         'user_id',     'public.profiles',   'c'),
      ('workout_exercises', 'workout_id',  'public.workouts',   'c'),
      ('workout_exercises', 'exercise_id', 'public.exercises',  'a'),
      ('water_intake',      'user_id',     'public.profiles',   'c'),
      ('meal_plans',        'user_id',     'public.profiles',   'c'),
      ('meal_plans',        'product_id',  'public.products',   'a'),
      ('notifications',     'user_id',     'public.profiles',   'c')
    ) as v(child, col, parent, del)
  loop
    assert exists (
      select 1 from pg_constraint c
      join pg_attribute att on att.attrelid = c.conrelid and att.attnum = any (c.conkey)
      where c.contype = 'f'
        and c.conrelid = ('public.' || r.child)::regclass
        and att.attname = r.col
        and c.confrelid = r.parent::regclass
        and c.confdeltype = r.del),
      format('FAIL: немає FK %s.%s -> %s (on delete %s)', r.child, r.col, r.parent, r.del);
  end loop;

  -- складений FK тримає date і meal_type записів узгодженими з meals
  assert exists (
    select 1 from pg_constraint
    where conname = 'meal_items_meal_fkey' and cardinality(conkey) = 3 and confupdtype = 'c'),
    'FAIL: meal_items_meal_fkey має бути складеним (meal_id, date, meal_type) з on update cascade';

  -- ==========================================================
  -- 3. Індекси й унікальність
  -- ==========================================================
  foreach t in array array[
    'profiles_user_id_key', 'categories_name_key', 'categories_slug_key',
    'products_user_id_idx', 'products_category_id_idx',
    'goals_user_id_idx', 'goals_one_active_per_user',
    'weight_history_user_id_date_key',
    'meals_user_id_date_meal_type_key', 'meals_id_date_meal_type_key',
    'meal_items_meal_id_idx', 'meal_items_product_id_idx', 'meal_items_date_idx',
    'diets_name_key', 'user_diets_user_id_idx', 'user_diets_diet_id_idx',
    'user_diets_one_current_per_user', 'workouts_user_id_date_idx',
    'exercises_owner_name_key', 'workout_exercises_workout_id_position_key',
    'workout_exercises_exercise_id_idx', 'water_intake_user_id_date_idx',
    'meal_plans_user_id_date_idx', 'meal_plans_product_id_idx',
    'notifications_user_id_scheduled_for_idx', 'notifications_unread_idx'
  ] loop
    assert to_regclass('public.' || t) is not null, format('FAIL: немає індексу %s', t);
  end loop;
  assert to_regclass('public.user_profile_singleton') is null,
    'FAIL: лишився індекс user_profile_singleton';
  assert to_regclass('public.weight_entries_date_key') is null,
    'FAIL: лишилась унікальність weight_entries_date_key';

  -- ==========================================================
  -- 4. Права
  -- ==========================================================
  foreach t in array all_tables loop
    -- has_table_privilege зі списком прав повертає true, якщо є хоч одне, тож перевіряємо кожне
    assert has_table_privilege('authenticated', 'public.' || t, 'select')
       and has_table_privilege('authenticated', 'public.' || t, 'insert')
       and has_table_privilege('authenticated', 'public.' || t, 'update')
       and has_table_privilege('authenticated', 'public.' || t, 'delete'),
      format('FAIL: authenticated не має прав select/insert/update/delete на %s', t);
    assert not has_table_privilege('authenticated', 'public.' || t, 'truncate'),
      format('FAIL: authenticated має truncate на %s', t);
    assert not has_table_privilege('anon', 'public.' || t, 'truncate'),
      format('FAIL: anon має truncate на %s', t);
  end loop;
  foreach t in array array['categories', 'diets', 'products', 'exercises'] loop
    assert has_table_privilege('anon', 'public.' || t, 'select'),
      format('FAIL: anon не може читати довідник %s', t);
  end loop;
  foreach t in array user_tables loop
    assert not has_table_privilege('anon', 'public.' || t, 'select'),
      format('FAIL: anon може читати %s', t);
  end loop;

  -- ==========================================================
  -- 5. Валідні тестові дані (відкочуються наприкінці)
  -- ==========================================================
  insert into auth.users (id, email) values
    (a, 'schema-check-a@example.invalid'),
    (b, 'schema-check-b@example.invalid');

  insert into public.profiles
    (user_id, display_name, sex, age_years, height_cm, current_weight_kg, target_weight_kg, activity_level)
  values
    (a, 'Тест А', 'female', 30, 165, 70, 65, 'moderate'),
    (b, 'Тест Б', 'male',   25, 180, 80, 80, 'moderate');

  insert into public.categories (id, name, slug) values (category_1, 'Тестова категорія', 'test-category');

  insert into public.products
    (id, name, calories_per_100g, protein_per_100g, fat_per_100g, carbs_per_100g, source, user_id, category_id)
  values
    (catalog_id, 'Тестове куряче філе', 165, 31, 3.6, 0, 'catalog', null, category_1),
    (product_a,  'Власний продукт А',   100,  1, 1,   1, 'custom',  a,    null);

  insert into public.meals (id, user_id, date, meal_type) values (meal_a, a, '2026-12-01', 'breakfast');
  insert into public.meal_items
    (meal_id, date, meal_type, product_id, product_name, grams, calories, protein, fat, carbs)
  values
    (meal_a, '2026-12-01', 'breakfast', catalog_id, 'Тестове куряче філе', 150, 248, 46.5, 5.4, 0);

  insert into public.goals (id, user_id, goal_type, start_weight_kg, target_weight_kg)
  values (goal_a, a, 'lose', 70, 65);

  -- та сама дата в різних користувачів дозволена
  insert into public.weight_history (user_id, date, weight_kg) values
    (a, '2026-12-01', 70),
    (b, '2026-12-01', 80);

  insert into public.diets (id, name, protein_pct, fat_pct, carbs_pct) values (diet_1, 'Тестова дієта', 30, 30, 40);
  insert into public.diets (name) values ('Тестова дієта без БЖВ');
  insert into public.user_diets (user_id, diet_id) values (a, diet_1);

  insert into public.workouts (id, user_id, date, title, duration_min)
  values (workout_a, a, '2026-12-01', 'Тестове тренування', 45);
  insert into public.exercises (id, user_id, name, kind, met)
  values (exercise_sys, null, 'Тестовий біг', 'cardio', 9.8);
  insert into public.workout_exercises (workout_id, exercise_id, position, duration_min, distance_km)
  values (workout_a, exercise_sys, 1, 30, 5);

  -- кілька записів води за день дозволено
  insert into public.water_intake (user_id, date, amount_ml) values
    (a, '2026-12-01', 250),
    (a, '2026-12-01', 500);

  -- план посилається на власний продукт А: перевіримо каскад із NO ACTION у розділі 8
  insert into public.meal_plans (user_id, date, meal_type, product_id, grams)
  values (a, '2026-12-02', 'lunch', product_a, 200);

  insert into public.notifications (user_id, type, title) values (a, 'weigh_in', 'Час зважитися');

  -- ==========================================================
  -- 6. Валідація: CHECK (23514), UNIQUE (23505), FK (23503), NOT NULL (23502)
  -- ==========================================================
  -- profiles
  perform pg_temp.expect_error('вік 15', format($q$update public.profiles set age_years = 15 where user_id = %L$q$, a), '23514');
  perform pg_temp.expect_error('порожнє ім''я', format($q$update public.profiles set display_name = '   ' where user_id = %L$q$, a), '23514');
  perform pg_temp.expect_error('другий профіль користувача', format(
    $q$insert into public.profiles (user_id, display_name, sex, age_years, height_cm, current_weight_kg, target_weight_kg, activity_level)
       values (%L, 'Дубль', 'female', 30, 165, 70, 65, 'moderate')$q$, a), '23505');
  perform pg_temp.expect_error('профіль без user_id',
    $q$insert into public.profiles (display_name, sex, age_years, height_cm, current_weight_kg, target_weight_kg, activity_level)
       values ('Нічий', 'female', 30, 165, 70, 65, 'moderate')$q$, '23502');
  perform pg_temp.expect_error('профіль неіснуючого користувача', format(
    $q$insert into public.profiles (user_id, display_name, sex, age_years, height_cm, current_weight_kg, target_weight_kg, activity_level)
       values (%L, 'Привид', 'female', 30, 165, 70, 65, 'moderate')$q$, stranger), '23503');

  -- weight_history
  perform pg_temp.expect_error('вага 29.9', format($q$update public.weight_history set weight_kg = 29.9 where user_id = %L$q$, a), '23514');
  perform pg_temp.expect_error('вага 300.1', format($q$update public.weight_history set weight_kg = 300.1 where user_id = %L$q$, a), '23514');
  perform pg_temp.expect_error('друге зважування за дату', format(
    $q$insert into public.weight_history (user_id, date, weight_kg) values (%L, '2026-12-01', 69)$q$, a), '23505');
  perform pg_temp.expect_error('зважування без профілю', format(
    $q$insert into public.weight_history (user_id, date, weight_kg) values (%L, '2026-12-01', 69)$q$, stranger), '23503');

  -- products
  perform pg_temp.expect_error('каталожний продукт із власником', format(
    $q$insert into public.products (id, name, calories_per_100g, protein_per_100g, fat_per_100g, carbs_per_100g, source, user_id)
       values ('catalog-owned', 'Х', 1, 0, 0, 0, 'catalog', %L)$q$, a), '23514');
  perform pg_temp.expect_error('власний продукт без власника',
    $q$insert into public.products (id, name, calories_per_100g, protein_per_100g, fat_per_100g, carbs_per_100g, source)
       values ('custom-no-owner', 'Х', 1, 0, 0, 0, 'custom')$q$, '23514');
  perform pg_temp.expect_error('власний продукт з префіксом catalog-', format(
    $q$insert into public.products (id, name, calories_per_100g, protein_per_100g, fat_per_100g, carbs_per_100g, source, user_id)
       values ('catalog-fake', 'Х', 1, 0, 0, 0, 'custom', %L)$q$, a), '23514');
  perform pg_temp.expect_error('901 ккал на 100 г', format($q$update public.products set calories_per_100g = 901 where id = %L$q$, product_a), '23514');
  perform pg_temp.expect_error('видалення продукту із записами щоденника', format(
    $q$delete from public.products where id = %L$q$, catalog_id), '23503');

  -- categories
  perform pg_temp.expect_error('slug з пробілом', $q$insert into public.categories (name, slug) values ('Інша', 'Bad Slug')$q$, '23514');
  perform pg_temp.expect_error('дубль назви категорії', $q$insert into public.categories (name, slug) values ('Тестова категорія', 'other')$q$, '23505');

  -- meals і meal_items
  perform pg_temp.expect_error('дубль прийому їжі', format(
    $q$insert into public.meals (user_id, date, meal_type) values (%L, '2026-12-01', 'breakfast')$q$, a), '23505');
  perform pg_temp.expect_error('невідомий тип прийому їжі', format(
    $q$insert into public.meals (user_id, date, meal_type) values (%L, '2026-12-01', 'brunch')$q$, a), '23514');
  perform pg_temp.expect_error('запис із типом, що не збігається з meals', format(
    $q$insert into public.meal_items (meal_id, date, meal_type, product_id, product_name, grams, calories, protein, fat, carbs)
       values (%L, '2026-12-01', 'lunch', %L, 'Х', 100, 165, 31, 3.6, 0)$q$, meal_a, catalog_id), '23503');
  perform pg_temp.expect_error('запис із датою, що не збігається з meals', format(
    $q$insert into public.meal_items (meal_id, date, meal_type, product_id, product_name, grams, calories, protein, fat, carbs)
       values (%L, '2026-12-02', 'breakfast', %L, 'Х', 100, 165, 31, 3.6, 0)$q$, meal_a, catalog_id), '23503');
  perform pg_temp.expect_error('запис без meal_id', format(
    $q$insert into public.meal_items (date, meal_type, product_id, product_name, grams, calories, protein, fat, carbs)
       values ('2026-12-01', 'breakfast', %L, 'Х', 100, 165, 31, 3.6, 0)$q$, catalog_id), '23502');
  perform pg_temp.expect_error('0 г', format($q$update public.meal_items set grams = 0 where meal_id = %L$q$, meal_a), '23514');
  perform pg_temp.expect_error('2000.1 г', format($q$update public.meal_items set grams = 2000.1 where meal_id = %L$q$, meal_a), '23514');

  -- зміна дати прийому їжі каскадно оновлює записи
  update public.meals set date = '2026-12-03' where id = meal_a;
  select mi.date into d from public.meal_items mi where mi.meal_id = meal_a;
  assert d = '2026-12-03', 'FAIL: зміна meals.date не оновила meal_items.date';

  -- goals
  perform pg_temp.expect_error('lose з ціллю, більшою за старт', format(
    $q$insert into public.goals (user_id, goal_type, start_weight_kg, target_weight_kg, status) values (%L, 'lose', 70, 75, 'abandoned')$q$, a), '23514');
  perform pg_temp.expect_error('maintain з різницею 1 кг', format(
    $q$insert into public.goals (user_id, goal_type, start_weight_kg, target_weight_kg, status) values (%L, 'maintain', 70, 71, 'abandoned')$q$, a), '23514');
  perform pg_temp.expect_error('друга активна ціль', format(
    $q$insert into public.goals (user_id, goal_type, start_weight_kg, target_weight_kg) values (%L, 'gain', 70, 75)$q$, a), '23505');
  perform pg_temp.expect_error('achieved без achieved_at', format(
    $q$update public.goals set status = 'achieved' where id = %L$q$, goal_a), '23514');
  perform pg_temp.expect_error('target_date раніше за start_date', format(
    $q$update public.goals set start_date = '2026-12-10', target_date = '2026-12-01' where id = %L$q$, goal_a), '23514');

  -- diets і user_diets
  perform pg_temp.expect_error('БЖВ у сумі 90', $q$insert into public.diets (name, protein_pct, fat_pct, carbs_pct) values ('Д90', 30, 30, 30)$q$, '23514');
  perform pg_temp.expect_error('неповний набір БЖВ', $q$insert into public.diets (name, protein_pct) values ('Д1', 30)$q$, '23514');
  perform pg_temp.expect_error('кінець дієти раніше за початок', format(
    $q$update public.user_diets set start_date = '2026-12-10', end_date = '2026-12-01' where user_id = %L$q$, a), '23514');
  perform pg_temp.expect_error('друга поточна дієта', format(
    $q$insert into public.user_diets (user_id, diet_id) values (%L, %L)$q$, a, diet_1), '23505');
  perform pg_temp.expect_error('видалення обраної дієти', format(
    $q$delete from public.diets where id = %L$q$, diet_1), '23503');

  -- workouts, exercises, workout_exercises
  perform pg_temp.expect_error('тренування 0 хв', format($q$update public.workouts set duration_min = 0 where id = %L$q$, workout_a), '23514');
  perform pg_temp.expect_error('порожня назва тренування', format($q$update public.workouts set title = '  ' where id = %L$q$, workout_a), '23514');
  perform pg_temp.expect_error('дубль системної вправи з іншим регістром і пробілами',
    $q$insert into public.exercises (name, kind) values ('  тестовий БІГ ', 'cardio')$q$, '23505');
  perform pg_temp.expect_error('невідомий вид вправи', $q$insert into public.exercises (name, kind) values ('Йога', 'yoga')$q$, '23514');
  perform pg_temp.expect_error('вправа без жодної метрики', format(
    $q$insert into public.workout_exercises (workout_id, exercise_id, position) values (%L, %L, 2)$q$, workout_a, exercise_sys), '23514');
  perform pg_temp.expect_error('повтори без підходів', format(
    $q$insert into public.workout_exercises (workout_id, exercise_id, position, reps, duration_min) values (%L, %L, 2, 10, 5)$q$, workout_a, exercise_sys), '23514');
  perform pg_temp.expect_error('дубль позиції в тренуванні', format(
    $q$insert into public.workout_exercises (workout_id, exercise_id, position, sets) values (%L, %L, 1, 3)$q$, workout_a, exercise_sys), '23505');
  perform pg_temp.expect_error('видалення вправи, що є в тренуванні', format(
    $q$delete from public.exercises where id = %L$q$, exercise_sys), '23503');

  -- water_intake
  perform pg_temp.expect_error('0 мл', format($q$insert into public.water_intake (user_id, date, amount_ml) values (%L, '2026-12-01', 0)$q$, a), '23514');
  perform pg_temp.expect_error('5001 мл', format($q$insert into public.water_intake (user_id, date, amount_ml) values (%L, '2026-12-01', 5001)$q$, a), '23514');

  -- meal_plans
  perform pg_temp.expect_error('план із неіснуючим продуктом', format(
    $q$insert into public.meal_plans (user_id, date, meal_type, product_id, grams) values (%L, '2026-12-02', 'dinner', 'no-such-product', 100)$q$, a), '23503');
  perform pg_temp.expect_error('план 2001 г', format(
    $q$insert into public.meal_plans (user_id, date, meal_type, product_id, grams) values (%L, '2026-12-02', 'dinner', %L, 2001)$q$, a, catalog_id), '23514');

  -- notifications
  perform pg_temp.expect_error('невідомий тип сповіщення', format(
    $q$insert into public.notifications (user_id, type, title) values (%L, 'sms', 'Х')$q$, a), '23514');
  perform pg_temp.expect_error('порожній заголовок сповіщення', format(
    $q$insert into public.notifications (user_id, type, title) values (%L, 'water', '')$q$, a), '23514');

  -- тригер updated_at перезаписує передане значення на now()
  update public.profiles set updated_at = '2000-01-01' where user_id = a;
  select p.updated_at into ts from public.profiles p where p.user_id = a;
  assert ts > '2001-01-01', 'FAIL: тригер updated_at не спрацював у profiles';

  -- ==========================================================
  -- 7. RLS
  -- ==========================================================
  -- 7.1 Користувач Б (authenticated)
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  assert auth.uid() = b, 'FAIL: auth.uid() не повертає користувача Б';
  select count(*) into n from public.profiles;
  assert n = 1, 'FAIL: Б бачить не лише свій профіль';
  foreach t in array user_tables loop
    execute format('select count(*) from public.%I where user_id = $1', t) into n using a;
    assert n = 0, format('FAIL: Б бачить рядки А в %s', t);
  end loop;
  select count(*) into n from public.meal_items;
  assert n = 0, 'FAIL: Б бачить записи щоденника А';
  select count(*) into n from public.workout_exercises;
  assert n = 0, 'FAIL: Б бачить вправи з тренування А';
  select count(*) into n from public.products where id = catalog_id;
  assert n = 1, 'FAIL: Б не бачить каталожний продукт';
  select count(*) into n from public.products where id = product_a;
  assert n = 0, 'FAIL: Б бачить власний продукт А';
  select count(*) into n from public.exercises where id = exercise_sys;
  assert n = 1, 'FAIL: Б не бачить системну вправу';
  select count(*) into n from public.categories;
  assert n >= 1, 'FAIL: Б не бачить категорії';

  update public.profiles set display_name = 'Злам' where user_id = a;
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: Б змінив профіль А';
  update public.products set name = 'Злам' where id = catalog_id;
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: Б змінив каталожний продукт';
  delete from public.weight_history where user_id = a;
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: Б видалив зважування А';

  begin
    insert into public.meals (user_id, date, meal_type) values (a, '2026-12-05', 'lunch');
    raise exception 'FAIL: Б створив прийом їжі від імені А';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.meal_items (meal_id, date, meal_type, product_id, product_name, grams, calories, protein, fat, carbs)
    values (meal_a, '2026-12-03', 'breakfast', catalog_id, 'Х', 100, 165, 31, 3.6, 0);
    raise exception 'FAIL: Б додав запис у прийом їжі А';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.products (id, name, calories_per_100g, protein_per_100g, fat_per_100g, carbs_per_100g, source)
    values ('catalog-by-b', 'Х', 1, 0, 0, 0, 'catalog');
    raise exception 'FAIL: Б додав каталожний продукт';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.meal_plans (user_id, date, meal_type, product_id, grams)
    values (b, '2026-12-05', 'lunch', product_a, 100);
    raise exception 'FAIL: Б запланував чужий власний продукт';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.categories (name, slug) values ('Від Б', 'from-b');
    raise exception 'FAIL: Б змінив довідник категорій';
  exception when insufficient_privilege then null;
  end;

  -- власні дані Б записуються
  insert into public.products (id, name, calories_per_100g, protein_per_100g, fat_per_100g, carbs_per_100g, source, user_id)
  values (product_b, 'Власний продукт Б', 50, 1, 1, 1, 'custom', b);
  insert into public.meals (user_id, date, meal_type) values (b, '2026-12-05', 'lunch');
  insert into public.water_intake (user_id, date, amount_ml) values (b, '2026-12-05', 300);
  insert into public.meal_plans (user_id, date, meal_type, product_id, grams) values (b, '2026-12-05', 'dinner', product_b, 150);

  execute 'reset role';

  -- 7.2 Анонім
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';

  select count(*) into n from public.products where id = catalog_id;
  assert n = 1, 'FAIL: анонім не бачить каталог';
  select count(*) into n from public.products where id in (product_a, product_b);
  assert n = 0, 'FAIL: анонім бачить власні продукти';
  select count(*) into n from public.diets;
  assert n >= 1, 'FAIL: анонім не бачить дієти';
  begin
    perform 1 from public.profiles limit 1;
    raise exception 'FAIL: анонім читає профілі';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.water_intake (user_id, date, amount_ml) values (a, '2026-12-05', 300);
    raise exception 'FAIL: анонім записав воду';
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';

  -- ==========================================================
  -- 8. Каскадне видалення користувача
  --    (meal_plans А посилається на власний продукт А з NO ACTION — каскад не має зірватися)
  -- ==========================================================
  delete from auth.users where id = a;

  foreach t in array user_tables loop
    execute format('select count(*) from public.%I where user_id = $1', t) into n using a;
    assert n = 0, format('FAIL: після видалення А лишилися рядки в %s', t);
  end loop;
  select count(*) into n from public.meal_items where meal_id = meal_a;
  assert n = 0, 'FAIL: лишилися записи щоденника А';
  select count(*) into n from public.workout_exercises where workout_id = workout_a;
  assert n = 0, 'FAIL: лишилися вправи тренування А';
  select count(*) into n from public.products where id = product_a;
  assert n = 0, 'FAIL: лишився власний продукт А';
  select count(*) into n from public.products where id = catalog_id;
  assert n = 1, 'FAIL: каскад зачепив каталожний продукт';
  select count(*) into n from public.exercises where id = exercise_sys;
  assert n = 1, 'FAIL: каскад зачепив системну вправу';
  select count(*) into n from public.profiles where user_id = b;
  assert n = 1, 'FAIL: каскад зачепив профіль Б';

  -- ==========================================================
  -- Навмисний виняток: відкочує всі тестові дані
  -- ==========================================================
  raise exception 'SCHEMA CHECKS PASSED: усі перевірки пройдено, тестові дані відкочено';
end
$test$;
