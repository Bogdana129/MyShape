-- Міграція: extend_schema_to_15_tables
-- Розширює схему MyShape до 15 таблиць (docs/DATA_MODEL.md, розділ «База даних»).
-- Стан перед міграцією (перевірено 2026-12-16): PostgreSQL 17.12, таблиці
-- user_profile, products, food_entries, weight_entries і auth.users порожні.
-- Даних не видаляє: 3 таблиці перейменовано, 1 розширено, 11 створено.
-- Якщо до застосування в таблицях з'являться рядки, додавання колонок user_id / meal_id
-- з not null зупинить міграцію цілком, і база лишиться без змін.

-- ============================================================
-- 0. Технічна функція: updated_at = now() під час кожного оновлення
-- ============================================================
create function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ============================================================
-- 1. Перейменування наявних таблиць
-- ============================================================
alter table public.user_profile   rename to profiles;
alter table public.weight_entries rename to weight_history;
alter table public.food_entries   rename to meal_items;

-- Один профіль на базу -> один профіль на користувача (див. profiles_user_id_key)
drop index public.user_profile_singleton;
-- Унікальність дати -> унікальність дати в межах користувача (див. weight_history_user_id_date_key)
alter table public.weight_history drop constraint weight_entries_date_key;
-- RESTRICT перевіряється одразу й зриває каскадне видалення користувача;
-- NO ACTION так само забороняє видалити продукт із записами, але перевіряє в кінці оператора
alter table public.meal_items drop constraint food_entries_product_id_fkey;

-- Назви обмежень і індексів слідом за таблицями
do $$
declare r record;
begin
  for r in
    select cl.relname as tbl,
           c.conname,
           m.new_prefix || substr(c.conname, length(m.old_prefix) + 1) as new_name
    from pg_constraint c
    join (values
      ('public.profiles'::regclass,       'user_profile_',   'profiles_'),
      ('public.weight_history'::regclass, 'weight_entries_', 'weight_history_'),
      ('public.meal_items'::regclass,     'food_entries_',   'meal_items_')
    ) as m(rel, old_prefix, new_prefix) on c.conrelid = m.rel
    join pg_class cl on cl.oid = c.conrelid
    where starts_with(c.conname, m.old_prefix)
  loop
    execute format('alter table public.%I rename constraint %I to %I', r.tbl, r.conname, r.new_name);
  end loop;
end $$;

alter index public.food_entries_date_idx       rename to meal_items_date_idx;
alter index public.food_entries_product_id_idx rename to meal_items_product_id_idx;
alter table public.products rename constraint products_check to products_catalog_id_prefix_check;

-- ============================================================
-- 2. profiles (було user_profile)
-- ============================================================
alter table public.profiles
  add column user_id    uuid not null references auth.users (id) on delete cascade,
  add column created_at timestamptz not null default now(),
  add constraint profiles_user_id_key unique (user_id);

comment on table public.profiles is
  'UserProfile: профіль і цільова вага. Один профіль на користувача auth.users.';
-- Свідоме дублювання: профіль зберігає поточні значення, журнали — історію.
comment on column public.profiles.current_weight_kg is
  'Поточна вага. Оновлює застосунок: зважування в weight_history за сьогодні або пізнішу дату, ніж наявне найновіше.';
comment on column public.profiles.target_weight_kg is
  'Поточна ціль — джерело для норми калорій. Під час зміни застосунок закриває активну ціль у goals і створює нову з цим значенням.';

-- ============================================================
-- 3. categories — категорії продуктів (довідник)
-- ============================================================
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 50),
  slug       text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_key unique (name),
  constraint categories_slug_key unique (slug)
);
comment on table public.categories is 'Категорії продуктів. Довідник: змінює лише service_role.';

-- ============================================================
-- 4. products — власник, категорія, мітки часу
-- ============================================================
alter table public.products
  add column user_id     uuid references public.profiles (user_id) on delete cascade,
  add column category_id uuid references public.categories (id) on delete set null,
  add column created_at  timestamptz not null default now(),
  add column updated_at  timestamptz not null default now(),
  -- каталожний продукт нічий, власний — завжди має власника
  add constraint products_owner_check check ((source = 'catalog') = (user_id is null));

