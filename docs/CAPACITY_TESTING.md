# Capacity testing

Run commands from the GenC project root. These scripts use the existing Node dependencies; Locust is not required.

## Functional regression

```sh
pnpm test
```

Covers authentication, authorization, assessment scheduling/timers/drafts/re-entry/submission, practice navigation and scoring, question fixtures, attendance, files, certificates and settings. Coding scoring tests use stubs in places; they do not certify a real Judge0 deployment.

## Isolated local load

```sh
pnpm test:load
LOAD_USERS=600 pnpm test:load
LOAD_USERS=1000 pnpm test:load
```

The default is 120 students. The allowed range is 1–1000. Each student has a distinct identity and session in a disposable local PGlite database. The script overrides database/execution/mail configuration and deletes its temporary database afterward. Do not run levels simultaneously when comparing timings.

Measures coding-library reads, shared-IP practice question opens, assessment start, three draft saves, retry safety, stale leave, API restart/re-entry, submit/retry and eventual MCQ grades. Practice opens intentionally report the existing 60-per-minute/IP throttle separately. HTTP requests have a 30-second timeout. Grading waits reflect the existing 12-jobs-per-five-seconds worker.

This is a synchronized burst benchmark, not a sustained user journey. It bypasses password login, uses local HTTP and does not measure hosted PostgreSQL, Vercel, internet latency, browser rendering, on-device compilation or real coding grading.

## Hosted demo test

Only run against your own isolated demo. This consumes provider resources and the optional smoke test creates a labeled paper, assessment and attempt retained for inspection. The application does not permit cancelling a sitting once attempts exist. It may update the demo student's aggregate assessment score. No real students or live assessments should share this environment.

```sh
LOAD_BASE_URL=https://gen-c-seven.vercel.app \
LOAD_DEMO_CONFIRMED=yes \
LOAD_MAX_CONCURRENCY=120 \
node tools/hosted-load.mjs
```

For a small run including assessment writes and actual MCQ grading:

```sh
LOAD_BASE_URL=https://gen-c-seven.vercel.app \
LOAD_DEMO_CONFIRMED=yes \
LOAD_MAX_CONCURRENCY=1 \
LOAD_ASSESSMENT_SMOKE=yes \
node tools/hosted-load.mjs
```

Run through the frontend to include its API proxy, session cookies and CSRF behavior. Three demo students authenticate once. Mixed bootstrap/library GET requests ramp through concurrency 1, 5, 15, 30, 60 and 120 up to the configured ceiling. Each level has three bursts with one-second pauses. The test stops raising load if errors exceed 1% or p95 exceeds five seconds. A timeout or 5xx cuts the current level short. The optional smoke test runs only if the read stages pass.

These are concurrent HTTP requests reusing three identities, not that many independent students. Passing the highest stage does not establish maximum capacity. The test has no real-browser measurements. Server-side code execution must be configured separately before benchmarking coding submissions.

## Before a real examination

- Fix and verify shared-IP throttling for college labs and reverse proxies without disabling abuse protection.
- Provision isolated unique test users for a realistic exam test. Pace password login separately from ongoing assessment traffic.
- Test 10, 30, 60, 120 and then higher student counts with realistic think time, autosaves and simultaneous final submission. Stop on errors, provider quota pressure or unacceptable latency.
- Measure hosted CPU/RAM, database pool waits/connections, HTTP error codes, latency, grading completion time and quota consumption alongside client timings.
- Verify cold starts independently from a warmed service. Use an always-running service for scheduled exams.
- Validate browser Python/Java/JavaScript execution on actual lab PCs, with cold and cached runtime downloads. HTTP load tools cannot measure students' device performance.
