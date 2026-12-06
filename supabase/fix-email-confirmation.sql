-- Confirm all existing unconfirmed users
-- (removes the "email not confirmed" error for accounts already created)
UPDATE auth.users
SET email_confirmed_at = now(),
    confirmation_token = '',
    updated_at = now()
WHERE email_confirmed_at IS NULL;

-- Verify: show all users and their status
SELECT id, email, email_confirmed_at
FROM auth.users
ORDER BY created_at DESC;
