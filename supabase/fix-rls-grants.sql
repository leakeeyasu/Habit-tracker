-- Grant full table permissions to the authenticated role
-- (Supabase RLS policies control row-level access,
--  but the role itself needs base table privileges first)

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_logs TO authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT SELECT ON public.rewards TO authenticated;

-- Also grant sequence usage for uuid generation
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
