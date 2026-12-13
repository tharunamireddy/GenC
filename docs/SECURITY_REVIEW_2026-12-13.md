# GenC security review — 13 December 2026

This review used source inspection and isolated local regression tests. Live exploit attempts and load floods were outside the review. Findings describe the inspected code and cannot establish that the whole deployment is vulnerability-free.

## Findings

| Priority | Finding | Impact and current handling |
| --- | --- | --- |
| Critical, patched previously | Hosted demo authentication issued privileged sessions without a password | Commit 2728c4e disables hosted demo access. Identified seeded staff accounts were disabled and staff sessions revoked during recovery. |
| High, patched previously | Browser execution reports supplied official coding scores | Production now requires trusted execution. With no runner, practice solutions are saved for review and assessment scoring waits. Historical browser scores need separate evidence review. |
| High, residual | Proctoring relies on browser fullscreen, visibility and focus events | A modified browser or direct client can omit exit reports. DND acknowledgement is a client assertion. The server enforces deadlines, assignment, entry keys and revision checks, but cannot establish that a student remained in fullscreen or used no outside assistance. A second device is also outside visibility. |
| High, residual | Predictable initial student credentials | Accounts whose passwords remain their roll number can be impersonated by someone knowing that roll. Require activation/password changes and use MFA for privileged accounts. This review does not reset students' credentials. |
| Medium–high, partly mitigated locally | Application request limits omitted GET traffic and skipped assessment routes at middleware level | All traffic now has bounded network buckets before parsing, with additional account authentication and session budgets. Existing assessment user write limits remain. Limits are in-memory, reset on restart and are independent per replica. Edge limits remain necessary for distributed floods. |
| Medium, residual | Bootstrap loads large collections, and browser-test tickets create database rows | Authorized repeated requests can consume DB resources. Current request limits reduce throughput. Pagination, scoped SQL and per-user outstanding-ticket limits would reduce cost further. |
| Medium, residual | Upload parsing precedes controller authorization | Multipart limits bound size, but unauthorized requests can still spend parsing resources. Move access checks into a guard before upload interception. |
| Medium, residual | Broad coordinator scope by default | Empty class/college scope grants broad access by design. Restrict individual coordinators to their assigned classes and keep security review owner-only. |
| Medium, addressed locally | No complete sign-in IP/session review | New login_events records every successful session, with timestamp, role, device, connection IP and reported forwarded IP. Owner/super-admin review can revoke individual sessions. |
| Informational | SQL-looking text in stored names | Parameters are used for inspected database writes. Stored attack strings alone do not demonstrate SQL injection. |

## Proctoring boundaries

A server deadline prevents a modified local timer from extending an assessment. Server-side assignment checks and entry keys restrict ordinary cross-account access. Fullscreen and tab-change reports remain client-controlled. Heartbeats could help detect connectivity gaps but would not prove focus or prevent another device. Treat these controls as deterrence and evidence collection. For high-stakes exams, use supervised or managed-device assessment alongside trusted grading.

## Sign-in monitoring

Settings displays the latest 200 sign-ins retained for 30 days. Cross-account network matches within 24 hours are flagged when roles differ and at least one role is trainer, coordinator or super-admin. Matches are recomputed so either login order is detected.

The exact owner account defaults to trainer-tharun-amireddy and can be configured using SECURITY_OWNER_ID. Its sign-ins are retained but excluded from cross-account match alerts. The exemption follows the account, not the IP. An attacker using that owner account therefore also benefits from the requested exemption.

Shared campus NAT, VPNs and reverse proxies can produce false positives. A match supports review and does not establish a person's identity. Revoking a session immediately prevents further authenticated requests with its cookie, but the account can sign in again using valid credentials.

Only the owner and super-admin may read this security history or revoke sessions. Responses expose a separate session identifier and never the authentication cookie hash or CSRF secret.

## IP trust and deployment

The backend's socket address commonly belongs to a proxy. Forwarded addresses are stored separately and labelled reported. They are not used for authentication or enforcement. Configure TRUSTED_PROXY_CIDRS only after verifying the proxy chain and sanitization on both Vercel and Render. Express then resolves req.ip using that allowlist. With an empty setting, enforcement uses the connection address.

Verify using two known client networks and confirm that a caller-supplied forwarded header cannot change the trusted address. Blindly trusting the first forwarded address or a fixed hop count across different ingress paths would enable spoofing.

References
- [Express proxy trust](https://expressjs.com/en/guide/behind-proxies/)
- [Vercel request headers](https://vercel.com/docs/headers/request-headers)
- [Render request logs](https://render.com/docs/logging)

## Limits and follow-up

The backend network budget is deliberately shared-network tolerant at 6,000 requests/minute and 1,200 authentication requests/minute per resolved network address. Account authentication is limited to 20 requests/minute and a session cookie to 240 requests/minute. Invalid cookies can evade the session-specific bucket but still encounter the network budget. A 10,000-key cap bounds limiter memory. These values require real traffic tuning.

Confirm edge/WAF limits and protect the publicly reachable backend as well as the frontend. Enable privileged-account MFA, review database and storage policies, rotate any exposed provider credentials, and perform a separate dependency/security configuration audit. No volumetric DDoS capacity claim is made.

This increment is local until explicitly deployed. Existing historical sessions have no new login_events entry. IP addresses cannot be recovered retroactively from the earlier session schema.

## Denied API monitoring and upload authorization patch

Denied API responses (401, 403, 404 and 429) now generate `security.api_denied` audit events. Identity is attached only after validating a server-side session; anonymous or invalid-cookie requests remain unattributed. Events include status, HTTP method, route template, connection/resolved IP, separately labelled reported forwarded IP, and a bounded user-agent. Raw URLs, query strings, bodies, passwords, cookies and reset tokens are excluded. Unknown routes are grouped rather than storing attacker-controlled paths.

The owner/super-admin can read the latest 100 events in Settings → Sign-in security. The page polls every 15 seconds while visible. This is an in-app alert feed, not an email or push notification service; it does not notify an owner while the page is closed. The owner exemption for cross-role network matches does not exempt denied API actions from auditing. Existing session revocation remains available in the sign-in table.

To avoid logging becoming a denial-of-service vector, events are sampled once per network/account/method/route/status per minute, capped at 60 writes per minute per process and eight concurrent writes. Limits are in memory and reset on restart. Failures are reported to server logs without delaying or changing the original denied response. Records expire after 30 days. Shared IPs and normal expired sessions can trigger events; these are review evidence, not proof of compromise.

Announcement uploads now pass session, CSRF, role and class-access checks in a Nest guard before the multipart interceptor parses the upload. Controller checks remain as defense in depth. Existing multipart size/part limits still apply.

Deployment: deploy the backend and frontend together. Backend initialization creates the audit lookup index idempotently; no manual data reset is needed. Provider WAF/rate limits, privileged MFA, and tamper-resistant proctoring are not implemented by this patch. Server-trusted grading remains required for official scores.