create index products_user_id_idx     on public.products (user_id);
create index products_category_id_idx on public.products (category_id);

comment on column public.products.user_id is
  'Власник власного продукту; NULL у каталожних продуктів (source = catalog).';

-- ============================================================
-- 5. goals — цілі щодо ваги
-- ============================================================
create table public.goals (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (user_id) on delete cascade,
  goal_type        text not null check (goal_type in ('lose', 'maintain', 'gain')),
  start_weight_kg  numeric(4,1) not null check (start_weight_kg between 30 and 300),
  target_weight_kg numeric(4,1) not null check (target_weight_kg between 30 and 300),
  start_date       date not null default current_date,
  target_date      date,
  status           text not null default 'active'
                   check (status in ('active', 'achieved', 'abandoned')),
  achieved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint goals_target_date_check
    check (target_date is null or target_date > start_date),
  -- той самий поріг 0.5 кг, що й у виборі режиму норми калорій
  constraint goals_type_matches_weights_check check (
       (goal_type = 'maintain' and abs(target_weight_kg - start_weight_kg) < 0.5)
    or (goal_type = 'lose'     and start_weight_kg - target_weight_kg >= 0.5)
    or (goal_type = 'gain'     and target_weight_kg - start_weight_kg >= 0.5)),
  constraint goals_achieved_at_check
    check ((status = 'achieved') = (achieved_at is not null))
);
create index goals_user_id_idx on public.goals (user_id);
create unique index goals_one_active_per_user on public.goals (user_id) where status = 'active';
comment on table public.goals is
  'Цілі щодо ваги. Активна ціль у користувача одна; profiles.target_weight_kg лишається джерелом для застосунку.';

-- ============================================================
-- 6. weight_history (було weight_entries)
-- ============================================================
alter table public.weight_history
  add column user_id uuid not null references public.profiles (user_id) on delete cascade,
  add constraint weight_history_user_id_date_key unique (user_id, date);

comment on table public.weight_history is
  'WeightEntry: журнал зважувань. Одна дата на користувача — один запис; повторне збереження — upsert за (user_id, date).';
comment on column public.weight_history.date is
  'Дата зважування (YYYY-MM-DD), унікальна в межах користувача.';

-- ============================================================
-- 7. meals — прийом їжі за дату
-- ============================================================
create table public.meals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (user_id) on delete cascade,
  date       date not null,
  meal_type  text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meals_user_id_date_meal_type_key unique (user_id, date, meal_type),
  -- ціль складеного FK із meal_items: дата й тип у записі збігаються з прийомом їжі
  constraint meals_id_date_meal_type_key unique (id, date, meal_type)
);
comment on table public.meals is 'Прийом їжі користувача за дату: один на (user_id, date, meal_type).';

-- ============================================================
-- 8. meal_items (було food_entries); date і meal_type лишаються (варіант Б)
-- ============================================================
alter table public.meal_items
  add column meal_id    uuid not null,
  add column updated_at timestamptz not null default now(),
  add constraint meal_items_product_id_fkey
    foreign key (product_id) references public.products (id) on delete no action,
  -- date і meal_type дублюють meals, тому узгодженість гарантує складений FK;
  -- зміна дати чи типу прийому їжі каскадно оновлює записи
  add constraint meal_items_meal_fkey
    foreign key (meal_id, date, meal_type) references public.meals (id, date, meal_type)
    on update cascade on delete cascade;

create index meal_items_meal_id_idx on public.meal_items (meal_id);

comment on table public.meal_items is
  'FoodEntry: порція в прийомі їжі зі знімком назви й нутрієнтів; date і meal_type збігаються з meals.';

