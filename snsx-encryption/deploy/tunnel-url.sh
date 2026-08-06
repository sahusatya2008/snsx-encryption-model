#!/usr/bin/env bash
# Monitors PM2 tunnel logs and writes current URL to /tmp/snsx-tunnel-url
set -e

TUNNEL_URL_FILE="/tmp/snsx-tunnel-url"
echo "waiting..." > "$TUNNEL_URL_FILE"

pm2 logs tunnel --lines 0 --format 2>/dev/null | while read line; do
  URL=$(echo "$line" | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | head -1)
  if [ -n "$URL" ]; then
    echo "$URL" > "$TUNNEL_URL_FILE"
    echo "[monitor] Tunnel URL: $URL"
  fi
done
