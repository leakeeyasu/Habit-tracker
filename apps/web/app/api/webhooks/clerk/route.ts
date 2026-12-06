import { NextResponse } from 'next/server';
import { Webhook } from 'svix';
import { createServiceClient } from '../../../../lib/supabase';

export const runtime = 'nodejs';

const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET!;

interface ClerkUserPayload {
  id: string;
  email_addresses: Array<{ email_address: string; id: string }>;
  primary_email_address_id: string;
  first_name: string | null;
  last_name: string | null;
  image_url: string | null;
}

export async function POST(req: Request) {
  const body = await req.text();
  const headers = {
    'svix-id': req.headers.get('svix-id') ?? '',
    'svix-timestamp': req.headers.get('svix-timestamp') ?? '',
    'svix-signature': req.headers.get('svix-signature') ?? '',
  };

  const wh = new Webhook(WEBHOOK_SECRET);
  let event: { type: string; data: ClerkUserPayload };

  try {
    event = wh.verify(body, headers) as { type: string; data: ClerkUserPayload };
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const db = createServiceClient();
  const { type, data } = event;

  if (type === 'user.created' || type === 'user.updated') {
    const primary = data.email_addresses.find(
      (e) => e.id === data.primary_email_address_id
    );
    const email = primary?.email_address ?? '';
    const displayName =
      [data.first_name, data.last_name].filter(Boolean).join(' ') || email.split('@')[0];

    // Upsert user (idempotent — updated may arrive before created)
    await db.from('users').upsert(
      {
        id: data.id,
        email,
        display_name: displayName,
        avatar_url: data.image_url,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    // Ensure a default free subscription row exists
    await db.from('subscriptions').upsert(
      {
        user_id: data.id,
        plan: 'free',
        status: 'active',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id', ignoreDuplicates: true }
    );
  }

  if (type === 'user.deleted') {
    // Cascade delete — Supabase FK cascades handle child rows
    await db.from('users').delete().eq('id', data.id);
  }

  return NextResponse.json({ received: true });
}