-- ============================================================
-- 9. diets — шаблони дієт (довідник)
-- ============================================================
create table public.diets (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (char_length(description) <= 500),
  protein_pct smallint check (protein_pct between 0 and 100),
  fat_pct     smallint check (fat_pct between 0 and 100),
  carbs_pct   smallint check (carbs_pct between 0 and 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint diets_name_key unique (name),
  -- або всі три відсотки порожні, або всі заповнені й дають 100
  -- (num_nonnulls: CHECK із результатом NULL пропустив би неповний набір)
  constraint diets_macros_check check (
       num_nonnulls(protein_pct, fat_pct, carbs_pct) = 0
    or (num_nonnulls(protein_pct, fat_pct, carbs_pct) = 3
        and protein_pct + fat_pct + carbs_pct = 100))
);
comment on table public.diets is
  'Шаблони розподілу БЖВ. Довідник: змінює лише service_role. Не медичні дієти.';

-- ============================================================
-- 10. user_diets — яку дієту обрав користувач
-- ============================================================
create table public.user_diets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (user_id) on delete cascade,
  diet_id    uuid not null references public.diets (id) on delete restrict,
  start_date date not null default current_date,
  end_date   date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_diets_dates_check check (end_date is null or end_date >= start_date)
);
create index user_diets_user_id_idx on public.user_diets (user_id);
create index user_diets_diet_id_idx on public.user_diets (diet_id);
create unique index user_diets_one_current_per_user on public.user_diets (user_id) where end_date is null;

-- ============================================================
-- 11. workouts — тренування
-- ============================================================
create table public.workouts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (user_id) on delete cascade,
  date            date not null,
  title           text not null check (char_length(btrim(title)) between 1 and 80),
  duration_min    integer not null check (duration_min between 1 and 600),
  calories_burned integer check (calories_burned between 0 and 5000),
  notes           text check (char_length(notes) <= 500),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index workouts_user_id_date_idx on public.workouts (user_id, date);

-- ============================================================
-- 12. exercises — вправи: системні (user_id NULL) і власні
-- ============================================================
create table public.exercises (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (user_id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  kind       text not null check (kind in ('cardio', 'strength', 'flexibility', 'other')),
  met        numeric(4,1) check (met between 0.5 and 25),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- назва унікальна в межах власника; системні вправи (NULL) — теж між собою
create unique index exercises_owner_name_key
  on public.exercises (user_id, lower(btrim(name))) nulls not distinct;

-- ============================================================
-- 13. workout_exercises — вправи в тренуванні
-- ============================================================
create table public.workout_exercises (
  id           uuid primary key default gen_random_uuid(),
  workout_id   uuid not null references public.workouts (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id) on delete no action,
  position     smallint not null check (position >= 1),
  sets         smallint check (sets between 1 and 100),
  reps         smallint check (reps between 1 and 1000),
  weight_kg    numeric(5,1) check (weight_kg between 0 and 1000),
  duration_min numeric(5,1) check (duration_min > 0 and duration_min <= 600),
  distance_km  numeric(6,2) check (distance_km > 0 and distance_km <= 1000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint workout_exercises_workout_id_position_key unique (workout_id, position),
  constraint workout_exercises_has_metric_check
    check (sets is not null or duration_min is not null or distance_km is not null),
  constraint workout_exercises_reps_need_sets_check check (reps is null or sets is not null)
);
create index workout_exercises_exercise_id_idx on public.workout_exercises (exercise_id);

-- ============================================================
-- 14. water_intake — випита вода (кілька записів на день)
-- ============================================================
create table public.water_intake (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (user_id) on delete cascade,
  date       date not null,
  amount_ml  integer not null check (amount_ml between 1 and 5000),
  created_at timestamptz not null default now()
);
create index water_intake_user_id_date_idx on public.water_intake (user_id, date);

-- ============================================================
-- 15. meal_plans — запланована порція (один рядок — один продукт)
-- ============================================================
create table public.meal_plans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (user_id) on delete cascade,
  date       date not null,
  meal_type  text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  product_id text not null references public.products (id) on delete no action,
  grams      numeric(5,1) not null check (grams between 1 and 2000),
  note       text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meal_plans_user_id_date_idx on public.meal_plans (user_id, date);
create index meal_plans_product_id_idx   on public.meal_plans (product_id);

-- ============================================================
-- 16. notifications — нагадування й сповіщення
-- ============================================================
create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (user_id) on delete cascade,
  type          text not null
                check (type in ('weigh_in', 'water', 'meal', 'workout', 'goal', 'system')),
  title         text not null check (char_length(btrim(title)) between 1 and 100),
  body          text check (char_length(body) <= 500),
  scheduled_for timestamptz not null default now(),
  sent_at       timestamptz,
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);
create index notifications_user_id_scheduled_for_idx on public.notifications (user_id, scheduled_for);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- ============================================================
-- 17. Тригери updated_at
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'categories', 'products', 'goals', 'meals', 'meal_items', 'diets',
    'user_diets', 'workouts', 'exercises', 'workout_exercises', 'meal_plans'
  ] loop
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);
  end loop;
