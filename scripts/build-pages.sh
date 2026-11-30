#!/bin/bash
# GitHub Pages (static, password-gated) build for SDP deployment.
# 1. Builds standalone, runs it locally against Snowflake, snapshots every GET /api/* (+ chat/analyst chips) into public/static-api/
# 2. Temporarily: substitutes demo-gate tokens, hides src/app/api, drops force-dynamic
# 3. BUILD_TARGET=pages next build -> out/  (basePath = PAGES_BASE_PATH)
# 4. Restores the source tree (also on failure, via trap)
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env.pages"
[ -f "$ENV_FILE" ] || { echo "Missing $ENV_FILE"; exit 1; }
set -a; source "$ENV_FILE"; set +a
for v in DEMO_PASSWORD DEMO_EXPIRY DEMO_CONTACT PAGES_BASE_PATH SNOWFLAKE_ACCOUNT SNOWFLAKE_USER SNOWFLAKE_PRIVATE_KEY_PATH; do
  [ -n "${!v:-}" ] || { echo "$ENV_FILE: $v is empty"; exit 1; }
done
PORT_SNAP=3099

# --- 1. Snapshot API responses from the real routes ---
rm -rf .next
npx next build
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
if curl -s -o /dev/null "http://127.0.0.1:$PORT_SNAP"; then echo "Port $PORT_SNAP busy"; exit 1; fi
PORT=$PORT_SNAP HOSTNAME=127.0.0.1 node .next/standalone/server.js > /tmp/sdp-pages-snapshot.log 2>&1 &
SRV=$!
for i in $(seq 1 40); do curl -s -o /dev/null "http://127.0.0.1:$PORT_SNAP/api/health" && break; sleep 1; done
node scripts/snapshot-api.mjs "http://127.0.0.1:$PORT_SNAP" || { kill $SRV; exit 1; }
kill $SRV; wait $SRV 2>/dev/null || true

# --- 2. Temporary source changes (restored by trap) ---
BACKUP=".pages-backup"
rm -rf "$BACKUP" && mkdir -p "$BACKUP"
cp src/components/demo-gate.tsx src/app/layout.tsx "$BACKUP/"
restore() {
  [ -d "_api_backup" ] && rm -rf src/app/api && mv _api_backup src/app/api
  [ -f "$BACKUP/demo-gate.tsx" ] && cp "$BACKUP/demo-gate.tsx" src/components/demo-gate.tsx
  [ -f "$BACKUP/layout.tsx" ] && cp "$BACKUP/layout.tsx" src/app/layout.tsx
  rm -rf "$BACKUP"
}
trap restore EXIT

esc() { printf '%s' "$1" | sed 's/[&|\]/\\&/g'; }
sed -i '' \
  -e "s|{{DEMO_PASSWORD}}|$(esc "$DEMO_PASSWORD")|g" \
  -e "s|{{DEMO_EXPIRY}}|$(esc "$DEMO_EXPIRY")|g" \
  -e "s|{{DEMO_CONTACT}}|$(esc "$DEMO_CONTACT")|g" src/components/demo-gate.tsx
sed -i '' '/export const dynamic = "force-dynamic";/d' src/app/layout.tsx
mv src/app/api _api_backup

# --- 3. Static export ---
rm -rf out .next
BUILD_TARGET=pages NEXT_PUBLIC_BASE_PATH="$PAGES_BASE_PATH" npx next build
touch out/.nojekyll
rm -rf .next   # next App Runtime build starts clean

echo "Static export complete -> out/  (basePath $PAGES_BASE_PATH)"
