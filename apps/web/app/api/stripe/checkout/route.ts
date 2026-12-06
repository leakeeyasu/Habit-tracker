import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { stripe, STRIPE_MONTHLY_PRICE_ID, STRIPE_YEARLY_PRICE_ID } from '../../../../lib/stripe';
import { createServiceClient } from '../../../../lib/supabase';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { interval } = (await req.json()) as { interval: 'monthly' | 'yearly' };
  const priceId = interval === 'yearly' ? STRIPE_YEARLY_PRICE_ID : STRIPE_MONTHLY_PRICE_ID;

  const db = createServiceClient();

  // Look up or create Stripe customer
  const { data: sub } = await db
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .single();

  let customerId: string | undefined = sub?.stripe_customer_id ?? undefined;

  if (!customerId) {
    const { data: user } = await db
      .from('users')
      .select('email, display_name')
      .eq('id', userId)
      .single();

    const customer = await stripe.customers.create({
      email: user?.email,
      name: user?.display_name,
      metadata: { clerk_user_id: userId },
    });
    customerId = customer.id;

    await db
      .from('subscriptions')
      .update({ stripe_customer_id: customerId })
      .eq('user_id', userId);
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/billing?success=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/billing`,
    subscription_data: { metadata: { clerk_user_id: userId } },
  });

  return NextResponse.json({ url: session.url });
}
