#!/usr/bin/env bash
# End-to-end check against a production build:
# brief -> agent draft -> self-approval refused -> peer approval -> publish ->
# static export -> Rust page-audit gate.
set -euo pipefail

cd "$(dirname "$0")/.."
PORT="${PORT:-3100}"
BASE="http://127.0.0.1:${PORT}"
WORK="$(mktemp -d)"
export DRAFTS_FILE="$WORK/drafts.json"
export NEXT_TELEMETRY_DISABLED=1

npx next start -p "$PORT" >"$WORK/server.log" 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; rm -rf "$WORK"' EXIT

for _ in $(seq 1 60); do
  curl -fsS "$BASE/api/drafts" >/dev/null 2>&1 && break
  sleep 0.5
done

fail() { echo "FAIL: $*" >&2; cat "$WORK/server.log" >&2; exit 1; }
json() { node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>console.log(JSON.parse(s)$1))"; }

draft=$(curl -fsS -X POST "$BASE/api/drafts" -H 'content-type: application/json' -d '{
  "topic": "how small teams plan their budgets",
  "audience": "operations leads at small companies",
  "primaryKeyword": "budget planning",
  "callToAction": "Try the planner",
  "ctaUrl": "/planner",
  "tone": "plain",
  "author": "Priya"
}')
id=$(echo "$draft" | json .id)
hash=$(echo "$draft" | json .contentHash)
[ "$(echo "$draft" | json .status)" = "in_review" ] || fail "new draft should be in review"

code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/drafts/$id/approve" \
  -H 'content-type: application/json' -d "{\"reviewer\":\"Priya\",\"contentHash\":\"$hash\"}")
[ "$code" = "403" ] || fail "self-approval should return 403, got $code"

code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/drafts/$id/publish")
[ "$code" = "409" ] || fail "publishing an unapproved draft should return 409, got $code"

curl -fsS -X POST "$BASE/api/drafts/$id/approve" -H 'content-type: application/json' \
  -d "{\"reviewer\":\"Alex\",\"contentHash\":\"$hash\"}" >/dev/null || fail "peer approval"
curl -fsS -X POST "$BASE/api/drafts/$id/publish" >/dev/null || fail "publish"

curl -fsS "$BASE/drafts/$id" | grep -q "View exported HTML" || fail "draft page should show the published state"

node scripts/export-pages.mjs "$BASE" "$WORK/exports"
cargo run --quiet --release --manifest-path tools/page-audit/Cargo.toml -- "$WORK/exports"

echo "e2e passed"
