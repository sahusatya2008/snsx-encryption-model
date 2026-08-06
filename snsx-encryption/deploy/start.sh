#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "$0")" && pwd)"

echo "╔══════════════════════════════════════════════╗"
echo "║        SNSX Encryption System Deploy         ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# Check if PM2 is running
if ! pm2 ping 2>/dev/null | grep -q "pong"; then
  echo "[init] Starting PM2 daemon..."
  pm2 startup 2>/dev/null || true
fi

# Start all services
echo "[start] Launching all services..."
pm2 start "$DIR/ecosystem.config.js"

echo ""
echo "[status] Checking services..."
sleep 5
pm2 status

# Wait for tunnel to get URL
echo ""
echo "[tunnel] Waiting for Cloudflare Tunnel URL..."
sleep 10
TUNNEL_URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' /Users/rolexsns/.pm2/logs/tunnel-error.log 2>/dev/null | head -1)
if [ -n "$TUNNEL_URL" ]; then
  echo ""
  echo "╔══════════════════════════════════════════════╗"
  echo "║   YOUR SYSTEM IS LIVE AT:                    ║"
  echo "║                                              ║"
  echo "║   $TUNNEL_URL   ║"
  echo "║                                              ║"
  echo "║   HTTPS · CDN · WebSocket · Encrypted        ║"
  echo "╚══════════════════════════════════════════════╝"
  echo ""
  echo "Commands:"
  echo "  pm2 status      - View all services"
  echo "  pm2 logs        - View logs"
  echo "  pm2 stop all    - Stop everything"
  echo "  pm2 save        - Save process list for auto-start"
  echo ""
  echo "To set up auto-start on boot:"
  echo "  pm2 startup     - Generate auto-start script"
  echo "  pm2 save        - Save current process list"
fi
