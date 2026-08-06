#!/usr/bin/env bash
# DuckDNS IP updater for PM2
# Updates snsx.duckdns.org with current public IP every 5 minutes
set -e

DOMAIN="snsx"
TOKEN="bd3f7276-4453-4f5a-8cc5-6680ebd078ea"

while true; do
  IP=$(curl -s --max-time 10 https://api.ipify.org 2>/dev/null || echo "failed")
  if [ "$IP" != "failed" ] && [ -n "$IP" ]; then
    RESPONSE=$(curl -s --max-time 10 "https://www.duckdns.org/update?domains=$DOMAIN&token=$TOKEN&ip=$IP")
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] DuckDNS update: $DOMAIN.duckdns.org -> $IP ($RESPONSE)"
  else
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Failed to get public IP"
  fi
  sleep 300
done
