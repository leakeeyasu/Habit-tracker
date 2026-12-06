import Link from 'next/link';
import type { Habit, HabitLog } from '@shared/types';
import { computeStreak, isDayComplete } from '@shared/logic';

interface Props {
  habits: Habit[];
  logs: HabitLog[];
}

export function RecentHabitsSection({ habits, logs }: Props) {
  const today = new Date().toISOString().slice(0, 10);

  if (habits.length === 0) {
    return (
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: '32px 20px',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontSize: 14,
        }}
      >
        No active habits yet. Create your first habit in the mobile app.
      </div>
    );
  }

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 16,
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
          Habits <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(read-only)</span>
        </h2>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {habits.map((h) => {
          const streak = computeStreak(h, logs, today);
          const doneToday = isDayComplete(h, logs, today);

          return (
            <Link
              key={h.id}
              href={`/dashboard/habits/${h.id}`}
              style={{ textDecoration: 'none' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  background: 'var(--surface-alt)',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'border-color 150ms',
                }}
              >
                {/* Icon */}
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: (h.color ?? '#F97316') + '22',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    flexShrink: 0,
                  }}
                >
                  🏃
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {h.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {h.schedule_type === 'daily' ? 'Daily' : 'Specific days'} · target {h.target_per_day}×/day
                  </div>
                </div>

                {/* Streak */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: 14 }}>🔥</span>
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: '#F97316',
                    }}
                  >
                    {streak}
                  </span>
                </div>

                {/* Today status */}
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: doneToday ? '#22C55E22' : 'var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontSize: 14,
                  }}
                >
                  {doneToday ? '✓' : '·'}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
