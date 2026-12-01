-- Run this entire block, with no partial selection. Back up first.
-- Preserves staff, curriculum, configuration and December 1 event accounts.
DO $cleanup$
DECLARE
 student_ids text[];
 student_emails text[];
 attempt_ids text[];
 removed_count integer;
BEGIN
 SELECT coalesce(array_agg(id),ARRAY[]::text[]),coalesce(array_agg(email),ARRAY[]::text[])
 INTO student_ids,student_emails
 FROM public.users WHERE role='student' AND class_id IN ('cse-a','it-a','ece-a');
 SELECT coalesce(array_agg(id),ARRAY[]::text[]) INTO attempt_ids
 FROM public.attempts WHERE user_id=ANY(student_ids) OR class_id IN ('cse-a','it-a','ece-a');
 DELETE FROM public.jobs WHERE data->>'attemptId'=ANY(attempt_ids);
 DELETE FROM public.attempts WHERE id=ANY(attempt_ids);
 DELETE FROM public.password_tokens WHERE user_id=ANY(student_ids);
 DELETE FROM public.sessions WHERE user_id=ANY(student_ids);
 DELETE FROM public.mail_queue WHERE recipient=ANY(student_emails);
 DELETE FROM public.documents WHERE class_id IN ('cse-a','it-a','ece-a') OR owner_id=ANY(student_ids) OR id IN ('cse-a','it-a','ece-a');
 DELETE FROM public.users WHERE id=ANY(student_ids);
 GET DIAGNOSTICS removed_count = ROW_COUNT;
 RAISE NOTICE 'Removed % old demo students and their related records.', removed_count;
END;
$cleanup$;

-- Verification: remaining_old_demo_students should be 0.
SELECT count(*) AS remaining_old_demo_students FROM public.users
WHERE role='student' AND class_id IN ('cse-a','it-a','ece-a');
