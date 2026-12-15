# GenC development log

Update this file after each completed development increment. Record the feature, verification actually performed, result, and known gaps. Do not describe planned or unrun tests as passing.

## 2026-11-19 - Project foundation and demo records

- Created independent Next.js/TypeScript frontend and NestJS/TypeScript backend packages in a pnpm workspace.
- Added environment examples, a PostgreSQL schema, a persistent local PGlite adapter, and parameterized queries.
- Added GNITS demo seed data: CSE/Java + DSA, IT/MERN, ECE/Python + DSA; 20 fictional students per class, three trainers, a coordinator, and a super admin.
- Reserved the requested Gmail addresses for the first student in each class. No email has been sent.
- Added versioned practice questions, MCQ/coding assessments, announcements, attendance history, schedules, and initial demo progress.
- Downloaded the official GNITS logo and the Inter variable font with its license. Visually inspected the logo.
- Verification: workspace dependency installation completed successfully. Backend type checking is being run before the next increment.
- Gaps: no HTTP controllers or frontend interface yet; no live database or code runner credentials supplied.

## 2026-11-19 - Authentication and service foundations

- Added hashed session tokens, HttpOnly cookie configuration, CSRF checks, password setup/reset tokens, class scoping, and coordinator permission checks.
- Added an external Judge0 execution adapter with time/memory limits; student code is never executed in the API host process.
- Added a durable grading queue, server-deadline finalization, private file storage adapter, resource expiry cleanup, and a Gmail API queue with coordinator-controlled sender limits.
- Verification: implementation-level type checking pending below; these services are not yet claimed as functionally verified.
- Gaps: hosted execution, Gmail OAuth, and Supabase storage require deployment credentials. No external email or grading request has been made.

## 2026-11-19 - Review increment 1: public website and role dashboards

- Added the public homepage, live program filters, syllabus outline dialogs, comparison slider, 3D hero, theme toggle, enquiry capture, and GNITS demo campus section.
- Added working demo session login for each requested student branch, trainer, coordinator, and super admin; added normal password sign-in and password-link API flow.
- Added API-backed student and staff dashboards, scoped class rosters/search, read-only practice/assessment catalogues, announcements, leaderboard/search, profile heatmap, and sample certificate download.
- Marked unimplemented code execution UI, assessment attempts, attendance editing, and settings as later increments. No fake submit actions are enabled.
- Verification: frontend and backend TypeScript checks PASS. Optimized Next.js production build PASS. Integration suite PASS: 14 tests, 0 failures (13 subtests plus the enclosing test).
- Covered: 60-student seed, three requested email mappings, HttpOnly/SameSite cookies, unauthorized/cross-class denial, trainer/coordinator scopes, answer/test-case redaction, CSRF/origin rejection, enquiry persistence, password reset single use, missing service errors, and expired training access.
- Initial integration run found a missing direct Express dependency; fixed and reran successfully.
- Local startup encountered macOS file-watcher exhaustion; removed backend watch mode and enabled frontend Webpack polling. Startup now serves the API and frontend.
- Browser QA: public homepage and login rendered; CSE demo login opened the correct dashboard; theme switch preserved the logged-in view; profile showed the requested test email. At a 390px viewport, document width was 390px (no horizontal overflow). Browser error logs were empty at inspection.
- Found the Next development indicator overlapping the narrow sidebar logout control; disabled the indicator. Removed a nested button/link in the header.
- Awaiting user review and confirmation before the next development increment.

### Explicit limitations for this handoff

- Local preview only; no Cloudflare/Render/Supabase deployment performed.
- No Gmail OAuth credentials, hosted PostgreSQL/storage, or sandbox runner connected. No emails sent.
- Assessment taking/submission, practice execution/grading UI, attendance writes, admin edits, certificate generation, and AI are not yet delivered.
- Local persistence uses PGlite; production requires DATABASE_URL. Demonstration records are fictional.

### Final review checkpoint

- Rechecked both TypeScript projects after UI fixes: PASS.
- Rechecked running frontend: HTTP 200. Backend health: status `ok`.
- Browser logout succeeded after hiding the development indicator and returned to the public homepage.
- Left the local preview running at http://127.0.0.1:3000 for user testing. No further feature development until the user confirms this increment.
- Run/restart instructions and a review checklist are in README.md.

## 2026-11-19 - Review increment 1 refinements requested by user

- Removed GNITS name, emblem, location, fictional batch counts, and college-specific FAQ from the public homepage. Removed the college identity object from the unauthenticated configuration response. Retained authenticated campus context and added full college name, logo, Hyderabad location, and branch to the student profile.
- Replaced the continuously spinning WebGL rings with a lightweight layered coding illustration using CSS perspective and a gentle hover response. The homepage no longer creates a WebGL canvas or runs its rendering loop.
- Corrected dark-mode button labels, green badges, completed-state icons, notices, and staff sidebar labels. Centered the theme icon and removed the 180-degree moon rotation.
- Added a top-right circular theme reveal using View Transitions where supported, with a directional overlay fallback. Theme changes preserve page/form state; reduced-motion users receive an immediate theme update.
- Added pointer-following glass highlights, translucent card hover surfaces, gentle lift/press feedback, and focus treatment. Pointer movement changes CSS variables without React rerenders.
- Added modal entry/exit and size transitions, login/recovery step transitions with email preservation, public/workspace and dashboard-section transitions, keyboard focus containment, and focus restoration on dialog close.
- Verification: frontend/backend TypeScript checks PASS; optimized production build PASS; backend integration suite PASS (14 tests, 0 failures), including a rerun after removing public college configuration.
- Browser QA: reviewed light/dark homepage and replacement artwork; public DOM contained no GNITS/Narayanamma references; no canvas present. Tested login -> recovery -> sign-in with retained email, student demo login, profile navigation, theme change without leaving profile, and logout. GNITS identity was visible in the authenticated profile. No horizontal document overflow at 390px mobile or 1280px desktop. Inspected browser error logs: empty.
- Final HTTP checks: frontend 200; API health `ok`; public configuration has eight courses and no college identity. Restarted the local preview with the updated backend.
- Review limits: appearance was inspected in the in-app browser; no full cross-browser/performance audit or automated contrast audit. Both theme-transition implementations are present; the native View Transition animation was not independently verified across browsers. Reduced-motion behavior is implemented but was not browser-emulated during this pass.
- No new feature increment started. Assessment execution, attendance editing, AI, and external deployment remain deferred. Awaiting the user's visual review before subsequent increments.

## Liquid motion design sketch

- Reviewed the three Skecher registry entries and Arc UI's Liquid Tab Bar documentation. Documented component placement, styling, motion, and integration requirements in LIQUID_MOTION_SKETCH.md.
- Live wiring is deferred because every reference requires project-specific adaptation or access to Pro source. No frontend dependencies or views changed. Skipped testing as requested.
- Installed Taste Skill 2.5.1 via its Codex marketplace. A new Codex session loads the plugin.

## Demo login velocity tabs

- Applied the Skecher Velocity Tabs interaction to the CSE, IT, and ECE branch selector using GenC's existing Motion dependency and theme colors. The glass selection stretches briefly as it accelerates and snaps into place with reduced motion enabled.
- Skipped testing for this iteration as requested.

## Stronger glass lens and public navbar

- Shared the spring-driven glass lens between the demo branch selector and the public navbar. Increased travel visibility with a tinted gradient, raised edge, and stronger velocity stretch. Added hover and keyboard-focus previews and preserved instant selection for reduced motion.
- Made public navigation sticky, preserved section anchors, and exposed the same controls through the phone menu.
- TypeScript checks and backend integration suite passed. Browser QA verified navbar anchor and active lens, visible stretch during the ECE selection, successful ECE demo login, logout, and the 390 px mobile menu closing after navigation with no horizontal overflow. No console errors were captured. The first logout visibility check timed out and a retry succeeded.

## Directional lighting and workspace navigation

- Added a shared stylesheet for upper-left highlights, offset shadows, hover lift, press depth, and keyboard focus on buttons and interactive cards. The selected glass lens carries its highlight while traveling.
- Extended velocity selection to the public program filters and footer actions. Added a spring-driven active indicator to role navigation and a bottom dock on phones. Login and recovery share the navigation spring. The comparison slider has a translucent edge that widens on press.
- Adapted the visual references with GenC's existing Motion and CSS stack. The comparison uses a narrow CSS blur and the existing draggable boundary.
- Production builds and TypeScript passed. Backend integration suite passed all 14 tests. In-browser checks covered the Intelligence filter, footer contact dialog, computed primary-button lighting in both themes, recovery and return, student sign-in, and Assessments selection in the phone dock at 390 × 844. Document width matched viewport width. Physical touch devices and reduced-motion settings were not independently tested this pass.

## Glass screen transitions and selection behavior

