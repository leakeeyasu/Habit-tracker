import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createServiceClient } from '../../../../lib/supabase';
import { computeStreak, heatmapIntensity } from '@shared/logic';
import type { Habit, HabitLog } from '@shared/types';

interface Props {
  params: Promise<{ id: string }>;
}

const INTENSITY_OPACITY = [0.06, 0.2, 0.45, 0.7, 1.0];

function buildMiniGrid(habit: Habit, logs: HabitLog[], today: string): string[][] {
  const weeks: string[][] = [];
  const start = new Date(today);
  start.setDate(start.getDate() - 83); // 12 weeks back
  start.setDate(start.getDate() - start.getDay()); // align to Sunday

  const cursor = new Date(start);
  while (cursor <= new Date(today)) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(cursor.toISOString().slice(0, 10));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export default async function HabitDetailPage({ params }: Props) {
  const { id } = await params;
  const { userId } = await auth();
  const db = createServiceClient();

  const [{ data: habit }, { data: logs }] = await Promise.all([
    db.from('habits').select('*').eq('id', id).eq('user_id', userId!).single(),
    db
      .from('habit_logs')
      .select('*')
      .eq('habit_id', id)
      .eq('user_id', userId!)
      .order('local_date', { ascending: false })
      .limit(90),
  ]);

  if (!habit) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const streak = computeStreak(habit as Habit, (logs ?? []) as HabitLog[], today);
  const totalDone = (logs ?? []).length;
  const grid = buildMiniGrid(habit as Habit, (logs ?? []) as HabitLog[], today);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Back */}
      <Link
        href="/dashboard"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: 'var(--text-secondary)',
          fontSize: 13,
          textDecoration: 'none',
        }}
      >
        ← Back to Dashboard
      </Link>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: 16,
            background: (habit.color ?? '#F97316') + '22',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 26,
          }}
        >
          🏃
        </div>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
            {habit.title}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            {habit.schedule_type === 'daily' ? 'Every day' : 'Specific days'} ·
            Target {habit.target_per_day}×/day
          </p>
        </div>
      </div>

      {/* Stat row */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {[
          { label: 'Current Streak', value: `${streak} days`, icon: '🔥', color: '#F97316' },
          { label: 'Total Done', value: String(totalDone), icon: '✅', color: '#22C55E' },
        ].map((s) => (
          <div
            key={s.label}
            style={{
              background: 'var(--surface)',
              border: `1px solid var(--border)`,
              borderLeftWidth: 3,
              borderLeftColor: s.color,
              borderRadius: 12,
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flex: 1,
              minWidth: 160,
            }}
          >
            <span style={{ fontSize: 20 }}>{s.icon}</span>
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
                {s.value}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                {s.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 12-week grid */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
          12-Week Streak Grid
        </h2>
        <div style={{ display: 'flex', gap: 2, overflowX: 'auto' }}>
          {grid.map((week, wi) => (
            <div key={wi} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {week.map((date) => {
                const isFuture = date > today;
                const intensity = isFuture
                  ? 0
                  : heatmapIntensity([habit as Habit], (logs ?? []) as HabitLog[], date);
                return (
                  <div
                    key={date}
                    title={date}
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 3,
                      background: isFuture
                        ? 'var(--border)'
                        : `rgba(249, 115, 22, ${INTENSITY_OPACITY[intensity]})`,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Recent logs */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
          Recent Logs
        </h2>
        {(logs ?? []).slice(0, 10).map((log: any) => (
          <div
            key={log.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              paddingBottom: 10,
              borderBottom: '1px solid var(--border)',
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: '#22C55E22',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
              }}
            >
              ✓
            </div>
            <span style={{ flex: 1, fontSize: 13, color: 'var(--text-secondary)' }}>
              {log.local_date}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {log.count}× completed
            </span>
          </div>
        ))}
        {(logs ?? []).length === 0 && (
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No logs yet.</p>
        )}
      </div>
    </div>
  );
}
