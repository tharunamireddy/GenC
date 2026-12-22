-- Read-only. Keep this export private. These IP addresses may identify a proxy or a shared campus network.
-- Group recent API activity by the original sign-in, even when it predates the incident.
WITH recent AS (
 SELECT session_ref, min(created_at) AS first_request, max(created_at) AS last_request,
        count(*) FILTER (WHERE status BETWEEN 200 AND 299) AS successful_requests,
        count(DISTINCT ip) AS observed_ip_count
 FROM public.activity_events
 WHERE created_at >= now() - interval '48 hours' AND session_ref IS NOT NULL
 GROUP BY session_ref
)
SELECT e.user_id,e.role,e.created_at AS signed_in_at,e.session_id AS audit_reference,
       e.ip,e.ip_source,e.reported_ip,e.agent,r.first_request,r.last_request,
       r.successful_requests,r.observed_ip_count,
       EXISTS (SELECT 1 FROM public.sessions s WHERE s.id=e.session_id AND s.expires_at>now()) AS unexpired
FROM public.login_events e LEFT JOIN recent r ON e.session_id=r.session_ref
WHERE r.session_ref IS NOT NULL OR e.created_at>=now()-interval '48 hours'
ORDER BY coalesce(r.last_request,e.created_at) DESC;
