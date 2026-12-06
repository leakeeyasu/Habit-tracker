import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/** Browser / server-component client using the anon key + Clerk JWT. */
export function createSupabaseClient(clerkToken: string) {
  return createClient(url, anonKey, {
    global: {
      headers: { Authorization: `Bearer ${clerkToken}` },
    },
  });
}

/** Server-only service-role client for webhook handlers. */
export function createServiceClient() {
  if (typeof window !== 'undefined') {
    throw new Error('Service client must only be used on the server.');
  }
  return createClient(url, serviceKey);
}
