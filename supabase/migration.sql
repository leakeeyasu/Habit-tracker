-- ============================================================
-- HabitTracker — full database migration
-- Run this once in Supabase SQL Editor (project: zcldbengnbxuohkqqiim)
-- ============================================================

-- ── Extensions ───────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ── updated_at auto-trigger function ─────────────────────────
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- TABLE: users
-- id = Clerk user sub (text, not uuid)
-- ============================================================
create table if not exists public.users (
  id            text        primary key,
  email         text        not null,
  display_name  text        not null default '',
  avatar_url    text,
  timezone      text        not null default 'UTC',
  total_xp      integer     not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger users_updated_at
  before update on public.users
  for each row execute function set_updated_at();

alter table public.users enable row level security;

create policy "users: own row only"
  on public.users for all
  using  (id = auth.jwt() ->> 'sub')
  with check (id = auth.jwt() ->> 'sub');

-- ============================================================
-- TABLE: subscriptions
-- ============================================================
create table if not exists public.subscriptions (
  id                      uuid        primary key default uuid_generate_v4(),
  user_id                 text        not null unique references public.users(id) on delete cascade,
  plan                    text        not null default 'free' check (plan in ('free','pro')),
  status                  text        not null default 'active',
  stripe_customer_id      text        unique,
  stripe_subscription_id  text        unique,
  current_period_end      timestamptz,
  cancel_at_period_end    boolean     not null default false,
  updated_at              timestamptz not null default now()
);

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function set_updated_at();

alter table public.subscriptions enable row level security;

-- Users can only read their own subscription; writes are service-role only
create policy "subscriptions: read own"
  on public.subscriptions for select
  using (user_id = auth.jwt() ->> 'sub');

-- ============================================================
-- TABLE: habits
-- ============================================================
create table if not exists public.habits (
  id              uuid        primary key default uuid_generate_v4(),
  user_id         text        not null references public.users(id) on delete cascade,
  title           text        not null,
  kind            text        not null default 'habit' check (kind in ('habit','task')),
  schedule_type   text        not null default 'daily' check (schedule_type in ('daily','weekdays')),
  weekdays        smallint[]  not null default '{}',
  target_per_day  integer     not null default 1 check (target_per_day >= 1),
  is_core         boolean     not null default false,
  color           text        not null default '#F97316',
  icon            text        not null default 'walk-outline',
  reminder_times  time[]      not null default '{}',
  due_date        date,
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index habits_user_id_idx on public.habits(user_id);
create index habits_archived_at_idx on public.habits(archived_at) where archived_at is null;

create trigger habits_updated_at
  before update on public.habits
  for each row execute function set_updated_at();

alter table public.habits enable row level security;

create policy "habits: own rows only"
  on public.habits for all
  using  (user_id = auth.jwt() ->> 'sub')
  with check (user_id = auth.jwt() ->> 'sub');

-- Free plan: max 3 active habits of kind='habit'
create or replace function check_free_habit_limit()
returns trigger language plpgsql security definer as $$
declare
  v_plan text;
  v_count integer;
begin
  -- Only enforce on insert or un-archive of a 'habit' kind row
  if new.kind <> 'habit' then return new; end if;
  if new.archived_at is not null then return new; end if;

  select plan into v_plan
  from public.subscriptions
  where user_id = new.user_id;

  if v_plan = 'pro' then return new; end if;

  select count(*) into v_count
  from public.habits
  where user_id = new.user_id
    and kind = 'habit'
    and archived_at is null
    and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  if v_count >= 3 then
    raise exception 'FREE_HABIT_LIMIT'
      using detail = 'Free plan allows a maximum of 3 active habits.';
  end if;

  return new;
end;
$$;

create trigger enforce_free_habit_limit
  before insert or update on public.habits
  for each row execute function check_free_habit_limit();

-- ============================================================
-- TABLE: habit_logs
-- ============================================================
create table if not exists public.habit_logs (
  id            uuid        primary key default uuid_generate_v4(),
  habit_id      uuid        not null references public.habits(id) on delete cascade,
  user_id       text        not null references public.users(id) on delete cascade,
  local_date    date        not null,
  count         integer     not null default 1 check (count >= 1),
  completed_at  timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

-- Idempotency: same habit + date + log id never duplicates
create unique index habit_logs_idempotency_idx
  on public.habit_logs(habit_id, local_date, id);

create index habit_logs_user_date_idx
  on public.habit_logs(user_id, local_date);

create index habit_logs_habit_id_idx
  on public.habit_logs(habit_id);

alter table public.habit_logs enable row level security;

create policy "habit_logs: own rows only"
  on public.habit_logs for all
  using  (user_id = auth.jwt() ->> 'sub')
  with check (user_id = auth.jwt() ->> 'sub');

-- ============================================================
-- TABLE: rewards
-- ============================================================
create table if not exists public.rewards (
  id          uuid        primary key default uuid_generate_v4(),
  user_id     text        not null references public.users(id) on delete cascade,
  type        text        not null check (type in ('badge','level')),
  key         text        not null,
  earned_at   timestamptz not null default now()
);

create unique index rewards_unique_idx
  on public.rewards(user_id, type, key);

alter table public.rewards enable row level security;

create policy "rewards: read own"
  on public.rewards for select
  using (user_id = auth.jwt() ->> 'sub');

-- ============================================================
-- Done — 5 tables, RLS on all, free-limit trigger, indexes
-- ============================================================
