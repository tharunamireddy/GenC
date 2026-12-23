-- Run only in a restricted SQL editor. Counts only. No address construction.
WITH roster AS (
 SELECT college_id, role, active, activated, permissions, email, roll,
        lower(btrim(email)) AS normalized,
        count(*) OVER (PARTITION BY lower(btrim(email))) AS copies
 FROM public.users
), classified AS (
 SELECT college_id,active,activated,
 CASE WHEN permissions->>'eventExpiresAt' IS NOT NULL THEN 'temporary event'
      WHEN email<>btrim(email) OR normalized !~ '^[^@[:space:]]+@[^@[:space:]]+[.][a-z]{2,}$' THEN 'review format'
      WHEN normalized ~ '[.](invalid|example|localhost|test)$' OR normalized ~ '@example[.](org|net|com)$' THEN 'placeholder'
      WHEN copies>1 THEN 'duplicate'
      WHEN split_part(normalized,'@',2)='srmist.edu.in' THEN 'srmist.edu.in candidate only'
      WHEN split_part(normalized,'@',2)='svcet.edu.in' THEN 'svcet.edu.in candidate only'
      ELSE 'other address, verify independently' END AS category,
 copies>1 AS duplicate,
 (college_id='srmist-ramapuram' AND lower(email)=lower(roll)||'@students.srmist.invalid'
  OR college_id='svcet' AND lower(email)=lower(roll)||'@svcet.invalid') AS legacy_format
 FROM roster WHERE role='student'
)
SELECT college_id,active,activated,category,count(*) AS students,
 count(*) FILTER (WHERE duplicate) AS duplicate_rows,
 count(*) FILTER (WHERE legacy_format AND category='placeholder' AND NOT duplicate) AS recognized_legacy_rows
FROM classified GROUP BY college_id,active,activated,category
ORDER BY college_id,active DESC,activated DESC,category;
