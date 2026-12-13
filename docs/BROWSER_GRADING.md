# Browser grading

Run executes on the student's device. The server issues short-lived test tickets bound to the student, question, language, source and test set. Browser results give students feedback.

In production, official coding scores require the configured isolated runner. Practice submissions without a runner are saved in `documents` with kind `practice_review`, keyed by student, class and question. Students can resubmit for credit when the runner is available. Submitted assessments wait in the grading queue and resume automatically when the runner is configured. MCQs are checked by the backend. Historical scores are preserved.

Test inputs exist transiently in memory and are not written to the application cache. Runtime frames/workers are destroyed. Browser developer tools or modified clients can still inspect inputs and fabricate reported outputs; clearing memory is not a confidentiality or anti-cheating guarantee. Expected outputs remain backend-only. Use a trusted isolated execution service before treating these results as secure high-stakes assessment evidence.

Practice lists and opened question content are cached for two minutes in tab memory. Syllabi are cached for one minute. Account changes, logout, unauthorized responses and relevant mutations invalidate cached data. Assessment attempts, test tickets and execution outputs are excluded. Updates from other devices become visible on the next fetch after TTL expiry. Cached content is never authoritative for authorization or scoring.

Validation: 54 backend tests pass and the frontend production build succeeds. Live browser/device checks are still required for Python/Java/JavaScript runtime downloads, full assessment completion, theme transitions at mobile widths and staff sidebar contrast. Browser automation was unavailable during this increment.

Additional client checks: `pnpm test:client` passes two tests covering cache TTL/deduplication/account boundaries and concise Python diagnostics.
