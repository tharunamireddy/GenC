# Separate frontend and backend deployment

Status: free demo preparation for the user’s Render and Supabase accounts; no public deployment or account changes performed. Later migration may use Hostinger or AWS and a GoDaddy domain.

## Layout

- Frontend: Next.js Node server, with `/api/*` reverse-proxied to the backend. Browser requests stay on the frontend origin, including HttpOnly session cookies, CSRF headers and private downloads.
- Backend: NestJS Node server plus existing grading, cleanup and mail workers. Use **one always-running backend instance** for now; worker coordination, distributed rate limits and email delivery claims are not ready for multiple replicas.
- Database: persistent external PostgreSQL. Production refuses the local PGlite fallback.
- Files: private Supabase bucket (`training-files` by default); production uploads need the Supabase credentials. Local disk is not a hosted file store.
- Execution: separate Judge0 service. The local Docker runner is deliberately disabled in production; installing Docker on the API host does not enable hosted execution.

Use a fictional-data database for the demo. Passwordless demo shortcuts include super-admin access: do not mix demo mode with real student records or real sender credentials. Real enrollment requires separately provisioning the first administrator; the demo seed is not that workflow.

## Build and start without Docker

Use Node.js 22 and pnpm 11.25.0. All commands below start from the GenC workspace root.

```sh
pnpm install --frozen-lockfile
pnpm --dir backend build
pnpm --dir backend start
```

Run the backend on its own service with these variables set in the provider's secret/environment controls:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Provider's port, default `4000` |
| `HOST` | `0.0.0.0` (production default) |
| `FRONTEND_ORIGIN` | Exact frontend HTTPS origin; no trailing slash or path. Comma-separated if needed; first origin is used for account links. |
| `DATABASE_URL` | Persistent PostgreSQL connection URL |
| `PG_SSL` | `1` for TLS with trusted CA; follow the database provider's connection instructions. Do not disable certificate verification. |
| `SECURITY_ALERT_EMAIL` | Optional staff sign-in alert mailbox. Defaults to the signed-in account’s email. Delivery requires a connected mail sender. |
| `DEMO_MODE` / `SEED_DEMO` | Set both to `false` on hosted systems. Passwordless demo sessions are limited to local development or tests with the embedded database. |

Use `/api/ready` for database readiness and `/api/health` for process liveness. Readiness returns 503 if its database query fails. It does not claim Gmail, storage or execution readiness.

On the separate frontend service, configure `API_ORIGIN` **before building**:

```sh
API_ORIGIN=https://your-backend.example pnpm --dir frontend build
pnpm --dir frontend start
```

The rewrite destination is baked into the build. Rebuild when the backend address changes. Set the frontend's `PORT` in the host environment. Use a private backend address only when the frontend server can reach it on the same provider network. Static export is rejected because this repository does not have a static-host API proxy.

## Docker images

Build contexts must be the workspace root, since both apps use the shared lockfile. Both runtime containers run as the unprivileged `node` user. `.dockerignore` excludes environment files and local data. Secrets belong in backend runtime variables, never frontend build arguments.

```sh
docker build -f backend/Dockerfile -t genc-api:deployment .
docker build -f frontend/Dockerfile --build-arg API_ORIGIN=https://your-backend.example -t genc-web:deployment .
```

Frontend uses Next's standalone output, including public files and compiled static assets. Backend includes its compiled app and production dependencies. The same images can move to paid container hosting later. Configure HTTPS termination at the host. The frontend runtime port defaults to 3000 and the API to 4000.

## Optional services

- Supabase: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`; create a **private** bucket. Keep the service-role key exclusively in backend secrets. Test staff upload, authorized student download, cross-class rejection and expiry cleanup on the hosted service.
- Gmail OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_PRIMARY_REFRESH_TOKEN`, `GMAIL_SECONDARY_REFRESH_TOKEN`. Configure sender identities and caps in coordinator Settings. Automatic processing includes activation, certificate and password-reset messages; expired activation/reset links are skipped. Live OAuth delivery remains a separate verification step.
- Judge0: `JUDGE0_URL`, `JUDGE0_API_KEY`, optional `JUDGE0_AUTH_HEADER` and `JUDGE0_API_HOST`. Confirm Java/Python/JavaScript runtimes and quotas with the selected provider. MCQ grading works without it; coding grading remains pending without execution.

## Reproduce the isolated deployment smoke check

This check creates its own Docker network, PostgreSQL database and two app containers. It deletes only those temporary containers and their database volume on exit. It never uses `backend/.env` or the live demo database. The frontend image for this check needs the test network's API address:

```sh
docker build -f backend/Dockerfile -t genc-api:deployment .
docker build -f frontend/Dockerfile --build-arg API_ORIGIN=http://api:4000 -t genc-web:deployment .
node tools/deployment-smoke.mjs
```

On the existing Mac, prefix Docker commands with `docker --context colima-genc` and run the script with `GENC_TEST_DOCKER_CONTEXT=colima-genc`. It verifies packaged assets, reverse proxying, production cookie flags, CSRF/origin rejection, authenticated database persistence across API restart and logout. Browser HTTPS acceptance, managed database TLS, external integrations and hosted capacity require checks on the selected provider.