- The shared tab lens now follows committed selection. Hover and keyboard focus illuminate the target without changing the selected tab. Keyboard activation moves the lens.
- Theme switches and authentication changes use a temporary frosted pane. Theme and sign-in enter from the right, and logout reverses direction. Reduced motion applies the change immediately. Sign-in requests dashboard data before the reveal.
- Chrome browser checks passed with normal and reduced motion. Measured that hovering ECE left the lens in place, verified hover styling, activated ECE with Enter, signed in to the student dashboard and logged out. Both theme directions worked. Counted four glass transitions in normal mode and zero in reduced motion.
- Production build and TypeScript passed. Backend integration suite passed all 14 tests.

## Directional tab stretch

- Removed the radial hover glow on tabs. Moving a mouse inside the control stretches the selected glass surface toward the pointer by up to 9 px. The far edge stays anchored, labels remain still, and the surface springs back on exit. Horizontal groups and vertical workspace navigation use the same behavior along their own axes.
- Added a Home tab so the public navbar has a selected lens on first load. Touch taps and keyboard activation select directly. Reduced motion disables directional stretch.
- Chrome checks covered right and left extension, anchoring, return to rest, retained selection, keyboard activation, sidebar extension, and reduced motion. Emulated touch checks passed at 320 and 390 px. Production build and all 14 integration tests passed.

## Continuous glass reveal for theme and authentication

