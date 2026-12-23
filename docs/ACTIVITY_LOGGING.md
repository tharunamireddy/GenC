# GenC activity logging

## Rollout

1. Preserve existing Render, Vercel and database logs before their retention windows expire. Back up Postgres. New events start after rollout and cannot reconstruct earlier traffic.
2. In Render, set SECURITY_OWNER_ID to the intended owner's exact GenC user ID. Confirm that the account has settings permission. Review every super_admin, since that role also has access. Use the exact HTTPS FRONTEND_ORIGIN and keep demo access disabled. Set TRUSTED_PROXY_CIDRS only for verified ingress proxies that sanitize forwarded headers. Without this configuration the connection address may belong to a proxy.
3. Deploy the backend first. Startup applies the schema in backend/src/db.ts, including a PostgreSQL 14+ trigger. Confirm the database role can run the migration and check readiness. Deploy the frontend next.
4. Open Settings → Sign-in security → Activity history. Search after performing a normal authenticated read. Confirm the request ID matches X-Request-ID, the expected account appears and the session reference matches Sign-ins and sessions. Check one ordinary student account cannot access the history. Verify staff sign-in mail delivery separately with the configured sender and SECURITY_ALERT_EMAIL.
5. Monitor actual growth and latency during class. Review retention and notify users about the collection of account and network information. Restrict exports to incident responders.

## Investigation

Search by exact roll, email, account ID or request ID. Check time, method, route, status and elapsed milliseconds. Compare the session reference with the sign-in list, which shows the latest 200 sign-ins. Hover for the full non-secret reference. Verify the account and time before revoking a session. A shared campus IP alone cannot identify a person. The owner exemption affects the cross-role IP flag only.

API access alerts refresh while the panel is open and sample repeated denials. For continuous monitoring, route provider logs to a separately controlled alerting service. Watch for API security event recorded, api_failure, activity_log_write_failed, activity_log_shutdown_incomplete and activity_log_limited. Investigate spikes in 401, 403, 429 and 5xx against normal class times. Preserve evidence before remediation. Revoke suspicious sessions, rotate exposed credentials, review role and batch changes and confirm recovery from a clean account.

Read-only summary for the last hour in a restricted SQL editor

```sql
SELECT date_trunc('minute', created_at) AS minute, method, route, status, count(*) AS requests
FROM activity_events
WHERE created_at >= now() - interval '1 hour' AND status >= 400
GROUP BY 1, 2, 3, 4 ORDER BY 1 DESC, 5 DESC LIMIT 100;
```

## Scope and limits

- The API records server-validated actors when available, route templates, timing, status, network source, request ID and a public session reference. Status 499 indicates a disconnected client. No request bodies, query values, cookies, tokens, typed code or response bodies are copied into activity_events. Separate sign-in evidence includes user-agent and reported IP. Treat those as unverified.
- Successful health and readiness checks and OPTIONS are excluded. Anonymous events are limited to 300 per minute per process and 90 per address. The queue buffers about 2,000 events and retries transient failures. Crashes, overload or prolonged database outages can lose records. Health counters are per process and reset on restart.
- Cleanup targets seven days or the newest 200,000 sequence positions, whichever is shorter. Sign-ins and sampled denial events have separate 30-day cleanup. Other audit entries require a separate retention review.
- Selected sensitive operations write audit entries in their database transaction. General request history is asynchronous. A successful HTTP response does not establish a correct solution. Browser navigation and Studio actions are self-reported and can be omitted or fabricated. Direct SQL, cloud console activity, background operations and traffic rejected upstream require separate provider logs.
- RLS, restricted grants and an update/truncate trigger protect activity history. Retention requires deletion. Database owners and compromised privileged processes can still alter evidence. Use independent append-only storage, separate migration and runtime roles, phishing-resistant staff MFA and shared edge rate limits covering the origin as well as the frontend.

## External archive on Workers Free

GenC sends signed, compressed batches to the Worker in tools/security-archive. Only the Worker has a binding to the separate D1 database. The public route accepts signed inserts and exposes no read, update or delete operations. The Worker removes expired batches every 15 minutes in groups of up to 500. Cloudflare account administrators can still change the database. Protect that account separately and restrict access to the signing key.

Set GENC_ARCHIVE_URL and GENC_ARCHIVE_KEY together on every API instance. Use the full HTTPS Worker URL with /append and the same 64-character random hex value as the Worker's ARCHIVE_KEY secret. Keep the key out of source control and screenshots. An app instance started with both variables missing removes the export triggers, so coordinate changes across replicas. The queue starts with new events after setup. Old records are not backfilled.

