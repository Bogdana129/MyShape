-- MyShape: щоденник харчування й підрахунок калорій
-- Джерело: docs/DATA_MODEL.md (UserProfile, Product, FoodEntry)

-- 1. Профіль користувача (у MVP — єдиний запис)
create table public.user_profile (
  id                uuid primary key default gen_random_uuid(),
  display_name      text not null
                    check (char_length(btrim(display_name)) between 1 and 40),
  sex               text not null
                    check (sex in ('female', 'male')),
  age_years         integer not null
                    check (age_years between 16 and 80),
  height_cm         integer not null
                    check (height_cm between 120 and 230),
  current_weight_kg numeric(4,1) not null
                    check (current_weight_kg between 30 and 300),
  target_weight_kg  numeric(4,1) not null
                    check (target_weight_kg between 30 and 300),
  activity_level    text not null
                    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  updated_at        timestamptz not null default now()
);

-- Профіль один: друга вставка буде відхилена
create unique index user_profile_singleton on public.user_profile ((true));

-- 2. Продукти (каталог і власні), нутрієнти на 100 г
create table public.products (
  id                text primary key,
  name              text not null
                    check (char_length(btrim(name)) between 1 and 80),
  calories_per_100g integer not null
                    check (calories_per_100g between 0 and 900),
  protein_per_100g  numeric(4,1) not null
                    check (protein_per_100g between 0 and 100),
  fat_per_100g      numeric(4,1) not null
                    check (fat_per_100g between 0 and 100),
  carbs_per_100g    numeric(4,1) not null
                    check (carbs_per_100g between 0 and 100),
  source            text not null
                    check (source in ('catalog', 'custom')),
  -- каталожні продукти мають id з префіксом catalog-, власні — ні
  check ((source = 'catalog') = (id like 'catalog-%'))
);

-- 3. Записи щоденника зі знімком назви та нутрієнтів
create table public.food_entries (
  id           uuid primary key default gen_random_uuid(),
  date         date not null,
  meal_type    text not null
               check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  product_id   text not null
               references public.products (id) on delete restrict,
  product_name text not null,
  grams        numeric(5,1) not null
               check (grams between 1 and 2000),
  calories     integer not null check (calories >= 0),
  protein      numeric(6,1) not null check (protein >= 0),
  fat          numeric(6,1) not null check (fat >= 0),
  carbs        numeric(6,1) not null check (carbs >= 0),
  created_at   timestamptz not null default now()
);

-- Щоденник читається за датою; FK індексується для зв'язку з продуктом
create index food_entries_date_idx       on public.food_entries (date);
create index food_entries_product_id_idx on public.food_entries (product_id);

-- RLS увімкнено без політик: доступ через публічний API закрито,
-- доки не з'являться user_id та автентифікація
alter table public.user_profile enable row level security;
alter table public.products     enable row level security;
alter table public.food_entries enable row level security;