## Before the hosted demonstration

1. Connect a private repository with this workspace at its root to Render; select a separate Supabase demo project. The repository and project have not been supplied yet.
2. Create isolated demo resources. Configure database, frontend origin, API origin and explicit demo flags. Deploy API, then build/deploy frontend with the actual backend address.
3. Verify login/logout, student/trainer/coordinator scope, reset mail, file upload/download and code execution through the final HTTPS URL. Review provider usage limits and backups.
4. Re-run assessment concurrency against a staging environment. Local results do not establish free-tier capacity. The existing IP-based 60/minute login limit needs adjustment and verification for a shared-IP college lab; do not promise simultaneous 120-student sign-in yet.
5. Keep only one API replica until workers and rate limiting are coordinated across instances. Sleeping hosts pause background work while asleep; grade processing resumes on wake. They are unsuitable for promising uninterrupted exams.

Provider notes checked November 20, 2026: [Render free services](https://render.com/docs/free) can sleep after inactivity and use ephemeral local files; [Supabase free projects](https://supabase.com/docs/guides/platform/free-project-pausing) can pause after inactivity. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is restricted to personal, non-commercial use, so it is not the assumed free plan for this company portal. The user selected free hosting for the demo; Render and Supabase are the prepared route. No paid service is enabled.

## Render + Supabase free demo

`render.yaml` defines two independent **free** Docker web services. It does not provision a paid database or paid worker. Upload this GenC workspace as the repository root, then select that repository in Render’s Blueprint flow. The YAML prompts for missing configuration instead of embedding credentials. Its structure follows the [Render Blueprint reference](https://render.com/docs/blueprint-spec); account-side validation and deployment are still pending.

1. Create/select an isolated Supabase demo project. Copy the **Session pooler** connection string from Connect (port 5432, pooled username) for `DATABASE_URL`. Use the actual value from the dashboard, with the password percent-encoded. The [session pooler supports IPv4](https://supabase.com/docs/guides/database/connecting-to-postgres), useful when a hosting network cannot reach the direct IPv6 endpoint.
2. Create the private `training-files` bucket. Enter Supabase URL and service-role key only on the API service. Never expose a database URL or service-role key to the frontend.
3. The app enables row-level security without browser-access policies on every application table. Only the owning database connection (or a trusted BYPASSRLS database role) runs backend queries. Browser roles cannot use Supabase’s Data API to bypass GenC class/session checks. Do not add public read policies for these tables. The app does not use Supabase Auth.
4. Use the actual Render frontend URL as API `FRONTEND_ORIGIN`, and the actual public backend URL as frontend `API_ORIGIN`. Render may assign a suffix to a service URL: confirm both dashboard URLs and update/redeploy as needed. Render passes frontend `API_ORIGIN` into the Docker build as a build argument. The API may initially fail readiness while database settings are incomplete; resolve those before the demonstration.
5. Keep `PG_SSL=1`. If the connection requires a provider CA, upload the Supabase CA certificate as a backend secret file and set `NODE_EXTRA_CA_CERTS` to its absolute runtime path. Do not use `rejectUnauthorized=false` or disable TLS to bypass a certificate error.
6. Leave Gmail and execution unconfigured until their demo credentials/quotas are selected. Connect them separately and test them through the public URL. No emails are sent by this preparation work.

Render free services share a workspace allowance and sleep when idle; two services can consume that allowance faster. Review the current [free-service limits](https://render.com/docs/free) in the dashboard before demo day. This setup is for demonstration, not a claim that free services can conduct a 120-student examination.

For later Hostinger/AWS migration, use hosting capable of running the Node/Docker services (a generic static/shared hosting plan is not sufficient). Point the GoDaddy-managed domain at the chosen frontend host, configure host-managed HTTPS, update `FRONTEND_ORIGIN`, and rebuild with the new `API_ORIGIN`. Cookie behavior remains same-origin. Database/file migration can be handled separately. No domain purchase or paid upgrade is part of this increment.

### Connect the two Gmail senders

Enable the Gmail API in your Google Cloud project. Create a Desktop app OAuth client and download its JSON to a private location outside this repository. If the consent screen is in Testing, add both sender addresses as test users. Google can expire refresh tokens for apps in Testing, so use the appropriate published consent configuration for ongoing delivery.

From the GenC project directory, run each command separately. Complete the browser consent screen with the indicated mailbox.

```sh
node tools/connect-mail.mjs primary /path/to/desktop-client.json
node tools/connect-mail.mjs secondary /path/to/desktop-client.json
```

The helper checks the Google account and send permission and writes the credentials to the local backend environment. Restart the API. For hosted deployments place the four Gmail OAuth variables in the backend host’s secret settings and set the first FRONTEND_ORIGIN to the public HTTPS student portal. Coordinator Settings → Email senders controls enablement and the rolling daily cap. Primary is reddyreddy43052@gmail.com and secondary is tharunamireddy07@gmail.com. Verify with a password reset for a designated test student and check both the inbox and the sender row in the queue.

[Google Desktop OAuth guide](https://developers.google.com/identity/protocols/oauth2/native-app) · [Gmail API send permission](https://developers.google.com/workspace/gmail/api/auth/scopes)