Check the last archive receipt in Settings → Sign-in security → Activity history. After an authenticated request, allow up to a minute for normal delivery. Check the D1 console with this read-only query.

```sql
SELECT count(*) AS batches, datetime(max(received),'unixepoch') AS last_receipt_utc,
       sum(length(payload)) AS compressed_bytes
FROM batches;
```

Review archive_delivery_failed, archive_queue_expired and archive_source_expired logs. Batches can overlap after retries. Deduplicate by kind and event ID when reviewing evidence. The exporter tags actors, targets and IPs with a keyed hash. Treat archived records as sensitive. Gzip is compression. Protect the database and restrict exports. Monitor the 500 MB per-database free limit and daily account quotas. Stop and investigate delivery gaps before the local queue expires.

## Unusual activity

While the API is awake it checks committed database records every 30 seconds. Findings appear in Sign-in security and are recorded as security.anomaly in audit for 30 days. The affected account is the target. Failed login attempts alone never identify the caller. The system flags five failed attempts in five minutes, four verified permission denials in two minutes, a student denied staff settings or onboarding access, fifteen distinct practice credits in five minutes, six sensitive staff changes in five minutes, three distinct staff sign-in addresses in ten minutes or a staff sign-in after three recent failures. It suppresses duplicate findings per account and rule for 15 minutes. These rules assist review. They do not lock accounts. Sampling, API sleep and delayed logging may cause missed alerts.

## Staff MFA rollout

Every `super_admin` needs a password and an authenticator code. Missing setup blocks access, including existing password-only sessions. Verify the actual account role first. Coordinators and trainers retain their current policy.

If `GENC_STAFF_TOTP` is already configured, it takes precedence. Follow the full roster steps below and preserve its entries. Otherwise, for super admins only, follow steps 1–3 using only verified super-admin IDs, `node tools/enroll-staff.mjs --super-admin`, `.data/staff-enrollment/super-admin.env` and `GENC_SUPER_ADMIN_TOTP`. Verify each enrollment before enabling the release. Test login and rotation using the same selected map.

### Full staff enrollment

1. Before deploying, review the active non-student roster in a restricted SQL editor. Use the exact internal id. Verify recipients independently. Investigate unfamiliar privileged accounts before provisioning them.

```sql
SELECT id,name,email,role FROM users WHERE active AND role <> 'student' ORDER BY role,id;
```

2. Build with pnpm --filter @genc/backend build. On a private administrator computer, run node tools/enroll-staff.mjs separately for each verified staff ID. Each person enters their individual setup key in a time-based authenticator. Verify the six digits in the terminal. Avoid screen sharing, chat, screenshots and recorded terminals. Clear terminal scrollback afterwards.
3. Check the number of verified entries against the active roster. Store a protected backup of .data/staff-enrollment/render.env in a password manager. It contains all MFA seeds. Restrict access to the administrator. Set the single GENC_STAFF_TOTP variable in Render using the full JSON value. Preserve previously enrolled entries when adding staff. Never commit this file or paste it into chat.
4. Deploy the updated frontend before enabling the new backend. Once enabled, every non-student account without a valid unique seed is denied. Existing password-only staff sessions expire on rollout. Students keep their normal login. Check one staff login and one student login. Do not enable demo mode to recover access.
5. For loss or suspected exposure, verify identity offline and remove the affected ID from the Render map and the secure local copy. Redeploy to invalidate its sessions. Re-enroll with a fresh secret and update the complete Render map. Password recovery never resets MFA. TOTP can be phished. Restrict access to Render, its environment variables and the enrollment workstation.

## Owner browser notifications

Use a stable GENC_PUSH_KEY on all backend instances. It is a private P-256 VAPID key generated by web-push and encoded as base64url. Set the Render variable from the private .data/push/render.env file. Keep a protected backup. Rotating this key requires removing subscriptions and subscribing again. The public key is derived on the server. If the variable is absent no notifications are dispatched.

After deployment, open Settings → Sign-in security → Security notifications as the configured owner. Use a private device. On iOS or iPadOS 16.4 and later, add GenC to the Home Screen and launch it there first. Select Enable on this device and accept notifications. Enrollment queues an account-change notification. Check device receipt and refresh the device list. Provider acceptance alone cannot confirm delivery. Devices remain subscribed after sign-out until removed. Remove lost or shared devices from another trusted browser.

The backend groups staff logins, findings and selected account changes into encrypted counts. No account names, roll numbers or IPs enter the notification payload. Up to five devices can be enrolled. Delivery runs after each anomaly scan while the API is awake. Sleeping or offline hosts delay notifications. Temporary failures retry with backoff up to one hour. Expired endpoints are removed. A browser or platform may suppress delivery. Keep provider-level outage monitoring separate.
