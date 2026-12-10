-- Міграція: create_weight_entries
-- Сутність WeightEntry з docs/DATA_MODEL.md. Без user_id.

create table public.weight_entries (
  id         uuid         not null default gen_random_uuid(),
  date       date         not null,
  weight_kg  numeric(4,1) not null,
  created_at timestamptz  not null default now(),

  constraint weight_entries_pkey
    primary key (id),
  constraint weight_entries_date_key
    unique (date),
  constraint weight_entries_weight_kg_check
    check (weight_kg >= 30 and weight_kg <= 300)
);

comment on table public.weight_entries is
  'WeightEntry: журнал зважувань. Одна дата — один запис; повторне збереження дати замінює вагу.';
comment on column public.weight_entries.date is
  'Дата зважування (YYYY-MM-DD), унікальна.';
comment on column public.weight_entries.weight_kg is
  'Вага, кг: 30–300, один знак після коми.';
comment on column public.weight_entries.created_at is
  'Момент створення запису (ISO 8601).';

-- RLS увімкнено без політик: доступу через anon немає до появи user_id і автентифікації.
alter table public.weight_entries enable row level security;
