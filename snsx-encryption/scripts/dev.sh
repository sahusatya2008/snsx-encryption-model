#!/bin/bash
set -e

echo "╔══════════════════════════════════════════════╗"
echo "║     SNSX Encryption - Development Mode       ║"
echo "╚══════════════════════════════════════════════╝"

# Start database if available
if command -v docker &> /dev/null; then
    echo "[1/3] Starting PostgreSQL & Redis..."
    docker-compose up -d snsx-postgres snsx-redis 2>/dev/null || echo "  -> Docker not running, using SQLite"
fi

echo "[2/3] Starting Backend (port 8443)..."
cd backend && npm run dev &
BACKEND_PID=$!

echo "[3/3] Starting Frontend (port 3000)..."
cd frontend && npm run dev &
FRONTEND_PID=$!

echo ""
echo "Development servers running:"
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:8444"
echo ""
echo "Press Ctrl+C to stop all servers"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM
wait
