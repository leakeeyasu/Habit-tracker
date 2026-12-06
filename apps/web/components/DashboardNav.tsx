'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: '📊' },
  { href: '/billing', label: 'Billing', icon: '⭐' },
];

export function DashboardNav() {
  const path = usePathname();

  return (
    <nav
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        height: 60,
        background: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 20 }}>🔥</span>
        <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>
          HabitTracker
        </span>
      </div>

      {/* Links */}
      <div style={{ display: 'flex', gap: 4 }}>
        {NAV.map((n) => {
          const active = path === n.href || (n.href !== '/dashboard' && path.startsWith(n.href));
          return (
            <Link
              key={n.href}
              href={n.href}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: active ? 600 : 400,
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                background: active ? 'var(--surface-alt)' : 'transparent',
                textDecoration: 'none',
                transition: 'background 150ms',
              }}
            >
              <span>{n.icon}</span>
              {n.label}
            </Link>
          );
        })}
      </div>

      <UserButton afterSignOutUrl="/sign-in" />
    </nav>
  );
}
