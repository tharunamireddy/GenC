-- Run once as the database owner with API traffic paused, after preserving logs.
-- Signs out EVERYONE. Activation links, reset codes and temporary entry gates expire.
-- Does not change passwords, grades, attempts, audit history or account status.
BEGIN;
SET LOCAL lock_timeout = '5s';
DELETE FROM public.sessions;
DELETE FROM public.password_tokens;
DELETE FROM public.documents WHERE kind='event_gate';
COMMIT;
SELECT (SELECT count(*) FROM public.sessions) AS remaining_sessions,
       (SELECT count(*) FROM public.password_tokens) AS remaining_reset_tokens,
       (SELECT count(*) FROM public.documents WHERE kind='event_gate') AS remaining_gates;
