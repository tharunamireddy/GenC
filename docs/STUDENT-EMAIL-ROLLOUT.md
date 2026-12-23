# Student sign-in email verification

## Read-only preparation

The current model stores one unique text email per user. It has no historical proof that the listed student owns that mailbox. The login code compares email addresses case-insensitively. Roster imports use placeholders at students.srmist.invalid and svcet.invalid. The event registration flow is separate.

[Preview SQL](../tools/sql/student-email-preview.sql) is a single SELECT. It reports counts grouped by college, activation, active status and category. It returns no names, rolls, addresses, hashes or session data. Run only with a read-only connection in an approved environment. A format check is approximate. Review duplicate_rows even for placeholder and format categories. Counts include inactive and temporary accounts separately. Neither a known domain nor passing this check proves ownership.

Synthetic preview from the in-memory test, aggregated across six synthetic student records

| Category | Students | Duplicate rows |
| --- | ---: | ---: |
| srmist.edu.in candidate only | 1 | 0 |
| svcet.edu.in candidate only | 1 | 0 |
| placeholder | 2 | 0 |
| duplicate | 2 | 2 |

The two synthetic placeholder rows match the known import formats. The preview reports these separately in `recognized_legacy_rows`. This count indicates format only. It cannot establish delivery, ownership or eligibility. Production counts are unknown.

## Existing students

1. Do not revoke sessions at rollout. Existing users keep their session until normal expiry, logout, replacement or a security change. The profile shows a pending college email for placeholder accounts.
2. Set `GENC_SRMIST_STUDENT_DOMAIN=srmist.edu.in` for SRM. SVCET accepts any valid mail domain with the exact roll before @ and an independent password. For students using roll-number passwords, verify their address independently first. Set backend-only `GENC_SVCET_VERIFIED_EMAILS` to a private JSON object mapping uppercase roll numbers to verified full addresses. Keep the mapping in place during enrollment. Never commit roster values. The SVCET domain setting is no longer used.
3. On the next sign-in, the student supplies their full email and existing password. Entering just a roll with the correct password prompts for the full address. The server matches the original college, roll and exact stored placeholder, then checks the supplied address against the configured domain. The supported source patterns are roll@students.srmist.invalid for srmist-ramapuram and roll@svcet.invalid for svcet.
4. The eight-digit mailbox code expires in five minutes after issue. Five failed attempts exhaust it. A new request requires waiting one minute. After verification the student has ten minutes to choose a different password. Email and password change together on the existing account. The user ID, class, progress, attendance, assessments and certificates stay linked. The reset ends sessions for that account. A fresh password sign-in and separate six-digit OTP are required.
5. The 15-day reset limit starts with each successful student password setup or reset after rollout, including enrollment. Earlier resets are not backfilled. Both recovery issuance and reset completion check the limit. Students who forget a new password during that window need coordinator assistance. Prepare a separate identity-verified incident response process before rollout. Staff remain outside this cooldown.
6. For alternative mailbox formats, duplicate addresses, unrecognized placeholders or inaccessible inboxes, require a coordinator to verify identity and the institution's mapping independently. Match the stable ID, college and roll, preserve the same account and review the individual correction before applying it. Do not guess addresses or reimport users. No bulk changes are part of the preview.

## Future students

Use the onboarding form with real addresses. The three legacy roster generators now require `GENC_VERIFIED_EMAIL_FILE` pointing to a private JSON object keyed by roll with independently verified email values. Keep this file outside the repository. The generators refuse missing mappings, duplicates and reserved domains. Existing roll conflicts are never a way to migrate an email.

## Release gates for a future operator

1. Keep the backend release on hold until the normal student roster is ready. This build enforces email verification by default. Missing key, unusable email, ambiguous address, sender exhaustion and failed delivery block new student sessions. There is no password-only fallback. The two existing college exceptions still require a matching password hash and a successful OTP.
2. Stage the student_challenges schema, users.student_reset_at, password_tokens.pending_email and requested_at columns, updated invalidation trigger and runtime grants from the existing migration tooling. The read-only preview does not apply any migrations. Do not run incident revocation scripts as part of this change. Verify on a disposable database with synthetic accounts and mock senders. Preserve the existing cookie settings, browser keys and session records.
3. Provision a dedicated random 32-byte key as 64 hexadecimal characters in backend-only GENC_STUDENT_OTP_KEY. All replicas must share the key. Never place it in client configuration or logs. Rotation invalidates pending codes. Verify existing sender readiness and available quota for a class-wide sign-in burst plus password recovery. Delivery is synchronous. Provider acceptance does not confirm receipt. The configured quota counts are estimates under concurrency.
4. Release the compatible frontend before switching API traffic to the new backend. Drain older API instances so password-only student sign-in is no longer available. Verify the normal sign-in flow separately from initial password setup, staff TOTP, recovery and temporary campus events. For a failed release pause new sign-ins, retain active sessions and correct the deployment. Do not route around verification.
5. Existing sessions retain their current expiry and revocation rules. A password check alone does not replace them. Completing a new sign-in retains GenC's single-session policy. Changing an email requires an authenticated normal student session, CSRF protection, current password and a code for the new inbox. The change signs the student out and invalidates pending recovery and verification challenges. Future sign-in and recovery use the new address. Legacy sessions combined with predictable roll passwords merit extra care during roster review.
6. Login codes are bound to the production browser key. Email change codes are bound to the initiating session. Each purpose has a separate challenge, five attempts and a five-minute expiry. Restart the form after 60 seconds to request a replacement. Delivery is limited to three requests per normalized mailbox per database minute, alongside request and account limits. Monitor delivery failures and throttling without recording codes or message bodies.
