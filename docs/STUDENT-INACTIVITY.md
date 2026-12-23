# Student inactivity and recovery

## Before rollout

1. Back up the database. Verify super-admin authenticator access. Configure a separate, randomly generated 32-byte key as 64 hex characters in the backend secret GENC_STUDENT_ARCHIVE_KEY. Keep a protected copy separate from downloaded files. Export and restore require this key. Losing it makes removed records unrecoverable. Keep the same key for existing archives.
2. Apply the updated schema through the existing migration process before starting restricted runtime instances. The schema initializes last_visit_at at migration time for all existing accounts. Schedule the app update with the migration so everyone gets the grace period. Do not backdate from audit logs. Stop previous backend versions that do not enforce the cutoff.
3. Check outbound DNS for mail domain MX lookups and verify that institutional mail domains publish usable MX records. The address must also pass syntax, placeholder and account eligibility checks. A successful DNS lookup cannot establish mailbox ownership. Successful OTP verification does that. An unavailable resolver may delay or prevent delivery. Review failed or stuck sending rows after provider outages before retrying. Never log mail bodies.
4. Verify the complete backup and restore flow in staging with synthetic accounts and mocked mail before permitting removals. Confirm course access and grading after reactivation.

## Policy

During training the inactivity rule cannot disable login or purge an archive. Count 360 hours from the later of the last visit and batch completion. Explicit completion uses completedAt. Scheduled completion uses midnight in India after the last teaching day. A missing class or missing completion schedule keeps the account out of automatic expiry. Seven-day sessions remain separate. Sign-in and authenticated portal use refresh the 360-hour deadline, with activity writes limited to once a minute. Heartbeats, failed login, email requests and logout do not renew it. Inactive accounts fail authentication even if the background worker sleeps. The worker normally disables logins within five minutes of expiry and clears existing secrets and sessions. Other suspensions and shorter event access still apply. Accounts that have never logged in also expire. Existing SVCET students may see the compiler reminder once after rollout because earlier displays were not recorded.

## Super admin → Overview → Inactive students

Export one student at a time. Keep two protected copies of the encrypted .genc file. To remove the exported records, select Verify file & remove, select the saved file and confirm. The server checks the file against the current records in a transaction. A changed record requires another export. Oversized backups (over 240,000 encoded characters or 16 MB uncompressed) are blocked and retained in GenC. Do not use manual deletion as a workaround.

Removal covers the roster identity, student profile, progress, practice reviews, attempts, certificate records and the student's marks in shared attendance registers. It leaves a disabled internal ID, timestamps, backup fingerprint and separate audit, login and delivery history. It does not erase external storage, browser-local projects or existing backups. The file contains sensitive educational data, including assessment content. Restrict it to administrators.

Use Import backup on the same database before creating a new account for this student. Restore requires the exact file used for removal, the corresponding key, original class and an available email and roll number. Conflicts roll back the transaction. Restore retains the original ID and password reset cooldown. It creates a pending account with no usable password or session. Complete activation in Onboarding. For a placeholder address, use a temporary initial password and the verified college enrollment flow. Confirm the configured institutional mapping first.