end $$;

-- ============================================================
-- 18. RLS (на перейменованих таблицях уже увімкнено; ensure_rls вмикає на нових —
--     явне увімкнення лишаємо, щоб міграція не залежала від подієвого тригера)
-- ============================================================
alter table public.categories        enable row level security;
alter table public.goals             enable row level security;
alter table public.meals             enable row level security;
alter table public.diets             enable row level security;
alter table public.user_diets        enable row level security;
alter table public.workouts          enable row level security;
alter table public.exercises         enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.water_intake      enable row level security;
alter table public.meal_plans        enable row level security;
alter table public.notifications     enable row level security;

-- Довідники: читають усі, пише лише service_role (політик на запис немає)
create policy categories_select on public.categories
  for select to anon, authenticated using (true);
create policy diets_select on public.diets
  for select to anon, authenticated using (true);

-- Продукти: каталог бачать усі, власні — лише власник; каталог змінити не можна
create policy products_select on public.products
  for select to anon, authenticated
  using (source = 'catalog' or user_id = (select auth.uid()));
create policy products_insert_own on public.products
  for insert to authenticated
  with check (source = 'custom' and user_id = (select auth.uid()));
create policy products_update_own on public.products
  for update to authenticated
  using (source = 'custom' and user_id = (select auth.uid()))
  with check (source = 'custom' and user_id = (select auth.uid()));
create policy products_delete_own on public.products
  for delete to authenticated
  using (source = 'custom' and user_id = (select auth.uid()));

-- Вправи: системні бачать усі, власні — лише власник
create policy exercises_select on public.exercises
  for select to anon, authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy exercises_insert_own on public.exercises
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy exercises_update_own on public.exercises
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy exercises_delete_own on public.exercises
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Власні дані користувача: усе лише своє
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'goals', 'weight_history', 'meals', 'user_diets',
    'workouts', 'water_intake', 'notifications'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      t || '_own', t);
  end loop;
end $$;

-- meal_plans: свій рядок і лише видимий користувачу продукт
create policy meal_plans_own on public.meal_plans
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.products p
      where p.id = product_id
        and (p.source = 'catalog' or p.user_id = (select auth.uid()))));

-- Дочірні таблиці: доступ через батьківський запис
create policy meal_items_own on public.meal_items
  for all to authenticated
  using (exists (
    select 1 from public.meals m
    where m.id = meal_id and m.user_id = (select auth.uid())))
  with check (
    exists (
      select 1 from public.meals m
      where m.id = meal_id and m.user_id = (select auth.uid()))
    and exists (
      select 1 from public.products p
      where p.id = product_id
        and (p.source = 'catalog' or p.user_id = (select auth.uid()))));

create policy workout_exercises_own on public.workout_exercises
  for all to authenticated
  using (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())))
  with check (
    exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid()))
    and exists (
      select 1 from public.exercises e
      where e.id = exercise_id
        and (e.user_id is null or e.user_id = (select auth.uid()))));

-- ============================================================
-- 19. Права. Таблиці, створені роллю postgres, у цьому проєкті не отримують
--     select/insert/update/delete для anon і authenticated, тож даємо їх явно.
--     TRUNCATE обходить RLS, тому його забираємо.
-- ============================================================
grant select on
  public.categories, public.diets, public.products, public.exercises
to anon;

grant select, insert, update, delete on
  public.profiles, public.goals, public.weight_history, public.products,
  public.categories, public.meals, public.meal_items, public.diets,
  public.user_diets, public.workouts, public.exercises, public.workout_exercises,
  public.water_intake, public.meal_plans, public.notifications
to authenticated;

revoke truncate on
  public.profiles, public.goals, public.weight_history, public.products,
  public.categories, public.meals, public.meal_items, public.diets,
  public.user_diets, public.workouts, public.exercises, public.workout_exercises,
  public.water_intake, public.meal_plans, public.notifications
from anon, authenticated;
