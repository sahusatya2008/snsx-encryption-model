#!/bin/bash
# Watches tunnel URL changes, updates Cloudflare Worker:
# 1. Sets TUNNEL_URL secret immediately (fast)
# 2. Deploys updated worker.js every 5th update (bakes URL into code as fallback)
# PM2-managed, runs every 30 seconds

WORKER_DIR="/Users/rolexsns/Documents/newhashproject/snsx-encryption/deploy"
URL_FILE="/tmp/snsx-tunnel-url"
LAST_URL_FILE="/tmp/snsx-worker-last-url"
TOKEN_FILE="/tmp/.cf_token"
COUNTER_FILE="/tmp/snsx-deploy-counter"

VALID_URL_RE='^https://[a-z0-9]+(-[a-z0-9]+){2,}\.trycloudflare\.com$'

log() { echo "[worker-update] $(date '+%H:%M:%S') $*"; }

if [ ! -f "$COUNTER_FILE" ]; then
  echo "0" > "$COUNTER_FILE"
fi

while true; do
  if [ -f "$URL_FILE" ] && [ -f "$TOKEN_FILE" ]; then
    CURRENT_URL=$(cat "$URL_FILE" | tr -d '\n')
    LAST_URL=""
    if [ -f "$LAST_URL_FILE" ]; then
      LAST_URL=$(cat "$LAST_URL_FILE" | tr -d '\n')
    fi

    # Only act on valid tunnel URLs
    if echo "$CURRENT_URL" | grep -qE "$VALID_URL_RE" && [ "$CURRENT_URL" != "$LAST_URL" ]; then
      log "Tunnel URL changed: ${LAST_URL:0:30}... -> ${CURRENT_URL:0:30}..."
      echo "$CURRENT_URL" > "$LAST_URL_FILE"

      export CLOUDFLARE_API_TOKEN=$(cat "$TOKEN_FILE" | tr -d '\n')
      cd "$WORKER_DIR" || exit 1

      # 1. Immediate: update TUNNEL_URL secret (fast, ~2s)
      echo "$CURRENT_URL" | npx wrangler secret put TUNNEL_URL 2>&1 | tail -1
      log "Secret updated"

      # 2. Periodic: also deploy worker with baked-in URL (every 5th update)
      COUNT=$(cat "$COUNTER_FILE")
      COUNT=$((COUNT + 1))
      echo "$COUNT" > "$COUNTER_FILE"

      if [ "$((COUNT % 5))" -eq 0 ]; then
        log "Baking URL into worker code (deploy #$COUNT)..."
        sed -i '' "s|const DEFAULT_TUNNEL = '.*'|const DEFAULT_TUNNEL = '$CURRENT_URL'|" worker.js
        npx wrangler deploy --name snsx 2>&1 | tail -2
        log "Worker deployed with baked URL: $CURRENT_URL"
      fi
    fi
  fi

  sleep 30
done
