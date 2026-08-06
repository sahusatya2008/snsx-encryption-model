#!/bin/bash
# SNSX Encryption - Start both frontend and backend servers
echo "Starting SNSX Encryption Engine..."
echo "  Backend:  http://localhost:8444"
echo "  Frontend: http://localhost:3000"
echo ""
cd "$(dirname "$0")" && npm run dev
