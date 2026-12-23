#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Print filenames only. This check never sends tracked file contents to a scanning service.
pattern='-----BEGIN ([A-Z]+ )?PRIVATE KEY-----|github_pat_[a-zA-Z0-9_]{40,}|gh[pousr]_[a-zA-Z0-9]{36}|AKIA[A-Z0-9]{16}|postgres(ql)?://[^[:space:]/:]+:[^[:space:]@]+@'
if git grep -IlE -e "$pattern" -- . ':!*.example' ':!*.md' ':!tools/security-check.sh' ':!*.test.mjs'; then
 echo 'Review possible credentials in these files before release.' >&2
 exit 1
else
 status=$?
 if [ "$status" -ne 1 ]; then exit "$status"; fi
fi
export NODE_ENV=test DATA_DIR=memory:// DATABASE_URL='' GENC_LOCAL_RUNNER=false
unset RENDER GENC_INGRESS_SECRET GENC_ARCHIVE_KEY GENC_ARCHIVE_URL GENC_TOR_FEED GENC_STAFF_TOTP GENC_PUSH_KEY
pnpm --dir backend build
node --test --test-concurrency=2 backend/test/*.test.mjs
node --test frontend/test/*.test.mjs
NODE_ENV=production pnpm --dir frontend exec next build --webpack
pnpm audit --prod --audit-level high
