#!/bin/bash
set -e

echo "╔══════════════════════════════════════════════╗"
echo "║      SNSX Encryption - Deployment System     ║"
echo "╚══════════════════════════════════════════════╝"

ENV=${1:-production}
TAG=${2:-latest}

echo "Environment: $ENV"
echo "Tag: $TAG"

echo "[1/4] Building Docker images..."
docker build -t snsx-backend:$TAG -f docker/Dockerfile.backend .
docker build -t snsx-frontend:$TAG -f docker/Dockerfile.frontend .

echo "[2/4] Running database migrations..."
docker-compose up -d snsx-postgres
sleep 5
docker exec snsx-database psql -U snsx -d snsx_vault -f /docker-entrypoint-initdb.d/001_initial.sql

echo "[3/4] Starting services..."
docker-compose up -d

echo "[4/4] Verifying deployment..."
sleep 3
curl -s http://localhost:8444/api/health | python3 -m json.tool || echo "  -> Health check pending..."

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║     SNSX Deployment Complete v1.0.0          ║"
echo "║  Frontend: https://localhost:3000             ║"
echo "║  API:      https://localhost:8444             ║"
echo "╚══════════════════════════════════════════════╝"
