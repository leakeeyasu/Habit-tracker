-- ============================================================
-- Fix: ensure every signed-in user has a users + subscriptions row
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Insert users rows for any auth.users that don't have one yet
INSERT INTO public.users (id, email, display_name, timezone)
SELECT 
  au.id,
  au.email,
  COALESCE(
    au.raw_user_meta_data->>'display_name',
    au.raw_user_meta_data->>'full_name',
    split_part(au.email, '@', 1)
  ),
  'UTC'
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- 2. Insert subscriptions rows for any users that don't have one
INSERT INTO public.subscriptions (user_id, plan, status)
SELECT u.id, 'free', 'active'
FROM public.users u
LEFT JOIN public.subscriptions s ON s.user_id = u.id
WHERE s.user_id IS NULL
ON CONFLICT (user_id) DO NOTHING;

-- 3. Verify — show all users with their plan
SELECT 
  u.id,
  u.email,
  u.display_name,
  s.plan,
  s.status
FROM public.users u
LEFT JOIN public.subscriptions s ON s.user_id = u.id
ORDER BY u.created_at DESC;
