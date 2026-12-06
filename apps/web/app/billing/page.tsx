import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { createServiceClient } from '../../lib/supabase';
import { DashboardNav } from '../../components/DashboardNav';
import { BillingClient } from './BillingClient';

export default async function BillingPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const db = createServiceClient();
  const { data: subscription } = await db
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .single();

  const plan: 'free' | 'pro' = subscription?.plan ?? 'free';
  const status: string = subscription?.status ?? 'active';
  const periodEnd: string | null = subscription?.current_period_end ?? null;
  const cancelAtPeriodEnd: boolean = subscription?.cancel_at_period_end ?? false;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <DashboardNav />
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px' }}>
        <BillingClient
          plan={plan}
          status={status}
          periodEnd={periodEnd}
          cancelAtPeriodEnd={cancelAtPeriodEnd}
        />
      </main>
    </div>
  );
}