- Replaced the 235 ms cover and 340 ms uncover with a continuous feathered reveal. Theme uses 1,060 ms and authentication uses 1,180 ms. The outgoing view stays visible ahead of the moving optical edge. Logout travels in the opposite direction to sign-in.
- Used the rim lighting and localized blur in [Liquid Glass JS](https://github.com/dashersw/liquid-glass-js) as a visual reference. GenC uses browser view snapshots and a narrow CSS highlight. Browsers without View Transitions use a frosted dissolve. Reduced motion commits immediately.
- Removed the blank frame between theme icons. The returning homepage renders its headline and CSS artwork immediately so they appear under the logout reveal.
- Inspected captured frames of theme and authentication transitions. Chrome checks exercised both theme directions and a sign-in/logout round trip in native mode, with the native API disabled at phone width, and with reduced motion. Measured native elapsed times of 1.10–1.11 seconds for theme and 1.22–1.27 seconds for authentication. The fallback completed all four changes and reduced motion created zero glass layers. Production build and all 14 integration tests passed.

## November 19, 2026 · Student assessments

- Students can open an assigned checkpoint from Overview or Assessments, start or resume one timed attempt, answer MCQs, write code in the assigned language, review their answered count and confirm submission. The editor disables autocomplete, autocorrect and spellcheck. Opening the description leaves the timer untouched.
- The server sets the deadline to the earlier of the time allowance and the assessment closing time. The clock continues through disconnections. The tab retains unsynced edits in session storage and retries on reconnect. At expiry the server accepts the last synced draft. Competing edits from another tab require reopening the latest server draft.
- Access checks enforce student role, class, publication, schedule and training access. The question text is released on start. Answer keys and hidden test cases stay on the server. Repeated starts and submissions reuse the same attempt and grading job.
- Students receive a receipt and an aggregate score. Finished grades update class progress and ranking inputs. A coding submission waits when the external runner is disconnected. The worker picks up waiting jobs when the configured runner becomes available.
- The production build and all 18 integration checks passed. A Chrome run using an isolated database verified starting from Overview, autosave, a simulated connection failure, draft recovery after reload, submission, a 60% MCQ-only result on the mixed checkpoint, and reopening the receipt from Assessments.
- The running preview passed a separate student-session check. The CSE demo checkpoint was unstarted. Live external code execution and classroom-scale concurrency remain unverified in this increment.

## November 19, 2026 · Fullscreen assessments and Code studio

- Before starting, students acknowledge enabling Do Not Disturb in their device settings and request native fullscreen. The server starts the timer after the browser grants fullscreen. During the attempt, the question workspace fills the viewport and hides portal navigation.
- Losing fullscreen, hiding the tab or moving focus to another window interrupts the attempt. The server allows the initial entry and one re-entry. The second reported exit submits the answers. Retries reuse the same entry, earlier tabs lose write access, and an interrupted exit report retries after a connection loss. If the browser closes before delivery, the entry count persists and the deadline still submits the last synced draft. Browser events enforce the portal policy; the operating system controls app switching and Do Not Disturb.
- Coding questions now show a problem statement, input and output formats, constraints, and explained examples. The assessment editor provides syntax highlighting and line numbers with completion and automatic bracket insertion disabled.
- Coordinators and super admins with assessment access can edit question instructions and supply or clear starter code. Attempts retain the question version they started with. Existing demo assessments receive the expanded problem description without resetting student results.
- Student and trainer Code studio supports Java, Python, JavaScript, and linked HTML/CSS/JS files. Web previews run in a sandboxed browser frame. The other execution modes use the configured Judge0 service. Students and trainers can save, reopen and delete named projects on their own device using IndexedDB.
- Added a local, dismissible notification stack for fullscreen interruptions, configuration saves and local project actions. Used the existing component system with [Arc UI Toast stack](https://uiarc.dev/components/toast-stack) as the interaction reference.
- The production build and all 20 automated integration checks passed. Isolated Chrome checks covered fullscreen denial and retry, DND acknowledgement, offline exit and reload, one re-entry, retained answers, automatic submission on the second exit, voluntary submission with a 20% score, coordinator starter code, disabled test completions, a linked browser preview, and local project persistence. Native fullscreen was exercised in desktop Chrome. Mobile device behavior and live external execution remain unverified.
- The local preview was restarted. Read-only attempt checks confirmed the CSE and IT demo checkpoints were unstarted, and the existing ECE submission was awaiting grading.

## November 19, 2026 · Editor completions, DND prompt, and scheduled tests

- Code Studio uses the editor syntax tree to suggest members for common Java and Python types. Desktop Chrome verified Java string methods, System.out printing methods, and separate suggestions for Python dictionaries, lists, and strings. Parser checks also covered Python input(), annotated return values, collection elements and Java final declarations. Completion runs locally with a standard-library catalog. Arbitrary third-party libraries require additional type information. Tests continue to disable editor assistance.
- The assessment preflight now opens the official [Arc UI Toast stack](https://uiarc.dev/components/toast-stack) with a Do Not Disturb reminder and an acknowledgement action. The student enables the operating-system setting. The same assessment stack displays fullscreen notifications.
- Coordinators can schedule an existing paper with a title, date window, and attempt duration. They can target everyone in one or several authorized classes, select all classes, or search and select individual students. Each class receives a separately manageable sitting. Changes and cancellations are available until its first attempt starts. The server checks eligibility on listing and direct access, and repeated publication requests reuse the same sitting.
- Production builds and all 21 integration checks passed. Two Chrome runs using temporary data passed, covering scheduling, student visibility, the DND action, editor completions, assessment assistance restrictions, offline re-entry, voluntary submission and second-exit submission. The running preview passed its homepage, API health and protected scheduling route checks. Live Judge0 execution was outside this verification.

## November 19, 2026 · Live local runner and Practice progression

- Installed Colima and the Docker CLI on the demo Mac, started the dedicated genc profile with two CPUs, 2 GiB of RAM and no shared host folders, built the runner image, and enabled it in the local API configuration. Each Java, Python or JavaScript program runs in a fresh container with standard input, separate output and error streams, disabled networking, a read-only root filesystem and bounded memory, time and output.
- Code Studio, timed coding assessments and Practice use the same execution service. The existing hosted Judge0 adapter remains available for deployment. Temporary grading-service failures requeue the job with a delay.
- Students can run a Practice solution against custom input, submit it against private cases, receive the pass count, and unlock the next challenge on full credit. Completion and score updates are atomic. Repeating a challenge keeps the earned points intact.
- The production build, type checks and all 22 integration checks passed. A Chrome session backed by temporary student records ran real Java, Python and JavaScript programs with stdin. Incorrect and correct Practice submissions, unlocking, a coding-only assessment score of 40%, Java compiler errors, a program timeout and the output cap were verified against the local image.
- The regular preview returned 42 from an authenticated Python execution and its previously waiting ECE checkpoint reached graded status. The demo API admits two simultaneous local runs. Classroom-load testing and hosted runner provisioning are pending.

## November 19, 2026 · Run assessment code before submission

- An active fullscreen coding question opens with sample input. Students can change the input, run their current code, inspect output and diagnostics, and edit before final submission. The run endpoint checks the assignment, active entry, deadline and question language. Submission grades the saved solution against private cases.
- In Chrome, a student ran a solution with input `10 15`, saw `25` in the output panel, then submitted and received the expected coding score. The production build and all 22 integration checks passed. The regular API was restarted. Local execution capacity remains two concurrent runs.

## November 19, 2026 · Trainer attendance

- Trainers can choose an assigned class, date and daily or numbered session register, mark the whole roster present, record exceptions, and save or correct the register. A class date uses either daily or session marks to avoid double counting. Unsaved edits are cached per staff member and register in the browser tab. Saving requires connectivity.
- Authorized coordinators and super admins can delete a saved register after confirmation. The API validates class scope, roster membership, completion and revision. Retrying the same marks is idempotent, and stale edits cannot overwrite newer marks.
- Student Overview now shows the five most recent personal marks alongside the existing attendance percentage. Present and late both count as attended.
- The production build and all 23 integration checks passed. Chrome verified bulk marking, a late exception, restoring unsaved marks after navigating away, saving, and seeing the mark after student login. Testing used temporary records. The regular local API was restarted for review.

## Coordinator onboarding and student activation

- Added college and batch setup, course and trainer assignment, and scoped roster management under Onboarding. New Java, Python and MERN batches receive the existing foundations question pack. Student profiles display their actual college and branch.
- Manual entry and CSV upload share an import preview. It flags invalid rows and case-insensitive duplicate emails or roll numbers both within the import and against existing accounts. Import rechecks the full batch and creates the accounts and queued invitations in one transaction.
- Invitations use single-use password setup links valid for 24 hours. The coordinator sees pending and activated accounts and can reissue pending invitations. The local demo provides an activation preview. Configured senders process pending invitation mail within their limits.
- Production builds and all 24 integration checks passed. Chrome tested creating a college and batch, rejecting duplicate rows, importing two CSV records plus one manual record, verifying three students on the trainer attendance roster, activating one student and signing in to see the assigned course and college. The checks used a temporary database. Gmail delivery was not exercised.

## November 19, 2026 · Batch syllabus and assessment authoring

- Classes now shows each batch’s ordered syllabus. It starts with the assigned course topics. Staff with assessment-management permissions can edit the batch copy, and students can read it in Practice.
- The coordinator paper library supports MCQs with answer keys and marks, and Java, Python or JavaScript problems with optional starter code, public examples and private grading cases. Scheduling copies the saved paper into a sitting for the selected audience. Later library edits apply to future copies. The API checks staff permissions, batch scope and edit revisions.
- Both production builds and all 26 reported tests passed. Integration checks covered course defaults, unauthorized access, stale edits, validation, answer-key privacy and grading a scheduled copy after a library change. Desktop Chrome verified creating and editing a mixed paper, scheduling it, and reading the syllabus and assessment as the assigned student. Tests used temporary records. This increment did not benchmark classroom concurrency.
- The regular local API was restarted and its health endpoint and frontend homepage responded successfully.

## November 20, 2026 · Trainer assignments and announcements

- Trainers can publish multiple-choice and coding assignments to an assigned batch, test them, and see completion counts. Students open these assignments in Practice and earn points once per completed assignment. Trainer previews do not award points or count toward class completion.
- Trainers can post batch announcements with one optional PDF or plain-text attachment up to 5 MB. Downloads require class access. Announcements and downloads expire at the end of training, and the cleanup worker removes expired records and stored files.
- Both production builds and all 28 reported automated tests passed. Coverage includes class boundaries, answer and test-case privacy, retry-safe scoring and publishing, authorized downloads, and expiry cleanup. Desktop Chrome verified trainer publishing and preview, a student answering an MCQ, running Python against custom input and submitting against a hidden case, downloading the original handout bytes, and the trainer seeing the updated completion count. Browser tests used temporary records and local file storage.
- The built frontend and updated API are running for local review. The health endpoint responded through the frontend at port 3000. Hosted file storage and classroom concurrency were not tested in this increment.

## November 20, 2026 · Completion certificates

- Coordinators and super admins can select active students by batch, attendance and assessment score, adjust recipients manually, and issue a certificate once per student per batch. Each issue saves the recipient and course details and queues its email notice in one transaction. PDFs are rendered on download.
- Students see an Overview notice and download their own certificate from Profile while profile access is available. The demo uses a landscape GenC template with college, batch, roll number, issue date and certificate ID.
- Both production builds and all 29 automated tests passed. Chrome verified threshold selection, clearing the selection, manual issuance, the student notice and the personalized PDF with temporary records. The PDF was rendered and visually inspected. Integration tests checked cross-student denial, invalid rosters and concurrent retries. Email queue creation was verified. Live Gmail delivery was not exercised.

## November 20, 2026 · Placement readiness

- Added an on-demand Readiness report for trainers, coordinators and super admins, scoped to their accessible batches. The report shows active learners, attendance with the marked-session denominator, graded assessment average and count, completed practice challenges, and completed trainer assignments.
- Learners with graded attempts are ordered by average score and then completed practice challenges. Missing assessment results and missing attendance have explicit labels. The report uses actual graded attempts and has no hiring threshold or composite readiness score.
- Both production builds and all 30 reported automated tests passed. The new integration check verified totals, visibility and missing grades. Local Chrome verified coordinator batch switching, search and refresh, the trainer’s assigned class and the student navigation against the running demo.

## Readiness report sorting and download

- Staff can sort by assessment average, attendance percentage, overall practice points, completed practice challenges, completed trainer assignments or graded assessment count, in either direction. Missing attendance and grades sort last. Overall practice points come from the batch progress record.
- Download CSV uses the visible rows in their current order and includes separate attendance and grade counts. Filtering and export run in the browser using the authorized report already loaded.
- Both production builds and all 30 automated tests passed. Chrome verified ascending and descending sorting, compared the roll numbers in a downloaded CSV against the filtered table in order, and checked that an empty search result disables download.

## November 20, 2026 · Batch training calendar

- Added a monthly agenda showing classroom sessions and assessment windows in India Standard Time. Students see their own batch and assigned assessments. Trainers can browse their assigned batches. Assessment windows come from the existing assessment scheduler.
- Authorized coordinators and super admins can create, edit or cancel individual classroom sessions, including their room and notes. The API checks batch scope, training dates, time order and edit revisions. Retrying an identical creation request reuses the session.
- Both production builds and all 31 automated tests passed. Local Chrome verified scheduling, changing the room, student visibility, assessment navigation and cancellation using temporary records. The regular API was restarted and its health check passed through the frontend.

## Assessment corrections and reassessment

- Authorized coordinators can open Questions and corrections on a scheduled paper, correct an MCQ answer or existing coding cases, select graded submissions, and preview old and revised marks before confirmation. Confirmation updates those attempt snapshots and the student's assessment average atomically. Readiness queries the revised results.
- Correction history records old and new marks. Repeated confirmation is idempotent. A changed result or active grading job blocks a stale preview. Future papers remain editable in the paper library, and fresh retests use the existing scheduler with class or individual recipients.
- Both production builds and all 32 automated tests passed. Chrome verified selection, preview, confirmation and history against temporary graded attempts. This browser check exercised MCQs. Coding corrections use the existing execution service, and need the configured runner to evaluate submitted programs.
- Coordinator Settings and permissions are the following increment and remain pending.

## November 20, 2026 · Coordinator Settings

- Replaced the Settings placeholder with trainer account creation and password-setup invitations, editable trainer assignments for authorized batches, and primary/secondary email controls. The sender panel shows OAuth connection state, rolling 24-hour usage, enable switches, daily caps and recent queue status. Sender credentials remain server configuration.
- Super admins can grant coordinator module permissions and choose all batches or an explicit set of batches. API permission checks read the current user record on every request. Scope and role checks prevent coordinators from editing coordinator permissions.
- Batch assignments, sender settings and permission edits reject stale revisions. Trainer creation and invitation queuing occur in one transaction.
- Both production builds and all 33 automated tests passed. Chrome verified trainer creation, local activation, assigned attendance access and sender controls using temporary records. Integration tests verified permission revocation and stale edits. Live Gmail delivery was not exercised.

## November 20, 2026 · Training completion and retained access

- Settings now provides per-batch post-training policies to inherit the college policy, retain learning access, select specific sections, or revoke portal access. Completing a batch now requires a review and confirmation and checks for active assessment attempts.
- Selected access works independently for practice, assessments, code studio, profile/certificates, calendar and leaderboard. The student bootstrap filters restricted content, direct endpoints enforce module access, and the navigation opens a retained section after login.
- Completion expires announcement and attachment records immediately. The existing cleanup worker permanently removes expired data and stored files. Changing retained access later does not restore removed announcements.
- Both production builds and all 34 automated tests passed. Tests covered module-specific denial, retained certificate downloads, revocation, stale settings and announcement cleanup with temporary data. Chrome verified the confirmation flow and Practice-only student navigation.

## November 20, 2026 · Assessment reliability and local load measurement

- Added a repeatable 120-student load script using separate authenticated sessions, concurrent HTTP phases and a temporary persistent database. It checks starts, three save rounds, retries, delayed leave requests, API restart, re-entry, submission and final grades.
- Fixed a delayed leave request overwriting a newer saved answer. A stale leave now closes the entry while preserving the latest server draft. A regression test verifies the draft after re-entry.
- Both production builds and all 35 automated tests passed. The final local load run had no failed assertions, preserved 120 answer sets and deadlines through restart, and produced exactly 120 correct graded attempts. Normal grading took 49.7 seconds. Start and submit p95 latency were 217 ms and 124 ms respectively.
- A separate 120-request burst against the execution service ran two real Python programs and returned busy responses for 118 requests. A later retry succeeded. Hosted deployment, full lab sign-in and larger classroom capacity remain unverified. Full measurements and reproduction commands are in LOAD_TEST_RESULTS.md.

## November 20, 2026 · Hosted deployment preparation

- Added separate frontend/backend Dockerfiles with non-root runtime users, workspace lockfile installs and an environment/data exclusion file. The frontend image packages Next standalone output and proxies `/api` to the separately hosted backend. Static export now fails explicitly because no static-host authentication proxy is configured.
- The API binds to the host interface in production, requires exact HTTPS frontend origins, seeds fictional records only when explicitly enabled, and exposes database readiness separately from process health. Hosted PostgreSQL connections and queries have finite timeouts.
- Fixed automatic email processing omitting password resets. Current reset messages are included; expired reset and activation messages are skipped. Regression checks mock Gmail and send no real email.
- All 40 reported automated tests passed. The standalone frontend build and both Linux Docker images built successfully. A disposable three-container check used real PostgreSQL and verified frontend assets, the API proxy, production cookie flags, origin/CSRF rejection, session persistence after API restart, class scope and logout. Temporary containers, their database volume and test network were removed.
- Added docs/DEPLOYMENT.md with build commands, environment requirements, external-service setup and a reproducible deployment smoke check. The regular local API was restarted for review. No provider account, repository or public deployment was created or changed; the user selected free demo hosting using existing Render/Supabase accounts, with Hostinger/AWS and a GoDaddy domain possible later. Added render.yaml with separate free services; repository connection and project configuration remain pending. Hosted HTTPS/browser cookies, managed database TLS, live Gmail/storage/Judge0 and hosted capacity remain unverified. The existing shared-IP login throttle and single-instance worker limitations are documented before classroom hosting.

- Supabase follow-up: enabled row-level security on all application tables with no browser policies so public database API roles cannot bypass NestJS authorization. The backend must use the owning database role or a trusted BYPASSRLS role. Added a real PostgreSQL browser-role isolation check to the deployment smoke script.
- After the Supabase protection change, all 40 tests passed again and the rebuilt API passed the PostgreSQL/container smoke check, including browser-role isolation. Render YAML parsed successfully with two free services; provider-side Blueprint validation has not been run. The local frontend and proxied API readiness returned HTTP 200 during review setup.

## November 20, 2026 · Topic practice and reusable question pool

- Added 200 original GenC pool questions covering all eight catalogue courses. Java/DSA, Python/DSA, MERN, Java full stack and Python full stack each receive 44 questions (20 MCQs and 24 coding problems). Generative AI, agentic AI and system design each receive 20 MCQs. Coding problems include public examples and hidden grading cases; AI/system-design practice does not require an AI API.
- Each concept group has two predefined variants. “Try a similar question” cycles within that group, including repeats for revision. “Next question” advances immediately without requiring a correct answer, and becomes “Next topic” at a topic boundary. Finishing the path never marks skipped work as solved. Previously opened questions remain available for review. The path is saved in PostgreSQL and stale concurrent moves are rejected.
- Existing completed questions and practice scores are preserved. A correct unique coding problem earns Easy/Medium/Hard points of 50/75/100; MCQs earn 10/15/20. Wrong answers, skipping and repeated submissions earn zero extra points. Concurrent correct retries receive credit once. Time spent is not used to award points, so leaving a tab open cannot inflate the score. Trainer-assignment and assessment marks remain coordinator-configurable.
- Added green Easy, amber Medium and red Hard badges with dark-mode colors. Company attribution is optional and requires a name plus an HTTPS source URL in authoring. The initial pool has no claimed company questions. Source links are not clickable inside strict assessment attempts.
- Coordinators can filter the pool by domain, topic, difficulty and title/company text while creating a paper, then import an editable copy with hidden cases intact. Existing batch papers and trainer assignments are also available in that batch’s pool; staff permissions and batch isolation are enforced. Student APIs omit MCQ keys and hidden tests. Reusing a practice question in a paper is explicitly identified in the editor because learners may already have seen it.
- Both builds and all 49 automated tests passed. Coverage includes all course inventories, variant cycling, immediate skipping, topic/end transitions, stale requests, retry-safe points, private grading data, authoring metadata validation and scoped pool reuse. Independent Python reference calculations verified every coding sample and hidden case for all 24 problem definitions (shared across Java/Python/JavaScript); this does not benchmark runner concurrency or enforce algorithmic complexity.
- Chrome verified student variant/next/topic navigation, correct and repeated MCQ submissions, mobile overflow, coordinator domain search and pool import/save/reopen, with no browser errors. Desktop and 390px screenshots were inspected. Hosted deployment remains on hold for this content increment.
- Final browser review also checked dark-mode readability and the Java editor. Fixed the practice dialog’s containment by rendering it at the document body; Chrome asserts that its overlay spans the viewport. The final frontend build and browser regression passed. Restarted the regular local frontend/API at ports 3000/4000 with the expanded pool for user acceptance testing; no hosting changes were made.

## November 21, 2026 · Coding-first practice library

- Rebuilt Student Practice around selectable topic cards with difficulty, points and progress for each challenge. The coding workspace pairs the statement and examples with the editor, standard input, output and submission results. Students can open any main challenge, switch versions, or advance to the next challenge or topic. Each version keeps its own draft in the current tab.
- Added eight coding topics with ten main challenges and five similar problems per challenge. The 480 specifications are available in Java, Python and JavaScript. The eight courses use the language assigned to them and each has 20 individual course-specific MCQs in a separate tab. Generative AI, agentic AI and system design currently use Python foundations and applied simulations.
- Added independently saved coding and MCQ positions. Only solved problems count toward completion. Previously earned points are retained. Coordinators can search the shared pool and import problems with their grading cases into assessments. The picker paginates results and the backend seeds shared questions in one bulk insert.
- Both production builds and all 52 automated tests passed. Independent reference calculations checked 3,240 example and hidden-case results. Chrome verified a Java run and seven-case submission, per-version draft restoration, next challenge/topic, separate MCQs and cursors, dark mode, widths from 320 to 1,440 pixels, and a coordinator pool import. The regular frontend returned HTTP 200 and its API health check passed. The app is available locally for acceptance testing.
- Adjusted difficulty by exercise family, improved keyboard focus and refined the mobile controls. The visual checker finished its third review with 27 open findings, including page composition, navigation and component styling. The responsive browser checks passed; final visual acceptance is pending user review.

## November 24, 2026 · Light-mode liquid glass

- Applied a shared translucent material with directional highlights and shadows to public navigation, program and campus cards, dashboard panels, metrics, practice cards, role sidebars and dialogs. Tinted status and learning containers use the shared rim. Overlapping navigation and dialogs blur the background. Long card lists share a painted backdrop to limit rendering cost. Existing Velocity Tabs, lens interaction, and screen transitions remain in use.
- Both builds and all 52 tests passed. Chrome verified light surfaces, horizontal fit and practice dialogs at 390 and 1440 pixels. Theme toggles, spring navigation, keyboard selection, sign-in and sign-out passed with standard and reduced motion.
- Taste-skill homepage review: GATE: FAIL 70 (round 1 of 3). No waivers. The broader homepage audit remains open. Grouped findings: hero-fill (1), nav (5), spill (7), overlap-text (1), scroll-reveal (8), no-visual (3), text-only (2), copy-headline (1), copy-fact (1), copy-headings (1), tilt (1), text-contrast (1), section-tile (1), field-label (1), focus-visible (4), hero-enter (1), moment-none (1), hero-screen (2), section-height (5), section-air (1), one-section (4), one-heading (1), container-edges (7), row-lines (1), split-pair (2), collide (3), heading-scale (1), menu-toggle (1), container (1), copy-two-fragment (1).

## November 25, 2026 · Assessment design proposal

- Added a standalone student assessment preview and desktop image under docs/design for approval. It uses fictional data, local interactions, the GenC palette, and the taste skill’s motion and spacing guidance. Production screens and APIs await design approval.
- Reviewed HackerRank’s candidate onboarding guidance and Canvas quiz settings. The proposed page separates availability from attempt duration and keeps results separate from answer disclosure.
- Chrome verified the instructions dialog, Escape dismissal, filtered rows, empty/loading/error/offline previews, simulated retry, theme toggle, and horizontal fit at 320, 390 and 1440 px. The prototype simulates recovery and does not create assessment attempts.

## November 25, 2026 · Assessment redesign implementation

- Implemented the approved assessment layout in the portal. Students see an in-progress attempt first, or the open test that closes soonest. The featured card shows the test duration, question mix, and deadline. The schedule offers upcoming and submitted filters and displays scores after grading.
- Coordinators can filter by batch and status, see distinct student submission counts, manage schedules, and open the existing paper library and correction tools. Staff counts are restricted to their assigned classes. Student payloads expose only question IDs and aggregate question counts before entry.
- Added empty, offline, refresh, and retry states. A failed refresh retains the previous schedule. Kept the GenC indigo, navy, and pale green and the existing light-mode glass panels. The featured card animates on entry and respects reduced motion.
- Both production builds and all 52 automated tests passed. Chrome verified fullscreen entry, draft autosave, re-entry, second-exit submission, results, refresh failure and retry, empty and offline states, mobile fit, staff submission counts, scheduling, and corrections. The local frontend and API readiness check passed.
- GATE: OPEN 28 after three taste-skill rounds. No waivers. Improved selected filter contrast and adjusted the card artwork. Open findings by category follow. spill (7), copy-actions (1), heading-scale (1), moment-none (1), hero-screen (2), section-height (2), one-section (4), one-heading (1), container-edges (6), row-lines (1), menu-toggle (1), container (1). Chrome also verified dark mode at 320 px.

## November 25, 2026 · Calendar and shared glass switches

- Rebuilt Calendar with a month grid, date selection, a full-month agenda, batch and month controls, and an India Standard Time display. Classroom sessions and assessment windows have distinct date markers. The agenda handles multi-day availability windows, cancelled sessions, empty dates, no assigned batch, offline use, and failed refreshes that preserve the loaded schedule.
- Kept coordinator creation, editing, and cancellation in the existing form. A selected calendar date pre-fills a new session within the batch's allowed dates. Added arrow-key movement within the month grid and a Today shortcut.
- Reused the navbar's Velocity Tabs for Calendar views, Assessment filters, Practice modes, and Code Studio files. Each lens inherits the rail's tint, refracts with blur and saturation, and stretches toward the pointer while the selection stays anchored. Clicking moves it with a spring. Reduced-motion and reduced-transparency preferences are respected.
- Both builds and all 52 tests passed. Chrome verified coordinator session creation, editing, and cancellation, student schedule access, keyboard date navigation, month changes, refresh failure and retry, spring stretch and movement, and distinct rail colors. The Calendar, Practice, and Code Studio switches were checked at 320 px in both themes with reduced motion.
- Taste-skill Calendar review returned GATE: FAIL 19. No waivers. The open findings concern the shared portal shell, full-screen landing-page composition rules, action count, and calendar grid alignment. The authenticated workspace retains its sidebar and month/agenda layout. Finding counts by category are copy-actions (1), moment-none (1), hero-screen (1), section-height (2), one-section (2), one-heading (1), container-edges (7), row-lines (2), menu-toggle (1), container (1).

## November 25, 2026 · Calendar event density

- Matched the desktop event pane to the height of the month grid. Its event list scrolls independently and keeps the heading and date controls in view. Selecting another date, month, batch, or view resets list scroll. At narrower widths events use the page scroll.
- Reworked Agenda into a responsive grid of glass cards with separate session and assessment accents. Each card keeps event details and the existing actions together.
- The frontend production build passed. Chrome verified 14-event overflow and keyboard scrolling, aligned panels, scroll reset after date selection, multi-column Agenda, phone stacking, dark mode, and an empty Agenda. The existing Calendar browser regression also passed for session creation, editing, cancellation, and assessment navigation.
- The taste-skill audit of the updated Agenda snapshot reported 17 open findings, including alignment, layout, and shared navigation. Finding counts by category are row-gap (1), moment-none (1), hero-screen (1), section-height (2), one-section (2), one-heading (1), container-edges (5), row-lines (1), contrast (1), menu-toggle (1), container (1).

## November 25, 2026 · Calendar reference styling

- Matched the screenshot composition with two-column Agenda cards, event type and status pills, inset date and room or duration details, and a selected-date summary on the month grid. Month view now uses the same cards inside its aligned scroll pane.
- Added translucent blur at the scrollable edges only when more cards are available. Keyboard focus clears the edge treatment. Month and Agenda use a short directional transition with reduced-motion support and retain the same glass switch.
- Classroom cards show the time, room, and schedule status using existing calendar data. Joining and attendance remain separate from the calendar. Switching views and event filters makes no additional API requests.
- The frontend production build passed. Chrome verified a 14-event agenda, edge visibility, scroll reset, filtering with no new requests, responsive card columns, dark mode, empty state, and scheduling and cancellation with standard motion.

## November 25, 2026 · Calendar card and navigation polish

- Removed the outer event panel in Month view while keeping individual glass cards, aligned scrolling, and the blur at overflowing edges. Reduced the All, Assessments, and Sessions filter height and retained the Month / Agenda switch styling.
- Shortened date ranges in both views. Same-day events share one date and adjacent endpoints use compact times. Cross-year ranges retain the years.
- Previous and Next animate the calendar grid from opposite sides while leaving focus on the activated arrow. The transition is disabled with reduced motion.
- The frontend production build passed. Chrome verified the transparent list background, compact filter height, exact date formatting in both views, overflow and fades, mobile stacking, and directional navigation with and without reduced motion.

## November 25, 2026 · Announcement feed and code walkthroughs

- Rebuilt Announcements with liquid-glass cards, author and batch details, search, role and material filters, private attachment downloads, and empty and refresh-error states.
- Trainers and authorized staff can publish ordered walkthroughs with text and code blocks. Authors can choose a language, reorder or remove steps, and retain the existing optional attachment. Readers can copy each snippet with whitespace intact.
- Stored and validated walkthroughs on the existing batch-scoped announcement endpoint. Posts retain their original expiry and retry rules. Formatting treats snippets as text. Added a sample walkthrough to fresh demo data.
- Both builds and all 52 automated tests passed. Backend checks verified block order, whitespace, invalid block rejection, conflicting retries, scope, and expiry. Chrome verified trainer publishing, step reordering, student copying, attachment downloads, search and filters, and dark mode at 320 px.

## November 25, 2026 · Shared pill and assessment card polish

- Standardized shared glass selectors on Calendar's rail and lens proportions, with fully rounded shapes, contextual tint, and the existing spring and directional hover. Applied the rounded treatment to the login branch selector and workspace navigation.
- Matched the assessment schedule reference with separate glass cards, a visible filtered count, date tiles, status icons, and compact metadata. Available and in-progress assessments retain their featured action. No reference-only identifiers were added.
- Tightened announcement titles and author spacing and refined the code language label.
- The frontend production build passed. Chrome verified the login lens and hover, motion preferences, sign-in and sign-out, three schedule cards including 0% results, mobile and dark layouts, assessment entry through submission, and announcement publishing and copying.

## November 25, 2026 · Search focus and refresh feedback

- Announcements now highlights the entire search field on focus with a subtle outline and keeps the field aligned with Refresh. High-contrast mode retains a visible focus outline.
- Announcements, Calendar, and Assessments share a refresh icon that rotates while loading and completes its current turn after the request. Reduced-motion mode keeps loading feedback without rotation.
- The frontend production build passed. Chrome verified the 390 px search layout, fast and delayed refreshes, and reduced-motion loading feedback.

## November 25, 2026 · Detachable glass accordion

- Adapted the MIT-licensed Space UI Detachable Accordion to GenC's glass surfaces using the existing Motion and Lucide dependencies. The selected row springs away from the stack and collapsed panels are inert. Included the upstream license notice.
- Applied it to the public FAQ, the Practice classroom disclosure, and the coordinator question pool. The question pool still loads on opening.
- The frontend production build passed. Chrome verified spring spacing, keyboard toggling, reduced motion, the 320 px layout, the Practice disclosure, and lazy question pool search and import.

## November 25, 2026 · Button-origin glass ripple

- Theme changes, successful sign-in and logout reveal the destination through a circular wave from the pressed point. Keyboard activation uses the button center. Authentication preserves the origin while the request finishes.
- The frontend production build passed. Chrome verified off-center origins in both theme directions, demo sign-in and logout, the mobile fallback, and immediate transitions under reduced motion.

## November 25, 2026 · Code Studio and browser execution

- Redesigned the shared student and trainer studio with language pills, cursor-following eyes, file controls, standard input, a console and collapsible local projects. Studio and Practice share a per-user autocomplete preference on this device. Assessments keep assistance disabled.
- Added sandboxed, time-limited browser workers for JavaScript and Python. Python loads the pinned Pyodide runtime on demand. Server execution remains selectable for Node.js and native Python dependencies. Java uses the existing runner. Web projects retain their linked-file preview.
- Production build passed. Chrome verified Python and JavaScript stdin/output with zero execution API calls, a JavaScript error, persistent autocomplete, Web preview, Java routing, cursor tracking and the 390 px layout. Viewed the desktop capture. Simultaneous load at 1,000 students was not measured.

## November 26, 2026 · On-device Code Studio and Web preview

- Replaced the Web file pills with underlined filenames. Manual preview is the default. Auto-refresh applies edits after a short pause, and Full window expands the same sandboxed preview without restarting the page.
- Removed runtime selection and the studio execution API call. Java now compiles in a browser worker using the pinned LiveCodes Java WebAssembly package. Its runtime implements the TeaVM class-library subset. Python and JavaScript retain their device workers.
- The production build passed. Chrome ran Java, JavaScript and Python programs with stdin and confirmed zero studio execution API calls. Checked manual preview, live editing, full-window sizing and exit, file navigation and phone-width layout.

## November 26, 2026 · Studio controls and starter files

- Gave autocomplete a visible track, sliding thumb and keyboard focus ring in both themes.
- New Web projects and HTML file resets use a complete document linked to styles.css and script.js. Saved projects retain their source.
- File selection now slides and stretches a single underline with the shared velocity spring. The eyes blink every 5.3 seconds while tracking the pointer. Reduced motion keeps the eyes still and switches the underline immediately.
- Production build passed. Chrome verified the keyboard switch in both themes, the starter document and linked script, eye tracking and blink styling, reduced motion, and the underline’s movement and stretch.

## November 26, 2026 · Code Studio line debugger

- Added on-device, user-controlled stepping for Python (Skulpt 1.2.0) and JavaScript (vDebugger 0.1.19). The inspector shows the next source line, scoped variables, grouped collection entries, changed values and output. Debug libraries load only when a session starts. Closing the inspector releases its sandbox.
- Java and Web retain their existing Run and Preview workflows. Python debugging uses Skulpt's supported libraries, while ordinary runs use Pyodide.
- Web preview reserves space for the entire Auto-refresh label. Production build passed. Chrome verified the first three executable lines of Python and JavaScript examples, list and array growth, final output, closing sessions and the single-line label at 320 px.

## November 26, 2026 · Student profile

- Redesigned the student profile using GenC glass surfaces, academic identity, practice metrics, batch rank, curriculum, topic completion and issued certificate downloads. GitHub-style day cells support keyboard navigation and 12- or 26-week ranges.
- Added an authenticated, class-access-checked profile form with a required display name and optional graduation year, GitHub username, LinkedIn slug and learning focus. The API validates and stores only the signed-in student's editable fields. College-managed records remain separate.
- Both production builds passed and all 52 backend tests passed. Chrome verified saved edits after reload, validation, keyboard date inspection, range changes and dark mobile layout with a disposable database. Reviewed the final desktop capture.

## November 26, 2026 · Issued certificates, initial passwords and recovery mail

- Applied the approved sample design to the authenticated issued-certificate PDF and moved the reference outside the public download directory. Rendered and visually checked the one-page output.
- Coordinators can assign initial passwords to pending students and new trainers. First login requires a personal password before a session is issued. Students can request a password change from Profile or use an eight-digit email code or single-use link from Login.
- Initialized both sender records independently of demo seeding and added a Gmail OAuth connection helper and deployment instructions. The live mailbox credentials are absent and both owners still need to authorize Google. Provider tests used simulated delivery.
- Both builds succeeded and all 53 backend tests passed. Chrome verified profile recovery, OTP entry, password replacement and subsequent login using disposable data.


## November 27, 2026 · Assessment and practice capacity testing

- Extended the disposable local load runner with configurable 1–1000 students, coding-library reads, explicit shared-IP practice throttling results, HTTP timeouts and batch-aware grading waits. No production behavior changed.
- Added a dependency-free, bounded hosted demo test with automatic error/latency stop thresholds and optional one-student assessment smoke test. Added CAPACITY_TESTING.md, updated LOAD_TEST_RESULTS.md and saved raw outputs under docs/test-results.
- All 53 functional tests passed after granting local HTTP server access. Local 120- and 600-user assessment workloads passed, including restart recovery, idempotency and correct grades. The 600-user practice-open burst returned 60 successes and 540 rate-limit responses. Grading 600 MCQ submissions drained in about 248 seconds.
- User authorized tests against the Vercel/Render demo. All 333 staged authenticated read requests returned HTTP 200. p95 exceeded the five-second threshold at 60 concurrent requests (5.662 seconds), so no higher hosted stage ran. Three demo identities were reused; these are not independent-student capacity figures.
- A separately labeled hosted CSE MCQ assessment passed save/submit retries and real background grading. Its paper and attempt remain for inspection and may affect the demo student's assessment average. Hosted execution is unconfigured, so real coding-run/grading capacity remains unmeasured. Browser/device execution and sustained 120/1000-student hosted capacity are also unverified.

## November 28, 2026 · Browser practice and assessment execution

- Practice and assessment Run controls now use the shared sandboxed Python/Java/JavaScript browser runtimes. Submission fetches short-lived input-only test tickets; expected outputs stay on the server. The backend compares returned output, calculates scores and records browser verification. Browser results remain client-reported and are not equivalent to trusted server execution.
- Practice tickets are bound to the user, question, source and current test cases. Assessment testing starts only after submission, uses the frozen saved code, and can resume after reopening. Browser-result jobs are individually retry-safe; stored results survive the original grading job. Coding assessments wait for browser verification instead of executing submitted code on the server. MCQs retain server grading.
- Inputs are held only in memory and cleared after checks; workers/frames are disposed after each run. No test cases or expected outputs are cached in local/session storage. Runtime failures show student-facing Python trace frames; time-limit failures count as unsuccessful cases. Backend tickets expire after 15 minutes and are cleaned by the worker.
- Added a two-minute account-scoped memory cache for practice lists/opened questions and a one-minute syllabus cache, with in-flight GET deduplication and auth/mutation invalidation. Solved question state updates locally; a small progress request updates the dashboard instead of reloading bootstrap. Assessment data and test tickets are never cached by this layer.
- Light-mode staff sidebars now use the same glass/theme tokens as the page. Removed root snapshot scaling and geometry animation from theme/login/logout transitions; increased mobile form text to avoid browser input-focus zoom.
- Backend regression suite passed 54 tests, including cross-user/code/scope/test-version/expiry checks, practice retry scoring and assessment browser grading. Frontend production build passed. Live browser visual/runtime verification remains pending: the Chrome CUA connection failed with an expired continuation after timing out. No deployment was performed.

- Two focused client tests also passed for cache deduplication/TTL/account invalidation and Python diagnostic filtering. Run them with `pnpm test:client`.

## November 29, 2026 · Practice content audit and mobile navigation

- Corrected the built-in coding pool's shared irrelevant inputs, added precise formats/constraints and two explained examples per coding question, and supplied meaningful family-specific fixtures. Clarified ambiguous foundation tasks and an encapsulation MCQ. Existing built-in question copies update by version while retaining IDs/progress; published assessment snapshots stay unchanged.
- Replaced the mobile sidebar with a bottom-right glass Menu button. It expands upward with a spring, shows complete section names and the active selection, and supports scrollable role menus, Escape/outside dismissal, focus restoration, safe-area spacing and reduced motion.
- All 56 backend tests and the frontend production build passed. An independent Python reference checked all 15,774 fixtures across the 1,440 expanded questions. Browser verification confirmed revised practice examples and mobile navigation at 390×844 and 320×640, including selection and Escape dismissal.
- Local app remains available on port 3000 with backend on port 4000. No hosted deployment performed. Scope, limitations and rollout notes are recorded in QUESTION_AUDIT.md.

## November 29, 2026 · Attendance register redesign

- Rebuilt the staff attendance page around the supplied register reference while retaining GenC glass surfaces and theme tokens. Added live enrolled/present/late/absent/rate cards, compact spring filters, student search, initials, and color-coded marking controls. Late counts as attended; unmarked students stay separate from absent students.
- Added reset to saved marks, refresh with an unsaved-change confirmation, and client-generated CSV export with draft/saved labeling and spreadsheet formula escaping. Summary, search, filters and export use the loaded roster without extra API calls. Existing permissions, session drafts, full-roster saving and revision conflicts remain in place.
- Added loading, empty roster, no-search-results and error states; mobile controls stack, filters scroll within their card, and reduced motion is respected. No attendance streaks, grace-window values or historical percentages were invented.
- Frontend production build passed. All 56 backend regression tests passed after allowing their disposable localhost servers. Browser verified bulk marking, individual late marking, counts/rate, filtering, empty search, reset and disabled incomplete save. Desktop and 390px light / 320px dark layouts were inspected; fixed mobile grid overflow and stacked date/session fields below 380px. No real attendance marks were saved during visual checks.
- Taste skill guided consistency, control hierarchy and responsive review; its standalone marketing-page gate was not applied to the authenticated application route. No hosted deployment performed.

## November 30, 2026 · Submission test cap and progress

- Browser submissions for practice and assessments now execute at most the first seven stored hidden cases per coding question. Server comparison and proportional scoring use the identical subset. Full test definitions remain available for later editing; expected outputs remain server-side.
- Added a shared spring-animated progress bar with completed/total counts during execution and verified passed/total counts after the server responds. Final results use green for all passed, amber for partial success, and red for zero passed. Reduced motion switches immediately. Assessment progress aggregates the coding questions in the current verification batch.
- All 57 backend tests passed, including a new 12-case-to-seven-case cap/scoring regression. Frontend production build passed. Browser visual review and real-device latency measurement were not performed in this increment. Runtime cold-start time remains; the cap reduces repeated executions.
- Temporary roll-number/code login and leaderboard changes are deferred per the user's instruction to do test cases and progress first. No deployment performed.

## December 1, 2026 · Event preparation: DND prompt

- Removed the duplicate persistent DND toast from assessment entry. The acknowledgment remains inside the assessment dialog with an aligned, native checkbox and themed explanatory container; fullscreen entry still requires acknowledgment.
- Frontend production build passed. Temporary event authentication, question definitions and event scoring are pending clarification of enrollment rules, access window and ambiguous questions. No deployment performed.

## December 1, 2026 · Narayanamma temporary Java event

- Added code-first temporary login with server-validated QTS162 (override with CAMPUS_EVENT_CODE), then full name and 8–24-character college roll number. Registration is available December 1 IST. Existing regular accounts cannot be opened through this flow. Repeat event logins preserve identity and the original expiry; session checks enforce 12 hours from first enrollment. No password/reset flow is required for these event accounts.
- Added a separate Java class and published 60-minute assessment on first event enrollment, containing the six agreed questions, explicit I/O/constraints, starter Java, two samples and seven cases each. The no-vowels sentinel is NONE; a product with no remaining factors is 1. The exam closes December 2 at noon IST to accommodate the final registrations' 12-hour access.
- Event leaderboard includes event test takers, awards 100 correctness points per question proportionally to passed cases, and adds a correctness-scaled speed bonus of up to 10 per question using server-recorded submission time. Grading delays do not consume that bonus. Opening Leaderboard refreshes results. Pending attempts show zero until graded.
- Coordinators can access the event class and post announcements there. The DND acknowledgment remains inside the exam dialog. Successful submission displays a one-time decorative confetti burst, disabled under reduced motion. This celebrates receipt, not a passing grade.
- All 59 backend tests passed; backend/frontend production builds passed. Browser visual review and an end-to-end six-question Java execution remain pending. No deployment performed. The shared event code is classroom admission, not proof of roll-number ownership; use a supervised roster for identity verification.

## December 1, 2026 · Assessment editor and event sign-in cleanup

- Fixed duplicate sibling React keys on assessment editor/run components. Added Java/Python/JavaScript selection for the campus event, saved language handling, per-language tab drafts, and language-bound grading tickets/results. Both production builds and all 60 backend tests passed. Visual question-switching verification remains pending.
- Hid demo account shortcuts behind a source flag while retaining their implementation. Replaced the block with a themed campus entry, short explanation and full-width pill button. Frontend build passed. Existing normal sign-in remains available.
- Database cleanup is pending the user's identification of local/deployed scope and which test records to remove. No database deletion or hosted deployment performed.

## December 1, 2026 · Old demo cohort cleanup

- Backed up local PGlite to /Users/tharunreddy/Documents/Codex/genc-backups/pre-cleanup-20261201 (restricted filesystem permissions), then transactionally removed 61 student accounts from cse-a, it-a and ece-a, their attempts, grading jobs, sessions, password tokens, queued mail and class/owned documents. Preserved today's event student, all staff, curriculum pool and configuration.
- Added tools/sql/clear-demo-records.sql with the exact scope for hosted cleanup. Deployed Supabase was not modified: no database connection/connector is available in this session. Staff credentials and event records are deliberately outside the cleanup target.

## December 1, 2026 · Old event testers and leaderboard states

- User identified the four visible event participants as old test accounts. Prepared clear-identified-event-testers.sql scoped to those four full roll numbers within the event class; it preserves every other event participant. Hosted deletion has not been executed because the deployed database is not connected.
- Leaderboard now distinguishes in-progress, browser-verification-pending and grading-pending attempts from graded zero scores; only graded attempts receive ranks. Replaced the hard-coded Demo workspace badge for event participants. Production build passed.

## December 1, 2026 · Mobile browser compiler recovery

- Changed browser verification to run all hidden cases in one sandboxed runtime, reporting progress after each case. Java now initializes its compiler once per submission; Python reuses its loaded interpreter. Compilation and execution have explicit deadlines so unsupported devices show an error instead of spinning indefinitely. A normal Run now waits for the final result instead of mistaking a Java progress event for output.
- Bundled the Java WebAssembly compiler on the frontend origin with CORS and immutable cache headers, avoiding a third-party compiler download at run time. Included its Apache license and notices. The Java runtime still executes entirely in the student's browser.
- Updated the existing local trainer account for tharunamireddy07@gmail.com with the requested password and activated it. No hosted account was changed; prepared a restricted, one-time SQL file outside the repository for Supabase.
- Frontend production build and runtime script parsing passed. Browser smoke checks returned `OK` for a normal Java run and both cases of a batch submission, including progress events. Physical mobile Safari/Chrome and hosted deployment remain to be verified.

## December 1, 2026 · Coordinator account role

- Changed the existing local account for tharunamireddy07@gmail.com from trainer to coordinator, keeping its password and activated state. Updated existing local session roles so a refresh reflects the coordinator workspace.
- Revised the restricted Supabase SQL file outside the repository to create or update the hosted account as coordinator and update its existing sessions. The hosted database remains unchanged until the SQL is run there.

## December 4, 2026 · SVCET CodeVita Python onboarding

- Added a repeatable roster/import generator at tools/onboarding/svcet-dec2026.cjs. Installed 14 supplied students and the requested demo locally: CSE 5 including demo, CSM 10. Rolls are uppercase; initial passwords equal the uppercase roll. Missing names use the roll as display name; placeholder .invalid emails are not deliverable.
- Added SVCET, Chittoor batches with Python practice, day-wise syllabus and full learning outcomes from the supplied image. Teaching dates: December 3–5, 7–12 and 14, six hours per day, excluding Sundays. No class clock times or trainer assignments were invented.
- Moved the existing demo student 21671A0504 from the old GNITS event into SVCET CSE and removed the old event-expiry restriction; preserved its historical records. Unrelated college/account collisions abort the whole import.
- Verified the SQL twice in disposable PGlite, all 15 password hashes, demo sign-in through Security.login, and both ten-day syllabus documents. Local setup completed. Hosted setup requires running /private/tmp/genc-svcet-dec2026.sql in Supabase SQL Editor; no hosted database changes were made. The SQL contains password hashes and is deliberately outside Git with restricted permissions.

## December 4, 2026 · Additional SVCET roster and Python walkthrough

- Extracted only the 47 supplied roll numbers, normalized case, and skipped 9 already enrolled rolls. Added 38 local students: combined roster is 53 including the demo (23 CSE, 27 CSM, 3 CS). User confirmed A12 and A32 entries belong to CS. Names and pasted marks were not imported. Existing accounts/passwords are preserved by the additive SQL import.
- Added a SVCET student login popup explaining Code Studio → Python → Run → Practice, a highlighted navigation arrow and Run pointer, and a success prompt opening Practice after Python executes. Mobile compatibility copy recommends a desktop/laptop and notes possible mobile browser issues without incorrectly claiming Android cannot run Python. The guide can be dismissed and respects reduced motion.
- Coding practice Submit is disabled until the current code and input run successfully; edits require another run. MCQ checking is unchanged. This is a client-side workflow aid, not an assessment security control.
- Verified import repeatability in disposable PGlite, local roster installation, frontend build and both existing client tests. Browser verified demo login popup, navigation pointer, Python Run pointer, successful starter execution, Practice navigation, disabled Submit before running, output 7 and enabled Submit after running, and disabled Submit again after editing. No practice submission or marks were created. Physical mobile devices were not tested.
- Updated /private/tmp/genc-svcet-dec2026.sql for the hosted roster. Hosted SQL execution and frontend deployment remain user steps; no live changes were made.

## December 5, 2026 · CodeVita practice bank and verification

- Added 18 distinct CodeVita-inspired families covering the supplied 19 titles (the two Constellation entries share one family), each with a main adaptation and five original similar exercises. Python, Java and JavaScript editions provide 108 exercises per language / 324 pool records across 14 CodeVita topics.
- Added explicit input/output contracts, worked examples, GenC difficulty labels, provenance links and a maximum of seven cases per exercise (two samples plus five grading cases). Corrected misleading source titles: the listed String From Rank task is published as Rice-bag matching, and the listed Sorting Boxes task as Custom alphabet ordering. These are adaptations with explicit reduced practice limits, not a claimed complete official historical archive. Full coverage and contract decisions are in CODEVITA_QUESTION_AUDIT.md.
- Preserved the existing card styling and similar/next workflow. Topics stay contiguous, company/source badges now reach group cards, and CodeVita batches list this collection first while retaining their saved resume cursor. Coordinator question-pool reuse works through the existing startup upsert and authoring routes.
- Validation: all 756 distinct-language sample/grading fixtures match independent Python calculations; cube unfolding has additional symmetry and boundary checks. All 63 backend tests passed, including question-authoring schema validation and role-scoped access. Both client tests and the frontend production build passed. Fixed the largest grid fixture to stay within the existing 4,000-character authored-output limit; did not loosen that validation.
- Browser checked the SVCET demo: CodeVita topics and difficulty/source cards render; opening a main problem and switching to a similar exercise updates the statement, examples and source label. No answer was submitted and no marks were created. Local app started for review. No Git push, hosted deployment or hosted DB changes performed; physical-device runtimes were not retested in this content increment.

## December 5, 2026 · Preserve original practice topic visibility

- Confirmed the CodeVita addition did not remove original questions: every language retains 480 original coding exercises plus 108 CodeVita exercises (588 total).
- Removed the CodeVita-batch-only reordering that pushed original topics below 14 CodeVita topics. Original topics now remain first for all batches; CodeVita topics follow. Saved progress and resume cursors remain unchanged.
- Verified the combined library contents and ordering for Python, Java and JavaScript after rebuilding the backend. No deployment performed.

## December 5, 2026 · Student jobs coming-soon section

- Added Jobs to student desktop and mobile navigation, opening a Job finder & applier placeholder. Staff navigation remains unchanged.
- Added a green-tinted liquid-glass card with a slow one-time entrance, light/dark styling, responsive stacked workflow and reduced-motion support. The card shows Coming soon and the planned three free uses without presenting inactive payment or upload controls.
- Documented future resume matching, ₹10/100 product credits, one credit per company search/application, and the 50-search + 50-application example in STUDENT_JOBS_ROADMAP.md. The free-use unit remains an explicit future decision.
- This increment adds no job API calls, automation, resume storage or billing. Frontend production build validation performed; no deployment or push in this increment.

### Student jobs card copy refinement

- Removed the planned free-use/token top-up footer from the student card. Coming soon messaging remains; future pricing stays in the implementation roadmap.
- Verified the removed text and footer class are absent from the component and stylesheet; diff whitespace check passed.

## December 5, 2026 · SVCET DS student import

- Added approved roll 23781A3218 with explicit DS branch mapping; the existing A32 student remains in CS. DS receives the same Python CodeVita course and December 3–14 syllabus.
- Added an optional --roll= selector to generate a single-student import. Generated /private/tmp/genc-svcet-23781a3218.sql with restricted permissions; initial password is the roll number and existing accounts/passwords are preserved.
- Ran the generated SQL twice in disposable PGlite and verified one student in svcet-ds-codevita-dec2026. Hosted import has not been run. Local persistent DB was not opened because the app is currently running; no concurrent PGlite writer was introduced.

## 2026-12-05 — Compact practice topic navigation
- Bounded the desktop topic list with independent scrolling and a subtle bottom fade, so short CodeVita collections no longer inherit the height of all 22 topics.
- Added a compact mobile topic selector; switching topics clears filters and brings the selected question section into view when needed. Original and CodeVita questions remain available.
- Kept the existing glass cards and reduced-motion support; no API or grading changes.
- Validation: frontend production build and TypeScript passed; git diff whitespace check passed. Browser checked mobile selection of a regular 10-question topic and desktop selection of the single-card Geometry topic with the question visible beside the scrolled topic list.

## 2026-12-07 — Per-question assessment submission and fresh onboarding batches
- Replaced question navigation with Submit & next / Submit & review: save the answer first, check only that question, then advance. MCQs save without launching a compiler. Final assessment submission no longer starts a batch of browser executions.
- Retained the existing per-question spring progress bar and seven-case limit. A 45-second browser checking timeout or execution/report failure leaves the saved code available for staff review and advances. Save/network failures retain the local draft and retry autosave; the UI explicitly distinguishes local storage from server confirmation.
- Browser test/result endpoints support active draft questions with entry/deadline authorization. Draft results do not finalize the assessment or queue grading jobs. Changed code is rejected during result persistence; final grading reuses results matching the saved language/code/tests.
- Onboarding now returns fresh, permission-scoped batches directly, including CodeVita classes, with a Refresh batches control and course names in the selector. No coordinator access was broadened.
- Added tools/reports/assessment-answers.sql for read-only review of saved code/MCQ answers in Supabase.
- Validation: frontend production build/TypeScript and backend build passed. Browser-grading and integration suites: 39 tests passed, including per-question draft grading, saved-code retention after errors, final-result reuse, CodeVita batch visibility and restricted coordinator scope. Initial sandbox run could not bind a local port; reran with local-server permission successfully. No hosted data was changed; not pushed.

## 2026-12-07 — Assessment skip navigation
- Added a separate Next question action for coding and MCQ questions, alongside Previous and Submit & next. On the last question, the skip action opens Review submission.
- Navigation preserves per-question drafts through existing autosave/local caching and does not run tests. Stale test progress is cleared when navigating. Navigation is disabled during saving/checking or after expiry; Previous is disabled on the first question.
- Validation: frontend production build and TypeScript passed; git diff whitespace check passed. No backend or grading behavior changed in this follow-up; not pushed.

## 2026-12-11 — Code Studio debugger
- Python and JavaScript stepping now highlights the next source line in context. The inspector names the preceding line and describes a visible change. Nested collection entries show previous and current values. Each snapshot includes the console output up to that point.
- Students can replay the most recent 48 snapshots on their device, including after completion. The layout stacks on small screens and retains the editing session when returning from the debugger.
- Verified in the local browser with a Python list update and JavaScript addition. Checked changed values, source highlighting, printed output, completion, and stepping back and forward. Frontend production build and TypeScript passed.

## 2026-12-11 — SRMIST Ramapuram CS syllabus import
- Prepared a repeatable Supabase SQL import for SRMIST Ramapuram, a CS Core DSA with Python batch, and the supplied 10-day syllabus. It retains the day-specific concepts, Python implementation notes, demonstrations, assignments, LeetCode references, and daily checks.
- Scheduled 9–19 December 2026 with Sunday 13 December excluded: ten teaching days, six hours per day, 60 hours total. The batch uses the existing `python-dsa` course and receives its standard practice questions on backend startup.
- No student accounts were created: the requested roll numbers have not been supplied, and the photographed roster is too soft to safely pair every name with a roll. A later student import should use each confirmed roll as login ID and initial password, storing only a password hash.
- Verified the SQL runs twice in disposable PGlite without duplication and produces exactly one college, one class, and one syllabus. No hosted database was changed.

## 2026-12-11 — SRMIST Batch B · Python 4 roster
- Updated the CS class label to Batch B · Python 4 while preserving existing coordinator edits on repeat import.
- Prepared a separate SQL import for the 60 supplied student names and rolls, including the six corrected entries and row 220 as Srinivas P. Meenu Manoj uses the corrected roll ending 0085.
- Login ID and initial password are each the full roll number; only bcrypt password hashes are written to SQL. Placeholder `.invalid` email addresses are used until real student emails are supplied. The roster and generated account SQL remain outside Git.
- Validated 60 unique rolls, all names and corrected records, password verification, and a second idempotent import in disposable PGlite. Hosted Supabase has not been changed.

## 2026-12-12 — Code Studio debugger clarity
- Redesigned the debugger around the source line, a single step explanation, visual collection cells, memory values, console output, and a recorded-step timeline. Array index variables such as `i`, `left`, and `right` point to their current cell; changed cells and values are highlighted.
- Added Play/Pause, Previous, Next, and replay scrubbing. The explanation distinguishes the line that just ran from the line about to run, avoiding a misleading execution label.
- Verified Python stepping and playback in a local browser using a two-sum trace. Checked the changing array pointer, variable values, source highlight, and timeline. Frontend production build and TypeScript passed. The temporary preview route and temporary demo shortcut were removed after review.

## 2026-12-12 — Additional SRMIST branch roster
- Prepared one self-contained Supabase SQL import for 55 additional SRMIST Ramapuram students: 36 BDA, 18 CC, and 1 CS. BDA and CC receive separate Python DSA batches and copies of the existing ten-day syllabus; the CS student joins the existing CS Batch B.
- Full roll numbers are login IDs and initial passwords, with only bcrypt hashes stored. Placeholder `.invalid` emails remain until student emails are provided. The roster and generated account SQL are kept outside Git.
- Checked roll format against branch, unique rolls, exact names, class assignments, password verification, and a repeat import in disposable PGlite alongside the earlier 60-student CS roster. No hosted database was changed.
