# Browser grading

Deploy the backend first, then the frontend. No new environment variables or external runner subscription are needed for the new practice/assessment UI. Python, Java and JavaScript use the existing browser runtimes. Java supports the current TeaVM runtime's class-library subset; arbitrary native packages are not provided.

Run executes only on the device. For practice submission the server checks class access and issues a 15-minute ticket bound to the student, question, code hash and test-case hash. It sends test inputs, never expected outputs. The browser runs them sequentially and reports stdout/success; the server performs comparison and awards points once.

Assessment answers are submitted before test inputs are requested. The backend supplies only the saved source and tests for that student's submitted attempt. Results are stored as browser-verified, then graded by the existing worker. Keep the submission page open while checking. If interrupted, reopen the assessment or use Retry code verification. Closing the page does not discard submitted answers. Unanswered coding questions receive zero; answered coding questions wait for browser verification.

Test inputs exist transiently in memory and are not written to the application cache. Runtime frames/workers are destroyed. Browser developer tools or modified clients can still inspect inputs and fabricate reported outputs; clearing memory is not a confidentiality or anti-cheating guarantee. Expected outputs remain backend-only. Use a trusted isolated execution service before treating these results as secure high-stakes assessment evidence.

Practice lists and opened question content are cached for two minutes in tab memory. Syllabi are cached for one minute. Account changes, logout, unauthorized responses and relevant mutations invalidate cached data. Assessment attempts, test tickets and execution outputs are excluded. Updates from other devices become visible on the next fetch after TTL expiry. Cached content is never authoritative for authorization or scoring.

Validation: 54 backend tests pass and the frontend production build succeeds. Live browser/device checks are still required for Python/Java/JavaScript runtime downloads, full assessment completion, theme transitions at mobile widths and staff sidebar contrast. Browser automation was unavailable during this increment.

Additional client checks: `pnpm test:client` passes two tests covering cache TTL/deduplication/account boundaries and concise Python diagnostics.
