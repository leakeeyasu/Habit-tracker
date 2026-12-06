# Habit Tracker App — Plan

Cross-platform mobile habit tracker with gamification and reminders, plus a companion web dashboard for progress and billing.

> **Scope change:** App blocking, screen-time limits, focus windows, the Core-Habit Gate, Strict Mode, and the `modules/app-blocker` native module are **removed**. Items marked **ASSUMPTION** were not confirmed and use sensible defaults.

---

## 1. Product

**Problem:** People want a simple, motivating way to build daily habits and see their consistency over time.

**Users:** Individuals on iOS/Android who track habits daily; the web dashboard serves the same user for progress review and billing.

**The one thing it must do well:** Fast, reliable daily check-off that works offline and never loses a log.

**In scope (v1)**
- Auth (email + Google) via Clerk
- Habits (daily, specific weekdays, target count/day) and one-off tasks
- Offline-first logging with idempotent sync
- Local reminders (habit times, overdue tasks)
- Streaks, XP, levels, badges
- 52-week heatmap + per-habit streak grids
- Free/Pro tiers with Stripe billing (web)
- Web dashboard: progress view + billing

**Out of scope (v1)**
- App blocking / screen-time limits / focus windows (dropped)
- Social features, sharing, leaderboards
- Real-time multi-device live sync (sync on open/foreground and on reconnect is enough)
- Widgets, wearables, i18n (English only)

---

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Monorepo | PNPM + Turborepo: `apps/mobile`, `apps/web`, `packages/shared` |
| Mobile | React Native, Expo SDK (`expo-dev-client`), TypeScript, Expo Router |
| State/offline | Zustand + MMKV, persisted sync queue |
| Notifications | `expo-notifications` (local only) |
| Web + API | Next.js (App Router) on Vercel |
| Auth | Clerk (Email + Google), `supabase` JWT template, `sub` claim |
| Database | Supabase Postgres, RLS on all tables |
| Payments | Stripe Checkout, Customer Portal, webhooks (Next.js API routes) |

**Note:** `expo-dev-client` stays because MMKV is a native module and does not run in Expo Go. With the blocker gone, no custom native modules or config plugins are needed beyond that.

**Version check:** Confirm exact Expo SDK, Next.js, Clerk, and Supabase client versions against current docs before scaffolding.

---

## 3. Architecture

- **Mobile** talks to Supabase directly with the Clerk-issued Supabase JWT (RLS enforces access). Business rules that must be trusted (plan limits) are also enforced in Postgres.
- **Next.js** hosts: Clerk webhook, Stripe webhook, Checkout/Portal session routes, and the dashboard UI.
- **`packages/shared`**: TypeScript types, Zod schemas, and pure functions for streak, XP, level, schedule logic, used by both apps.
- **Service-role access** is used only in webhook handlers (server side), never shipped to clients.

### Auth flow
1. User signs up in Clerk.
2. Clerk `user.created` / `user.updated` webhooks hit Next.js, verified with Svix.
3. Handler upserts `users` and inserts a default `free` `subscriptions` row (idempotent).
4. Clients request a Clerk JWT using the `supabase` template; Supabase RLS reads `auth.jwt()->>'sub'`.

### Billing flow
1. Pro purchase happens on the **web** dashboard (Stripe Checkout).
2. Stripe webhooks (`checkout.session.completed`, `customer.subscription.updated/deleted`, `invoice.payment_failed`) update `subscriptions`.
3. Mobile reads plan status from Supabase; it shows Pro state but has no purchase link (**ASSUMPTION**: avoids App Store / Play in-app-purchase policy issues).

---

## 4. Data Model

IDs for user-owned rows are UUIDs generated on the client where offline creation is needed. `users.id` is the Clerk user ID (`text`).

### `users`
`id text pk` (Clerk sub), `email text`, `display_name text`, `avatar_url text`, `timezone text default 'UTC'`, `total_xp int default 0`, `created_at`, `updated_at`

### `subscriptions`
`id uuid pk`, `user_id text unique fk`, `plan text check in ('free','pro') default 'free'`, `status text`, `stripe_customer_id text unique`, `stripe_subscription_id text unique`, `current_period_end timestamptz`, `cancel_at_period_end bool`, `updated_at`

