#!/usr/bin/env bash
set -e

PROXY_URL="${PROXY_URL:-http://127.0.0.1:8080}"
TUNNEL_URL_FILE="/tmp/snsx-tunnel-url"
PID_FILE="/tmp/snsx-tunnel.pid"

echo "waiting..." > "$TUNNEL_URL_FILE"

cloudflared tunnel --url "$PROXY_URL" --no-autoupdate 2>&1 | tee >(
  while read line; do
    # Extract tunnel URL - only match URLs with 4+ hyphen-separated words (not api.trycloudflare.com)
    URL=$(echo "$line" | grep -oE 'https://[a-z0-9]+(-[a-z0-9]+){2,}\.trycloudflare\.com' | head -1)
    if [ -n "$URL" ]; then
      echo "$URL" > "$TUNNEL_URL_FILE"
      echo "[tunnel] LIVE AT: $URL" >&2
    fi
  done
)
