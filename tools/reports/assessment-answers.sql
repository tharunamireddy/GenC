-- Read-only: one row per saved answer, including unfinished attempts.
-- Add a WHERE clause for a specific roll number or assessment if desired.
SELECT
  u.roll,
  u.name,
  a.assessment_id,
  a.id AS attempt_id,
  a.submitted_at,
  a.grading_status,
  answer.key AS question_id,
  answer.value->>'language' AS language,
  answer.value->>'code' AS code,
  CASE WHEN jsonb_typeof(answer.value) = 'number'
    THEN answer.value::text END AS mcq_option_index,
  a.results->'browser'->answer.key AS browser_result
FROM public.attempts a
JOIN public.users u ON u.id = a.user_id
CROSS JOIN LATERAL jsonb_each(a.answers) AS answer(key, value)
-- WHERE upper(u.roll) = 'YOUR_ROLL_NUMBER'
ORDER BY a.submitted_at DESC NULLS FIRST, u.roll, answer.key;