### `habits`
`id uuid pk` (client-generated), `user_id fk`, `title`, `kind text check in ('habit','task')`, `schedule_type text check in ('daily','weekdays')`, `weekdays smallint[]` (0–6), `target_per_day int default 1`, `is_core bool default false`, `color text`, `reminder_times time[]`, `due_date date` (tasks), `archived_at timestamptz`, `created_at`, `updated_at`

`is_core` is kept as a flag for future use and is shown as "important"; it has no gating behavior in v1.

### `habit_logs`
`id uuid pk` (client-generated, makes sync idempotent), `habit_id fk`, `user_id fk`, `local_date date`, `count int default 1`, `completed_at timestamptz`, `created_at`
Unique: `(habit_id, local_date, id)`; daily totals are the sum of `count` per `(habit_id, local_date)`.

### `rewards`
`id uuid pk`, `user_id fk`, `type text check in ('badge','level')`, `key text` (e.g. `streak_7`), `earned_at`
Unique: `(user_id, type, key)`

### Postgres rules
- **Active habit limit:** `BEFORE INSERT/UPDATE` trigger on `habits` rejects when a `free` user would exceed 3 rows with `archived_at IS NULL AND kind = 'habit'`.
- **RLS:** every table enabled. Users select/insert/update/delete only rows where `user_id = auth.jwt()->>'sub'`. `subscriptions` is **read-only** for users; writes only via service role (webhooks).
- `updated_at` trigger on mutable tables.

---

## 5. Core Logic (in `packages/shared`)

- **Scheduled day:** habit is due on a date if `daily`, or the date's weekday is in `weekdays`.
- **Day complete:** summed log count for the day ≥ `target_per_day`.
- **Streak:** consecutive scheduled days completed. Unscheduled days are skipped without breaking the streak (off-day preservation).
- **XP:** +10 when a habit's day first reaches its target; +25 bonus when all habits scheduled that day are complete.
- **Level:** `floor(sqrt(total_xp / 100)) + 1`
- **Heatmap intensity:** share of scheduled habits completed per day, bucketed 0–4.
- **Badges (initial set):** first check-in, 7/30/100-day streak, level 5/10, perfect week.

**Source of truth (ASSUMPTION):** append-only logs are authoritative. Streaks, XP, and badges are derived from logs by the shared functions; the server recomputes `users.total_xp` and `rewards` from logs so clients cannot inflate them.

**Timezone (ASSUMPTION):** each log stores the user's `local_date` at check-in, and `users.timezone` is stored for server-side computation and the dashboard. Travel does not rewrite history.

---

## 6. Offline-First Sync (mobile)

- Zustand store persisted to MMKV holds habits, logs, and a **mutation queue** (`{id, table, op, payload, created_at, attempts}`).
- Every write applies locally first (optimistic), then enqueues.
- Flush triggers: app foreground, network regain, after each write (debounced).
- Idempotency: client UUIDs plus `upsert ... on conflict (id) do nothing/update`.
- Retries with exponential backoff; permanently failing items (validation/limit) surface to the user, e.g. "Free plan allows 3 habits."
- Pull: fetch rows with `updated_at > last_synced_at` on foreground; last-write-wins by `updated_at` for habit edits; logs never conflict.

---

## 7. Notifications

- `expo-notifications`, **local only**, scheduled on device.
- Habit reminders: per `reminder_times` on scheduled weekdays (re-scheduled when habits change).
- Overdue tasks: notify the morning after `due_date` if incomplete.
- Permission requested at first reminder creation, not at launch. Denied state shows an inline explanation and a settings link.
- Android 13+: `POST_NOTIFICATIONS`; Android channel for reminders.

---

## 8. Mobile Screens (Expo Router)

- `(auth)`: sign-in / sign-up
- `(tabs)/today`: today's habits and tasks, check-off, progress ring, XP bar
- `(tabs)/habits`: list, create/edit, archive
- `(tabs)/progress`: 52-week heatmap, per-habit grids, streaks, badges
- `(tabs)/profile`: level, plan status, theme, notification settings
- Empty states: first-run "Create your first habit" with suggested templates.

## 9. Web Dashboard

- `/dashboard`: overall heatmap, streaks, XP/level, badges
- `/dashboard/habits/[id]`: per-habit grid and stats
- `/billing`: plan status, Upgrade (Checkout), Manage (Customer Portal)
- Read-only for habits in v1 (**ASSUMPTION**).

---

## 10. Free vs Pro

