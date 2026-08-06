#!/bin/bash
# SNSX WireGuard Server Setup
# Run with: sudo bash scripts/snsx-wireguard-setup.sh
# This configures and starts a REAL WireGuard server on this Mac.
# Once running, import the config from the VPNX dashboard on another device
# and all their traffic routes through this machine.

set -e

echo "╔══════════════════════════════════════════════╗"
echo "║     SNSX WireGuard Server Setup              ║"
echo "╚══════════════════════════════════════════════╝"

# === 1. Check/Install WireGuard ===
if ! which wg &>/dev/null || ! which wg-quick &>/dev/null; then
  echo "[*] Installing WireGuard tools..."
  brew install wireguard-tools wireguard-go
fi

WG_DIR="/opt/homebrew/etc/wireguard"
mkdir -p "$WG_DIR"

# === 2. Generate server keys (persistent) ===
if [ ! -f "$WG_DIR/server.key" ]; then
  echo "[*] Generating server keypair..."
  wg genkey | tee "$WG_DIR/server.key" | wg pubkey > "$WG_DIR/server.pub"
  chmod 600 "$WG_DIR/server.key"
  echo "    Server private: $(cat $WG_DIR/server.key)"
  echo "    Server public:  $(cat $WG_DIR/server.pub)"
fi

SERVER_PRIV=$(cat "$WG_DIR/server.key")
SERVER_PUB=$(cat "$WG_DIR/server.pub")

# === 3. Generate client keys ===
CLIENT_ID="client1"
if [ ! -f "$WG_DIR/$CLIENT_ID.key" ]; then
  echo "[*] Generating client keypair for $CLIENT_ID..."
  wg genkey | tee "$WG_DIR/$CLIENT_ID.key" | wg pubkey > "$WG_DIR/$CLIENT_ID.pub"
  chmod 600 "$WG_DIR/$CLIENT_ID.key"
fi

CLIENT_PUB=$(cat "$WG_DIR/$CLIENT_ID.pub")

# === 4. Get our IP ===
SERVER_IP=$(ifconfig | grep 'inet ' | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "[*] Server IP: $SERVER_IP"

if [ -z "$SERVER_IP" ]; then
  echo "[!] Could not detect IP address"
  SERVER_IP="10.0.0.1"
fi

# === 5. Write server config ===
echo "[*] Writing server config to $WG_DIR/snsx-server.conf..."
cat > "$WG_DIR/snsx-server.conf" << WGEOF
[Interface]
PrivateKey = $SERVER_PRIV
Address = 10.42.0.1/24
ListenPort = 51820
MTU = 1420

# Client: $CLIENT_ID
[Peer]
PublicKey = $CLIENT_PUB
AllowedIPs = 10.42.0.2/32
WGEOF

chmod 600 "$WG_DIR/snsx-server.conf"
echo "    Config written."

# === 6. Try to start WireGuard ===
echo ""
echo "[*] Starting WireGuard interface..."
echo "    (This will create a utun interface and route 10.42.0.0/24)"
echo ""

if wg-quick up "$WG_DIR/snsx-server.conf" 2>&1; then
  echo "[✓] WireGuard server started successfully!"
  echo "    Interface: $(wg show | grep 'interface:' | awk '{print $2}')"
  wg show
else
  echo "[!] Could not start WireGuard. Trying alternative method..."
  
  # Alternative: manual setup
  ip link add dev wg0 type wireguard 2>/dev/null || {
    echo "[!] Cannot create wireguard interface. Missing kernel module."
    echo "    Try: sudo mkdir -p /Library/Extensions && sudo cp ..."
    echo ""
    echo "    Alternative: Run the backend with 'sudo npm run dev'"
    echo "    which handles WireGuard setup automatically."
    exit 1
  }
  
  ip addr add 10.42.0.1/24 dev wg0
  wg setconf wg0 "$WG_DIR/snsx-server.conf"
  ip link set wg0 up
fi

# === 7. Enable NAT ===
echo ""
echo "[*] Setting up NAT for WireGuard clients..."
PRIMARY_IF=$(route -n get default 2>/dev/null | grep interface | awk '{print $2}')
if [ -n "$PRIMARY_IF" ]; then
  echo "    Primary interface: $PRIMARY_IF"
  
  # NAT rule
  echo "nat on $PRIMARY_IF from 10.42.0.0/24 to any -> ($PRIMARY_IF)" > /tmp/snsx-nat.rules
  pfctl -f /tmp/snsx-nat.rules 2>/dev/null && echo "[✓] NAT configured" || echo "[!] NAT config failed"
  pfctl -e 2>/dev/null || true
  
  # IP forwarding
  sysctl -w net.inet.ip.forwarding=1 2>/dev/null && echo "[✓] IP forwarding enabled" || true
fi

# === 8. Generate client config ===
echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║     Client Configuration                      ║"
echo "║                                               ║"
echo "║  Import this into the WireGuard app on         ║"
echo "║  another device to route ALL their traffic     ║"
echo "║  through this Mac.                             ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

CLIENT_CONF="$WG_DIR/snsx-client.conf"
cat > "$CLIENT_CONF" << CLIENTEOF
[Interface]
PrivateKey = $(cat "$WG_DIR/$CLIENT_ID.key")
Address = 10.42.0.2/24
DNS = 1.1.1.1, 8.8.8.8
MTU = 1420

[Peer]
PublicKey = $SERVER_PUB
Endpoint = $SERVER_IP:51820
AllowedIPs = 0.0.0.0/0, ::/0
PersistentKeepalive = 25
CLIENTEOF

echo "    Client config: $CLIENT_CONF"
echo "    Server endpoint: $SERVER_IP:51820"
echo "    Server public key: $SERVER_PUB"
echo ""
echo "    To connect from another device:"
echo "    1. Install WireGuard app (free, all platforms)"
echo "    2. Scan this QR code or import the conf file"
echo "    3. Activate the tunnel"
echo "    4. All traffic routes through this Mac's IP"
echo ""
echo "    NOTE: This only works from OTHER devices on the same network."
echo "    For true IP masking, deploy the backend to a cloud VPS."
echo ""

# If qrencode is installed, show QR code
if which qrencode &>/dev/null; then
  echo "    QR Code for easy mobile setup:"
  echo ""
  qrencode -t ansiutf8 < "$CLIENT_CONF" 2>/dev/null || true
fi

echo ""
echo "[✓] Setup complete!"
echo "    WireGuard server running on port 51820"
echo "    Status: $(wg show | head -3)"
