#!/usr/bin/env bash
# DuckDNS Free Domain Setup
# ==========================
# DuckDNS is a free dynamic DNS service. No credit card needed.
# Usage: ./setup-duckdns.sh <subdomain> <token>
#
# Steps:
# 1. Go to https://duckdns.org and sign in with GitHub/Twitter/Google
# 2. Register a subdomain (e.g., "my-snsx-app")
# 3. Get your token from the duckdns page
# 4. Run this script: ./setup-duckdns.sh my-snsx-app xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
#
# Then configure your tunnel to use your DuckDNS domain:
#   cloudflared tunnel --url http://127.0.0.1:8080 --hostname my-snsx-app.duckdns.org

SUBDOMAIN="$1"
TOKEN="$2"

if [ -z "$SUBDOMAIN" ] || [ -z "$TOKEN" ]; then
  echo "Usage: $0 <subdomain> <token>"
  echo "Example: $0 my-snsx-app xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
  echo ""
  echo "Steps:"
  echo "  1. Go to https://duckdns.org"
  echo "  2. Sign in with GitHub/Twitter/Google"
  echo "  3. Register a subdomain"
  echo "  4. Copy your token"
  echo "  5. Run this script with your subdomain and token"
  exit 1
fi

echo "=== DuckDNS Setup ==="
echo "Domain: $SUBDOMAIN.duckdns.org"

# Update DuckDNS IP
echo "Updating DuckDNS IP..."
curl -s "https://www.duckdns.org/update?domains=$SUBDOMAIN&token=$TOKEN&ip="
echo ""

# Set up cron job to update IP every 5 minutes
CRON_JOB="*/5 * * * * curl -s 'https://www.duckdns.org/update?domains=$SUBDOMAIN&token=$TOKEN&ip=' >/dev/null 2>&1"
(crontab -l 2>/dev/null | grep -v "$SUBDOMAIN.*duckdns"; echo "$CRON_JOB") | crontab -

echo ""
echo "=== DuckDNS Setup Complete ==="
echo "Your domain: $SUBDOMAIN.duckdns.org"
echo ""
echo "To use with Cloudflare Tunnel:"
echo "  cloudflared tunnel --url http://127.0.0.1:8080 --hostname $SUBDOMAIN.duckdns.org"
echo ""
echo "Note: DuckDNS updates your home IP automatically via cron."
echo "Cloudflare Tunnel handles HTTPS and SSL automatically."