| | Free | Pro |
|---|---|---|
| Active habits | 3 (UI + DB trigger) | Unlimited |
| Themes | Standard | Standard + custom heatmap palettes |
| Badge | none | Pro badge |

**Downgrade (ASSUMPTION):** habits beyond 3 become read-only (still visible, still counted in history); user must archive down to 3 to edit them again.
**Trial (ASSUMPTION):** none in v1. Single monthly price plus a yearly option, configured in Stripe.

---

## 11. Non-Functional

- **Security:** RLS everywhere; webhook signature verification (Svix, Stripe); secrets only in server env; no service-role key in clients.
- **Privacy:** store only email, name, avatar from Clerk; provide account deletion (Clerk delete webhook cascades to Supabase).
- **Performance:** Today screen renders from local store instantly; target cold start under 2s on mid-range Android.
- **Accessibility:** labels on check controls, don't rely on color alone in heatmaps, dynamic type.
- **Observability:** Sentry (mobile + web), structured logs for webhooks, store processed webhook event IDs for idempotency/audit.

---

## 12. Environments and Delivery

- Local: Supabase CLI (local Postgres + migrations), Stripe CLI for webhooks, Clerk dev instance.
- Staging/Prod: separate Supabase projects, Clerk instances, Stripe test/live; Vercel preview + production.
- Mobile: EAS Build (dev client, preview, production), EAS Update optional.
- CI: GitHub Actions running `pnpm turbo lint typecheck test`.

## 13. Testing and Definition of Done

**Must be tested:** shared streak/XP/level functions (unit, including off-day and timezone edge cases); free-limit trigger; RLS (cross-user access denied); webhook handlers (signature, idempotent replays); sync queue (offline create, duplicate flush).

**v1 done when:** a new user can sign up, create habits, check them off offline, see sync to Supabase, receive reminders, view heatmaps and streaks on mobile and web, upgrade to Pro on web, and see the plan reflected on mobile after the Stripe webhook.

---

## 14. Phases

**Phase 1 — Foundation (start here)**
1. Init PNPM workspace + Turborepo (`apps/mobile`, `apps/web`, `packages/shared`), shared tsconfig and lint config.
2. Supabase migrations: tables above, RLS policies, free-limit trigger, `updated_at` triggers.
3. Next.js Clerk webhook route (`user.created`, `user.updated`, `user.deleted`) with Svix verification, idempotent upserts, default `free` subscription.
4. Clerk `supabase` JWT template configured; RLS verified with a test JWT.

**Phase 2 — Mobile core:** Expo app, Clerk auth, Supabase client with JWT, Zustand + MMKV store, habits/tasks CRUD, Today screen, sync queue.

**Phase 3 — Reminders and gamification:** local notifications, shared streak/XP/level logic, server-side recompute, badges, heatmaps.

**Phase 4 — Web and billing:** dashboard, Stripe Checkout/Portal, Stripe webhooks, plan sync, downgrade handling, Pro features (palettes, badge).

**Phase 5 — Hardening:** tests, Sentry, accessibility pass, EAS builds, store submission prep.

---

## 15. Assumptions Summary

1. Billing is web-only; mobile shows Pro status without a purchase link.
2. Append-only logs are authoritative; streak/XP/badges are derived and recomputed on the server.
3. Each log stores `local_date`; `users.timezone` kept for server use.
4. Web dashboard is read-only for habits.
5. Downgrade leaves extra habits read-only until archived down to 3.
6. No free trial; monthly + yearly prices.
7. `is_core` stays as a flag with no gating behavior.
8. Sync is on foreground/reconnect/write, not real-time.
9. English only; no social features.

## 16. Open Risks

- **Clerk-to-Supabase JWT setup:** template and Supabase third-party/JWT secret config must match, or all RLS silently denies.
- **Webhook ordering:** `user.updated` may arrive before `user.created`; handlers must upsert.
- **Free-limit race:** an offline client may queue a 4th habit; the DB trigger rejects it on sync, so the UI must handle that rejection gracefully.
- **Streak recompute cost:** recomputing from all logs per sync can grow; may need incremental stats or a materialized summary later.
- **App store policy:** if Pro is promoted inside the app, in-app purchase rules may apply.
- **Notification limits:** iOS caps pending local notifications at 64; reminder scheduling needs a rolling window.
- **Version drift:** Expo, Next.js, Clerk, and Supabase APIs change; verify against current docs at scaffold time.