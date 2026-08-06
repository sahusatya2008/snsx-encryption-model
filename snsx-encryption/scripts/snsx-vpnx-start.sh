#!/bin/bash
# SNSX VPNX — Genuine System-Wide VPN Start Script
# Run with: sudo bash scripts/snsx-vpnx-start.sh
# This starts the backend with root privileges for WireGuard + pf NAT

set -e

echo "╔══════════════════════════════════════════════╗"
echo "║     SNSX VPNX — Genuine VPN System           ║"
echo "║     Starting backend with admin privileges    ║"
echo "╚══════════════════════════════════════════════╝"

# Check WireGuard tools
echo "[*] Checking WireGuard installation..."
if ! which wg &>/dev/null; then
  echo "[!] WireGuard tools not found. Installing..."
  brew install wireguard-tools wireguard-go
fi

# Verify keys exist
WG_DIR="/opt/homebrew/etc/wireguard"
if [ ! -f "$WG_DIR/server.key" ]; then
  echo "[*] Generating server keys..."
  mkdir -p "$WG_DIR"
  wg genkey | tee "$WG_DIR/server.key" | wg pubkey > "$WG_DIR/server.pub"
  chmod 600 "$WG_DIR/server.key"
fi

# Generate client keys
if [ ! -f "$WG_DIR/client1.key" ]; then
  echo "[*] Generating client keys..."
  wg genkey | tee "$WG_DIR/client1.key" | wg pubkey > "$WG_DIR/client1.pub"
  chmod 600 "$WG_DIR/client1.key"
fi

# Enable IP forwarding
echo "[*] Enabling IP forwarding..."
sysctl -w net.inet.ip.forwarding=1 2>/dev/null || true

# Configure NAT for WireGuard tunnel
echo "[*] Configuring NAT for WireGuard..."
PRIMARY_IF=$(route -n get default 2>/dev/null | grep interface | awk '{print $2}' || echo "en0")
echo "nat on $PRIMARY_IF from 10.42.0.0/24 to any -> ($PRIMARY_IF)" > /tmp/snsx-nat.rules
pfctl -f /tmp/snsx-nat.rules 2>/dev/null || true
pfctl -e 2>/dev/null || true

# Start the SNSX backend
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
echo "[*] Starting SNSX backend from $SCRIPT_DIR..."
cd "$SCRIPT_DIR"

# Set environment for WireGuard auto-start
export VPNX_WG_AUTOSTART=true
export NODE_ENV=development

# Start backend in foreground
echo "[*] Backend starting on ports:"
echo "    HTTP  : 8443 (Express)"
echo "    SOCKS5: 1080"
echo "    HTTP Proxy: 3128"
echo "    WireGuard: 51820"
echo ""
echo "    Open http://localhost:3000/dashboard to use the VPN"
echo "    Press Ctrl+C to stop"
echo ""

npm run dev:backend 2>&1
