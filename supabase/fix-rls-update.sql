-- Fix: grant UPDATE on users table to authenticated role
-- and ensure RLS policies allow users to update their own row

-- 1. Grant all needed permissions to authenticated role
GRANT SELECT, INSERT, UPDATE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_logs TO authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 2. Drop and recreate the users RLS policy to explicitly allow UPDATE
DROP POLICY IF EXISTS "users: own row only" ON public.users;

CREATE POLICY "users: select own"
  ON public.users FOR SELECT
  USING (id = auth.jwt() ->> 'sub');

CREATE POLICY "users: insert own"
  ON public.users FOR INSERT
  WITH CHECK (id = auth.jwt() ->> 'sub');

CREATE POLICY "users: update own"
  ON public.users FOR UPDATE
  USING (id = auth.jwt() ->> 'sub')
  WITH CHECK (id = auth.jwt() ->> 'sub');

-- 3. Verify policies
SELECT schemaname, tablename, policyname, cmd
FROM pg_policies
WHERE tablename = 'users';
