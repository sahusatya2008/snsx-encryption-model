#!/bin/bash
set -e

echo "╔══════════════════════════════════════════════╗"
echo "║       SNSX Encryption - Build System         ║"
echo "╚══════════════════════════════════════════════╝"

echo "[1/5] Building Rust Core Engine (WASM)..."
cd engine
cargo build --release --target wasm32-unknown-unknown 2>/dev/null || echo "  -> WASM target not installed, skipping"
cd ..

echo "[2/5] Building WASM Bridge..."
cd wasm
wasm-pack build --target web --out-dir pkg --release 2>/dev/null || echo "  -> wasm-pack not installed, skipping"
cd ..

echo "[3/5] Installing Backend Dependencies..."
cd backend && npm ci && cd ..

echo "[4/5] Building Backend..."
cd backend && npm run build && cd ..

echo "[5/5] Installing & Building Frontend..."
cd frontend && npm ci && npm run build && cd ..

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║        SNSX Build Complete v1.0.0            ║"
echo "╚══════════════════════════════════════════════╝"
