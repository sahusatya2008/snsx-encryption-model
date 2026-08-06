#!/bin/bash
# Tunnel health checker - detects dead tunnel, kills it, PM2 auto-restarts
# Checks every 10s. Does NOT start cloudflared (PM2 handles that).

URL_FILE="/tmp/snsx-tunnel-url"
TUNNEL_PATTERN="cloudflared tunnel --url"

log() { echo "[healthcheck] $(date '+%H:%M:%S') $*"; }

while true; do
  sleep 10

  URL=""
  if [ -f "$URL_FILE" ]; then
    URL=$(cat "$URL_FILE" | tr -d '\n')
  fi

  if [ "$URL" = "waiting..." ] || [ -z "$URL" ]; then
    # Tunnel still connecting — check if cloudflared process is alive
    if ! pgrep -f "$TUNNEL_PATTERN" > /dev/null 2>&1; then
      log "No cloudflared process running (still connecting)"
    fi
    continue
  fi

  # Check if tunnel edge is reachable
  HTTP_CODE=$(curl -s --max-time 8 -o /dev/null -w "%{http_code}" "$URL/" 2>/dev/null)

  if [ "$HTTP_CODE" != "000" ] && [ -n "$HTTP_CODE" ]; then
    # Tunnel is alive, nothing to do
    continue
  fi

  log "Tunnel DEAD ($URL). Killing cloudflared — PM2 will auto-restart."

  echo "waiting..." > "$URL_FILE"

  # Kill ALL cloudflared processes (the one PM2 knows about and any orphans)
  pkill -f "cloudflared" 2>/dev/null
  sleep 2

  # Wait for new URL from PM2-restarted tunnel
  for i in $(seq 1 30); do
    sleep 2
    NEW_URL=$(cat "$URL_FILE" 2>/dev/null | tr -d '\n')
    if echo "$NEW_URL" | grep -qE '^https://[a-z0-9]+(-[a-z0-9]+){2,}\.trycloudflare\.com$'; then
      log "New tunnel: $NEW_URL"
      break
    fi
    # After ~30s, PM2 should have restarted. If not, force it.
    if [ "$i" -eq 15 ]; then
      log "PM2 didn't restart tunnel — force-starting..."
      pm2 restart tunnel 2>/dev/null
    fi
  done
done
