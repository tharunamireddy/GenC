# Local assessment load results

The November 20, 2026 run exercised 120 authenticated students against a temporary, disk-backed PGlite database on the development Mac. Each student used a separate session and one MCQ assessment. The HTTP phases launched all 120 requests together and waited for the phase to finish.

| Operation | p95 response time |
| --- | --- |
| Start assessment | 217 ms |
| Save draft, three rounds | 123–132 ms |
| Retry saved draft | 105 ms |
| Leave with a stale draft | 116 ms |
| Re-enter after API restart | 139 ms |
| Submit | 124 ms |
| Retry submission | 90 ms |

The normal background worker graded all 120 submissions correctly in 49.7 seconds after submission retries finished. It runs every five seconds and processes up to 12 jobs per cycle.

The test checks saved answers and original deadlines after closing and reopening the API and database. Re-entry counts reach two, repeated requests preserve the saved revision, and exactly one attempt and grading job exists per student. Final results are checked against the expected score.

A separate direct execution-service burst used 120 Python requests and the local Docker image. Two ran successfully and returned the expected output. The remaining 118 received a busy response. A retry after capacity became available succeeded. This measures the existing two-run limit.

The run uses pre-authenticated sessions and local HTTP. Password login, browser rendering, internet latency, hosted PostgreSQL, multi-process workers, and 1,000-student capacity require separate measurements. The current shared-IP authentication throttle admits 60 auth requests per minute, which also needs review before a simultaneous lab sign-in. The runner burst bypasses HTTP and its request limiter.

Run from the project root with `pnpm test:load`. Add `--runner` to the underlying command, `node backend/test/load.mjs --runner`, after building the backend to include the local Docker capacity check. That optional check expects the development machine’s `colima-genc` context, Docker binary and `genc-runner:local` image. The test creates and removes its own temporary database.
