'use client';

import { useState } from 'react';

interface Props {
  plan: 'free' | 'pro';
  status: string;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

function Card({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: `1px solid ${accent ? '#F9731644' : 'var(--border)'}`,
        borderRadius: 16,
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {children}
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  loading,
  variant = 'orange',
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  loading?: boolean;
  variant?: 'orange' | 'outline' | 'danger';
  disabled?: boolean;
}) {
  const bg =
    variant === 'orange'
      ? '#F97316'
      : variant === 'danger'
      ? '#EF4444'
      : 'transparent';
  const border =
    variant === 'outline'
      ? '1px solid var(--border)'
      : variant === 'danger'
      ? '1px solid #EF444444'
      : 'none';

  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        height: 46,
        paddingInline: 24,
        borderRadius: 999,
        border,
        background: bg,
        color:
          variant === 'outline'
            ? 'var(--text-primary)'
            : variant === 'danger'
            ? '#EF4444'
            : '#fff',
        fontSize: 14,
        fontWeight: 700,
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.6 : 1,
        transition: 'opacity 150ms',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      {loading ? '…' : children}
    </button>
  );
}

const FEATURES: Array<{ label: string; free: boolean | string; pro: boolean | string }> = [
  { label: 'Active habits', free: '3', pro: 'Unlimited' },
  { label: 'Streaks & XP', free: true, pro: true },
  { label: '52-week heatmap', free: true, pro: true },
  { label: 'Badges', free: true, pro: true },
  { label: 'Custom heatmap palettes', free: false, pro: true },
  { label: 'Pro badge', free: false, pro: true },
  { label: 'Priority support', free: false, pro: true },
];

export function BillingClient({ plan, status, periodEnd, cancelAtPeriodEnd }: Props) {
  const [loading, setLoading] = useState<'monthly' | 'yearly' | 'portal' | null>(null);

  async function checkout(interval: 'monthly' | 'yearly') {
    setLoading(interval);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interval }),
      });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } finally {
      setLoading(null);
    }
  }

  async function openPortal() {
    setLoading('portal');
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } finally {
      setLoading(null);
    }
  }

  const isPro = plan === 'pro';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)' }}>
          Plans &amp; Billing
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
          Manage your subscription.
        </p>
      </div>

      {/* Current plan status */}
      <Card accent={isPro}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: isPro ? '#F9731622' : 'var(--surface-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
              }}
            >
              {isPro ? '👑' : '🆓'}
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                {isPro ? 'Pro Plan' : 'Free Plan'}
              </div>
              {isPro && periodEnd && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {cancelAtPeriodEnd
                    ? `Cancels on ${new Date(periodEnd).toLocaleDateString()}`
                    : `Renews on ${new Date(periodEnd).toLocaleDateString()}`}
                </div>
              )}
            </div>
          </div>
          <div
            style={{
              padding: '4px 12px',
              borderRadius: 999,
              background: isPro ? '#F9731622' : 'var(--surface-alt)',
              border: `1px solid ${isPro ? '#F9731644' : 'var(--border)'}`,
              fontSize: 12,
              fontWeight: 700,
              color: isPro ? '#F97316' : 'var(--text-muted)',
            }}
          >
            {isPro ? 'Active' : 'Free'}
          </div>
        </div>

        {isPro ? (
          <PrimaryButton
            onClick={openPortal}
            loading={loading === 'portal'}
            variant="outline"
          >
            Manage Subscription →
          </PrimaryButton>
        ) : (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <PrimaryButton
              onClick={() => checkout('monthly')}
              loading={loading === 'monthly'}
            >
              ⭐ Upgrade — $4.99/mo
            </PrimaryButton>
            <PrimaryButton
              onClick={() => checkout('yearly')}
              loading={loading === 'yearly'}
              variant="outline"
            >
              Save 2 months — $49.99/yr
            </PrimaryButton>
          </div>
        )}
      </Card>

      {/* Feature comparison */}
      <Card>
        <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
          Plan Comparison
        </h2>

        {/* Table header */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 80px 80px',
            gap: 8,
            paddingBottom: 10,
            borderBottom: '1px solid var(--border)',
          }}
        >
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
            Feature
          </span>
          <span
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              fontWeight: 600,
              textAlign: 'center',
            }}
          >
            Free
          </span>
          <span
            style={{
              fontSize: 12,
              color: '#F97316',
              fontWeight: 600,
              textAlign: 'center',
            }}
          >
            Pro
          </span>
        </div>

        {FEATURES.map((f) => (
          <div
            key={f.label}
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 80px 80px',
              gap: 8,
              paddingBottom: 10,
              borderBottom: '1px solid var(--border)',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{f.label}</span>
            <div style={{ textAlign: 'center', fontSize: 14 }}>
              {typeof f.free === 'boolean' ? (f.free ? '✅' : '—') : f.free}
            </div>
            <div
              style={{
                textAlign: 'center',
                fontSize: 14,
                fontWeight: typeof f.pro === 'string' ? 700 : 400,
                color: typeof f.pro === 'string' ? '#F97316' : undefined,
              }}
            >
              {typeof f.pro === 'boolean' ? (f.pro ? '✅' : '—') : f.pro}
            </div>
          </div>
        ))}
      </Card>

      {/* Downgrade note */}
      {isPro && cancelAtPeriodEnd && (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            background: '#EF444415',
            border: '1px solid #EF444433',
            fontSize: 13,
            color: '#EF4444',
            lineHeight: 1.5,
          }}
        >
          Your plan will downgrade to Free at the end of the billing period. Habits beyond 3 will
          become read-only until you archive down to 3.
        </div>
      )}
    </div>
  );
}
