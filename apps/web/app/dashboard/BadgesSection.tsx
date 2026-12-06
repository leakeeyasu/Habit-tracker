import type { Habit, HabitLog } from '@shared/types';
import { computeEarnedBadges, type BadgeKey } from '@shared/logic';

interface Props {
  totalXp: number;
  habits: Habit[];
  logs: HabitLog[];
}

const BADGE_META: Record<BadgeKey, { label: string; desc: string; icon: string }> = {
  first_checkin: { label: 'First Check-in', desc: 'Logged your first habit', icon: '✨' },
  streak_7:      { label: '7-Day Streak',   desc: '7 consecutive days',       icon: '🔥' },
  streak_30:     { label: '30-Day Streak',  desc: '30 consecutive days',      icon: '🏅' },
  streak_100:    { label: '100-Day Streak', desc: '100 consecutive days',     icon: '🏆' },
  level_5:       { label: 'Level 5',        desc: 'Reached level 5',          icon: '⭐' },
  level_10:      { label: 'Level 10',       desc: 'Reached level 10',         icon: '💫' },
  perfect_week:  { label: 'Perfect Week',   desc: 'All habits done 7 days straight', icon: '🎯' },
};

export function BadgesSection({ totalXp, habits, logs }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const earned = computeEarnedBadges(habits, logs, today, totalXp);

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 16,
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
        Badges{' '}
        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
          {earned.size}/{Object.keys(BADGE_META).length}
        </span>
      </h2>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
          gap: 12,
        }}
      >
        {(Object.keys(BADGE_META) as BadgeKey[]).map((key) => {
          const meta = BADGE_META[key];
          const isEarned = earned.has(key);

          return (
            <div
              key={key}
              style={{
                background: 'var(--surface-alt)',
                border: `1px solid ${isEarned ? '#F9731644' : 'var(--border)'}`,
                borderRadius: 12,
                padding: '14px 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                opacity: isEarned ? 1 : 0.4,
                transition: 'opacity 200ms',
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  background: isEarned ? '#F9731622' : 'var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                }}
              >
                {meta.icon}
              </div>
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: isEarned ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {meta.label}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  {meta.desc}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
