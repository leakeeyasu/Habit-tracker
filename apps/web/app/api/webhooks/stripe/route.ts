import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe, STRIPE_WEBHOOK_SECRET } from '../../../../lib/stripe';
import { createServiceClient } from '../../../../lib/supabase';

// Stripe requires the raw body for signature verification.
export const runtime = 'nodejs';

export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get('stripe-signature');

  if (!sig) return NextResponse.json({ error: 'No signature' }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Webhook error';
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const db = createServiceClient();

  async function upsertSubscription(
    stripeSubId: string,
    customerId: string,
    data: Record<string, unknown>
  ) {
    await db
      .from('subscriptions')
      .update(data)
      .eq('stripe_subscription_id', stripeSubId);

    // If not found by subscription ID, try by customer ID
    const { count } = await db
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('stripe_subscription_id', stripeSubId);

    if (!count) {
      await db
        .from('subscriptions')
        .update(data)
        .eq('stripe_customer_id', customerId);
    }
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode !== 'subscription') break;
      const sub = await stripe.subscriptions.retrieve(session.subscription as string);
      await upsertSubscription(sub.id, session.customer as string, {
        plan: 'pro',
        status: sub.status,
        stripe_subscription_id: sub.id,
        stripe_customer_id: session.customer as string,
        current_period_end: new Date((sub as any).current_period_end * 1000).toISOString(),
        cancel_at_period_end: sub.cancel_at_period_end,
        updated_at: new Date().toISOString(),
      });
      break;
    }

    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      await upsertSubscription(sub.id, sub.customer as string, {
        plan: sub.status === 'active' || sub.status === 'trialing' ? 'pro' : 'free',
        status: sub.status,
        current_period_end: new Date((sub as any).current_period_end * 1000).toISOString(),
        cancel_at_period_end: sub.cancel_at_period_end,
        updated_at: new Date().toISOString(),
      });
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      await upsertSubscription(sub.id, sub.customer as string, {
        plan: 'free',
        status: 'canceled',
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      });
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const subId = typeof invoice.subscription === 'string'
        ? invoice.subscription
        : invoice.subscription?.id;
      if (subId) {
        await db
          .from('subscriptions')
          .update({ status: 'past_due', updated_at: new Date().toISOString() })
          .eq('stripe_subscription_id', subId);
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
