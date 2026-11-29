# GenC training portal

Separate `frontend/` (Next.js) and `backend/` (NestJS) applications. The local demo includes role-based dashboards, timed assessments and Code studio.

## Run locally

Requires Node.js 22+ and pnpm 11.25+.

```sh
pnpm install
pnpm dev
```

Frontend: http://127.0.0.1:3000
Backend health: http://127.0.0.1:4000/api/health

`pnpm dev` builds and starts the API, then starts the frontend. Backend source edits require restarting this command. Frontend edits reload automatically with polling.

On this Codex Mac, the bundled runtime can be used without installing Node globally:

```sh
export PATH="/Users/tharunreddy/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/tharunreddy/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:$PATH"
cd /Users/tharunreddy/Documents/Codex/2026-11-18/w/outputs/genc
pnpm dev
```

Click **Log in**, select **CSE**, **IT**, or **ECE**, then select **Student**. Trainer, Coordinator, and Super admin demo shortcuts are also available. No password is required for explicit demo shortcuts. Never enable DEMO_MODE with real production records.

Demo addresses: CSE `tharun1622679@gmail.com`, IT `reddyreddy43051@gmail.com`, ECE `reddyreddy43053@gmail.com`. All surrounding student records are fictional. Emails are not sent without configured Gmail OAuth credentials and queue processing.

## Local code runner

On this Mac the GenC Colima profile runs the Java, Python and Node.js toolchains. To restart it after shutting it down, run `colima start genc`, then start GenC normally. Run `colima stop genc` to release its memory.

For a fresh Mac installation, run these commands from the project root:

```sh
brew install colima docker
colima start genc --activate=false --mount none --cpus 2 --memory 2 --disk 10
docker --context colima-genc build -t genc-runner:local backend/runner
```

Set `GENC_LOCAL_RUNNER=true` and `GENC_DOCKER_CONTEXT=colima-genc` in `backend/.env`. On Linux, build the image with your local Docker engine and set the context to its name. Restart the API after changing its environment. Hosted deployments use the existing Judge0 configuration.

Each run receives its own disposable container, standard input, a read-only root filesystem, a temporary work directory and no network. Local execution admits two concurrent programs. Code Studio and Practice show standard output and errors. Practice awards points once a solution passes every hidden test and then unlocks the next challenge. Assessment grading uses the same runtime and processes submissions waiting for a runner.

## Review checklist

- Public homepage, course categories, program outline dialogs, comparison slider, enquiry form.
- Login as each branch; verify course, profile email, dashboard and class data.
- Trainer sees one assigned class; coordinator sees all three demo classes.
- Class/leaderboard search, announcements, sample PDF download.
- Light/dark mode and narrow-screen layout; log out and switch roles.

## Verification

`pnpm test` runs the isolated in-memory backend integration suite.
`pnpm typecheck` checks both applications.
`pnpm build` builds both applications.

See `docs/DEVELOPMENT_LOG.md` for results, defects found, and known gaps. The development log covers fullscreen assessments, coordinator question configuration, local coding projects, and runner setup status.

## Persistence and hosting boundaries

Local development stores PostgreSQL-compatible data in `backend/.data/postgres`. Do not commit that directory. Hosted deployments require `DATABASE_URL`; local fallback is deliberately rejected in production. Frontend and backend have independent environment examples and build commands. Separate Dockerfiles, production checks, and hosting instructions are now available in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Hosting account selection and publication are pending. Student programs must only run through an isolated execution provider, never the API host process.
