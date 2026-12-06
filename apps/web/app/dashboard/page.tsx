import { auth } from '@clerk/nextjs/server';
import { createServiceClient } from '../../lib/supabase';
import { HeatmapSection } from './HeatmapSection';
import { StatsSection } from './StatsSection';
import { BadgesSection } from './BadgesSection';
import { RecentHabitsSection } from './RecentHabitsSection';

export default async function DashboardPage() {
  const { userId } = await auth();

  // Fetch user + subscription from Supabase using service role
  // (dashboard reads are server-rendered; RLS applies when using user JWT)
  const db = createServiceClient();

  const [{ data: user }, { data: subscription }, { data: habits }, { data: logs }] =
    await Promise.all([
      db.from('users').select('*').eq('id', userId!).single(),
      db.from('subscriptions').select('*').eq('user_id', userId!).single(),
      db.from('habits').select('*').eq('user_id', userId!).is('archived_at', null),
      db
        .from('habit_logs')
        .select('*')
        .eq('user_id', userId!)
        .gte('local_date', new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10)),
    ]);

  const totalXp: number = user?.total_xp ?? 0;
  const level = Math.floor(Math.sqrt(totalXp / 100)) + 1;
  const plan: 'free' | 'pro' = subscription?.plan ?? 'free';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      {/* Page header */}
      <div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)' }}>
          Welcome back{user?.display_name ? `, ${user.display_name}` : ''} 👋
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
          Here's your habit progress overview.
        </p>
      </div>

      {/* Top stat cards */}
      <StatsSection totalXp={totalXp} level={level} plan={plan} logs={logs ?? []} habits={habits ?? []} />

      {/* 52-week heatmap */}
      <HeatmapSection habits={habits ?? []} logs={logs ?? []} />

      {/* Habit list (read-only) */}
      <RecentHabitsSection habits={habits ?? []} logs={logs ?? []} />

      {/* Badges */}
      <BadgesSection totalXp={totalXp} logs={logs ?? []} habits={habits ?? []} />
    </div>
  );
}
