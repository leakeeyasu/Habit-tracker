import type { Habit, HabitLog } from '@shared/types';
import { heatmapIntensity } from '@shared/logic';

interface Props {
  habits: Habit[];
  logs: HabitLog[];
}

const INTENSITY_OPACITY = [0.06, 0.2, 0.45, 0.7, 1.0];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS = ['S','M','T','W','T','F','S'];

function buildWeeks(): string[][] {
  const weeks: string[][] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // go back 364 days so we have exactly 52 weeks + partial current
  const start = new Date(today);
  start.setDate(start.getDate() - 364);
  // align to Sunday
  start.setDate(start.getDate() - start.getDay());

  const cursor = new Date(start);
  while (cursor <= today) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(cursor.toISOString().slice(0, 10));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function HeatmapSection({ habits, logs }: Props) {
  const weeks = buildWeeks();
  const today = new Date().toISOString().slice(0, 10);

  // Month label positions
  const monthLabels: Array<{ label: string; col: number }> = [];
  let lastMonth = -1;
  weeks.forEach((week, wi) => {
    const m = new Date(week[0]).getMonth();
    if (m !== lastMonth) {
      monthLabels.push({ label: MONTHS[m], col: wi });
      lastMonth = m;
    }
  });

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
          Activity — 52 weeks
        </h2>
        {/* Legend */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Less</span>
          {INTENSITY_OPACITY.map((op, i) => (
            <div
              key={i}
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: `rgba(249, 115, 22, ${op})`,
              }}
            />
          ))}
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>More</span>
        </div>
      </div>

      {/* Grid wrapper — horizontally scrollable on small viewports */}
      <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
        <div style={{ display: 'flex', gap: 2, minWidth: 'max-content', position: 'relative' }}>
          {/* Day-of-week labels */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              marginRight: 2,
              paddingTop: 16,
            }}
          >
            {DAYS.map((d, i) => (
              <div
                key={i}
                style={{
                  height: 11,
                  fontSize: 9,
                  color: 'var(--text-muted)',
                  lineHeight: '11px',
                  width: 10,
                  textAlign: 'center',
                }}
              >
                {i % 2 === 1 ? d : ''}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {/* Month labels row */}
            <div style={{ display: 'flex', height: 16, position: 'relative' }}>
              {monthLabels.map((ml) => (
                <div
                  key={ml.label + ml.col}
                  style={{
                    position: 'absolute',
                    left: ml.col * 13,
                    fontSize: 10,
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {ml.label}
                </div>
              ))}
            </div>

            {/* Week columns */}
            <div style={{ display: 'flex', gap: 2 }}>
              {weeks.map((week, wi) => (
                <div key={wi} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {week.map((date) => {
                    const isFuture = date > today;
                    const intensity = isFuture ? 0 : heatmapIntensity(habits, logs, date);
                    return (
                      <div
                        key={date}
                        title={date}
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: 2,
                          background: isFuture
                            ? 'var(--border)'
                            : `rgba(249, 115, 22, ${INTENSITY_OPACITY[intensity]})`,
                          cursor: 'default',
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
