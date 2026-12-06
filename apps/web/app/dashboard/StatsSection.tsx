import type { Habit, HabitLog } from '@shared/types';
import { computeLevel, xpForLevel } from '@shared/logic';

interface Props {
  totalXp: number;
  level: number;
  plan: 'free' | 'pro';
  habits: Habit[];
  logs: HabitLog[];
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: string;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 16,
        padding: '20px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        flex: 1,
        minWidth: 0,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          background: accent + '22',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 20,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
          {value}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
          {label}
        </div>
      </div>
    </div>
  );
}

export function StatsSection({ totalXp, level, plan, habits, logs }: Props) {
  const xpCurrent = xpForLevel(level);
  const xpNext = xpForLevel(level + 1);
  const xpProgress = ((totalXp - xpCurrent) / (xpNext - xpCurrent)) * 100;
  const totalCheckins = logs.length;
  const activeHabits = habits.filter((h) => !h.archivedAt).length;

  // Current streak: max streak across all habits
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <StatCard icon="🔥" label="Active habits" value={String(activeHabits)} accent="#F97316" />
        <StatCard icon="✅" label="Total check-ins" value={String(totalCheckins)} accent="#22C55E" />
        <StatCard icon="⭐" label={`Level ${level}`} value={`${totalXp.toLocaleString()} XP`} accent="#8B5CF6" />
        <StatCard
          icon={plan === 'pro' ? '👑' : '🆓'}
          label="Plan"
          value={plan === 'pro' ? 'Pro' : 'Free'}
          accent={plan === 'pro' ? '#F97316' : '#52525B'}
        />
      </div>

      {/* XP progress bar */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
            Level {level} → {level + 1}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {totalXp.toLocaleString()} / {xpNext.toLocaleString()} XP
          </span>
        </div>
        <div
          style={{
            height: 8,
            background: 'var(--surface-alt)',
            borderRadius: 999,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${Math.min(xpProgress, 100)}%`,
              background: '#8B5CF6',
              borderRadius: 999,
              transition: 'width 600ms ease',
            }}
          />
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {(xpNext - totalXp).toLocaleString()} XP to level {level + 1}
        </span>
      </div>
    </div>
  );
}
