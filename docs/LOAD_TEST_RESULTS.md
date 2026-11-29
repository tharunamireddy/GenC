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


## November 27, 2026 — hosted free-demo measurements

Target: https://gen-c-seven.vercel.app, proxying to https://genc-hgdq.onrender.com. The owner confirmed demo-only data. The backend readiness endpoint returned HTTP 200 before testing. Local test client used Node v26.13.1; the deployed backend is configured separately (reported Node 22 by the owner).

The bounded HTTP workload used three authenticated demo identities and a mixture of dashboard bootstrap and coding-library reads. Each level ran three bursts with one-second pauses. These counts represent concurrent requests, **not distinct students**. Latencies include client network time, Vercel proxying, Render and database queries. Provider CPU/RAM/database metrics were not available, so the slow layer cannot be conclusively identified.

| Concurrent requests | Total requests | HTTP errors | p95 |
| --- | --- | --- | --- |
| 1 | 3 | 0 | 1,936 ms |
| 5 | 15 | 0 | 2,211 ms |
| 15 | 45 | 0 | 2,046 ms |
| 30 | 90 | 0 | 3,172 ms |
| 60 | 180 | 0 | 5,662 ms |

All 333 measured read requests returned HTTP 200. At 60 concurrency the five-second p95 stop threshold was exceeded; the 120 stage was not attempted. No maximum supported student count has been established. This is a short burst test, not a sustained soak or a 120-student assessment test.

A subsequent low-load smoke test created one labeled paper and scheduled MCQ assessment for the CSE demo student. Start, save, idempotent save retry, submit, submission retry and actual background grading passed. The final score was 100%; grading was observed after 3,637 ms of polling wait, which is not an exact server processing duration. The paper and submitted attempt are retained for inspection; the demo student's aggregate assessment score can therefore change.

Fixture paper ID: `5fcb2acd-75b1-4367-8016-8889dabc0ec9`.
Fixture assessment ID: `schedule-coordinator-4adb58eb-534d-4726-8baf-e7e81befbd12-cse-a`.

The hosted public configuration reported execution disabled. Real coding execution/grading capacity was not tested. Browser Code Studio execution does not require that API service, but device performance and CDN runtime downloads require browser/lab-machine tests.

The functional suite passed all 53 tests. The first sandboxed invocation could not bind localhost (EPERM); rerunning with localhost access passed. Some functional coding-grade tests deliberately stub the execution service.

### Local repeat and configurable load

The local 120-user run passed all assessment correctness checks and coding-library reads. Coding-library p95 was 130 ms, assessment start 192 ms, save rounds 117–127 ms, reconnect 137 ms and submit 118 ms. All 120 MCQ grades completed in 49,607 ms after submission retries.

The updated runner supports `LOAD_USERS` from 1 to 1000, reports shared-IP practice throttling, bounds HTTP requests with timeouts, waits for all requests in a failed phase before cleanup, and scales its grading timeout to the batch count. See CAPACITY_TESTING.md for commands and limitations.


The 600-distinct-user local run also passed all assessment assertions. Library-read p95 was 697 ms; assessment start 814 ms; reconnect after restart 1,094 ms; submit 589 ms. All 600 grades were correct and the queue drained in 247,863 ms (about 4 minutes 8 seconds) after submission retries. The shared-IP practice-open burst accepted 60 requests and rate-limited 540 with HTTP 429. This is a demonstrated limit of the current policy, not an execution-engine capacity measurement. The current limiter uses the socket peer address; a reverse proxy may cause unrelated clients to share its bucket. No limiter or production behavior was modified in this testing increment.

Raw outputs are in `docs/test-results/2026-11-27-*.txt`. The 120 run predates the newly added practice-open throttle phase; the 600 run exercises that final phase. No 1,000-user run was performed.
