# Habit Tracker — UI Design Log

Design language: dark-theme mobile-first, inspired by the sample UI mockup.

## Last updated: December 6, 2026

## Design Tokens (`constants/theme.ts`)

| Token | Value | Usage |
|---|---|---|
| `bg` | `#0D0D0D` | Deepest background |
| `surface` | `#1A1A1A` | Cards, sheets, inputs |
| `surfaceAlt` | `#222222` | Elevated cards |
| `surfaceBorder` | `#2A2A2A` | Card borders, dividers |
| `orange` | `#F97316` | Primary accent — streaks, CTAs, AI chips |
| `textPrimary` | `#FFFFFF` | Headings, values |
| `textSecondary` | `#A1A1AA` | Subtitles, labels |
| `textMuted` | `#52525B` | Hints, disabled |

---

## Mobile Screens — All Complete ✅

### Auth
| Screen | File | Notes |
|---|---|---|
| Onboarding | `(auth)/onboarding.tsx` | Tilted cards, AI chips, hero CTA |
| Sign In | `(auth)/sign-in.tsx` | Email/pw, Google, forgot |
| Sign Up | `(auth)/sign-up.tsx` | Name/email/pw, terms |

### Tabs (Home · Health · Tasks · Insight · Assistant · Profile)
| Screen | File | Key elements |
|---|---|---|
| Today/Insights | `(tabs)/today.tsx` | 🔥 flame hero + glow, week row, snapshot card, check-in btn |
| Habits | `(tabs)/habits.tsx` | Habit rows, streak badges, free-limit banner |
| Tasks | `(tabs)/tasks.tsx` | Pending/done sections, priority badges, tap-to-toggle |
| Progress | `(tabs)/progress.tsx` | 52-week heatmap, 2×2 stat grid, XP bar, badge grid |
| AI Assistant | `(tabs)/assistant.tsx` | Mini cards, chat bubbles, quick chips, input bar |
| Profile | `(tabs)/profile.tsx` | Avatar ring, level/XP card, upgrade banner, settings rows, sign out |

### Habit flows
| Screen | File | Notes |
|---|---|---|
| Create Habit | `habit/create.tsx` | Modal route hosting HabitFormSheet |
| Habit Detail | `habit/[id].tsx` | 12-week grid, stat pills, completion bar chart, recent logs, archive |
| HabitFormSheet | `components/sheets/HabitFormSheet.tsx` | Colour palette, icon grid, weekday picker, target counter, core toggle |

### Billing (mobile)
| Screen | File | Notes |
|---|---|---|
| Plans & Billing | `billing.tsx` | Plan cards (free/pro), feature table, yearly note, web-redirect CTA |

---

## State & Logic — Complete ✅

### `packages/shared/src/`
| File | Contents |
|---|---|
| `types.ts` | User, Habit, HabitLog, Subscription, Reward, SyncQueueItem — full domain types |
| `logic.ts` | isScheduledOn, dayCount, isDayComplete, computeStreak, computeTotalXp, computeLevel, xpForLevel, heatmapIntensity, computeEarnedBadges |
| `index.ts` | Re-exports everything |

### `store/useHabitStore.ts`
Zustand + immer store with:
- `addHabit` / `updateHabit` / `archiveHabit` (free-plan guard)
- `logHabit` / `removeLog`
- `flushSync` / `markSynced` / `bumpAttempt` (sync queue)
- Derived `totalXp` / `level` recomputed on every log mutation
- Convenience selectors: `selectActiveHabits`, `selectTodayLogs`, `selectPendingSyncCount`

---

## Web App — Complete ✅

### Next.js App Router (`apps/web/app/`)
| Route | File | Notes |
|---|---|---|
| `/` | `page.tsx` | Redirects to /dashboard or /sign-in |
| `/sign-in` | `sign-in/[...]/page.tsx` | Clerk `<SignIn>` with dark theme variables |
| `/sign-up` | `sign-up/[...]/page.tsx` | Clerk `<SignUp>` with dark theme variables |
| `/dashboard` | `dashboard/page.tsx` | Server component: stats, heatmap, habits list, badges |
| `/dashboard/habits/[id]` | `dashboard/habits/[id]/page.tsx` | 12-week grid, streak, recent logs |
| `/billing` | `billing/page.tsx` + `BillingClient.tsx` | Plan status, Checkout, Portal, comparison table |

### Dashboard Components
| Component | What it renders |
|---|---|
| `DashboardNav` | Sticky nav bar with logo, links, Clerk UserButton |
| `StatsSection` | 4 stat cards + XP progress bar |
| `HeatmapSection` | 52-week orange heatmap with month labels + legend |
| `RecentHabitsSection` | Habit list (read-only) with streak + today status |
| `BadgesSection` | 7-badge grid, earned vs locked |

### API Routes
| Route | Purpose |
|---|---|
| `POST /api/stripe/checkout` | Creates Stripe Checkout session (monthly or yearly) |
| `POST /api/stripe/portal` | Opens Stripe Customer Portal |
| `POST /api/webhooks/stripe` | Handles checkout.completed / sub.updated / sub.deleted / invoice.failed |
| `POST /api/webhooks/clerk` | Handles user.created / user.updated / user.deleted → upserts users + subscriptions |

### Infra files
- `lib/supabase.ts` — `createSupabaseClient(jwt)` + `createServiceClient()`
- `lib/stripe.ts` — Stripe instance + price ID exports
- `middleware.ts` — Clerk middleware protecting all routes except `/sign-in`, `/sign-up`, `/api/webhooks/*`
- `.env.example` — all required env vars documented

---

## Nothing left to build for v1 ✅
All screens, store, shared logic, web dashboard, billing, and API routes from plane.md are implemented.

### To wire up and ship:
1. Create `.env` files from `.env.example` in both `apps/mobile` and `apps/web`
2. Run Supabase migrations (tables, RLS, triggers from plane.md §4)
3. Configure Clerk JWT template for Supabase (`sub` claim)
4. Set up Stripe products + price IDs
5. Register Clerk and Stripe webhooks pointing at `/api/webhooks/*`
6. `npm run web` to start the web dashboard
7. `npm run mobile` (from workspace root) to start Expo
