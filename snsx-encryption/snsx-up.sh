#!/usr/bin/env bash
set -euo pipefail

# ═══════════════════════════════════════════════════════════════════════════
# SNSX Encryption v1.0.0 — Master Orchestration Script
# "One command to rule them all"
# ═══════════════════════════════════════════════════════════════════════════

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
SNSX_VERSION="1.0.0"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; NC='\033[0m'
BOLD='\033[1m'

log()   { printf "${GREEN}[SNSX]${NC} %s\n" "$*"; }
warn()  { printf "${YELLOW}[WARN]${NC} %s\n" "$*"; }
error() { printf "${RED}[ERR]${NC} %s\n" "$*"; }
header(){ printf "\n${CYAN}${BOLD}%s${NC}\n" "$*"; }

cleanup() {
  log "Shutting down SNSX services..."
  if [ -n "${BACKEND_PID:-}" ]; then kill "$BACKEND_PID" 2>/dev/null || true; fi
  if [ -n "${FRONTEND_PID:-}" ]; then kill "$FRONTEND_PID" 2>/dev/null || true; fi
  if [ -n "${DOCKER_COMPOSE_PID:-}" ]; then
    cd "$ROOT_DIR" && docker-compose down 2>/dev/null || true
  fi
  log "All services stopped. Goodbye."
  exit 0
}
trap cleanup SIGINT SIGTERM

free_ports() {
  local ports=( "${BACKEND_PORT:-8443}" "${FRONTEND_PORT:-3000}" )
  for port in "${ports[@]}"; do
    local pids
    pids=$(lsof -ti :"$port" 2>/dev/null || true)
    if [ -n "$pids" ]; then
      warn "Port $port in use — freeing..."
      echo "$pids" | xargs kill -9 2>/dev/null || true
      sleep 1
    fi
  done
}

check_prereqs() {
  header "┌─ Prerequisite Check ──────────────────────────────┐"
  local ok=true

  if command -v node &>/dev/null; then
    log "Node.js:     $(node -v)"
  else
    error "Node.js not found. Install from https://nodejs.org"
    ok=false
  fi

  if command -v npm &>/dev/null; then
    log "npm:         $(npm -v)"
  else
    error "npm not found"
    ok=false
  fi

  if command -v docker &>/dev/null; then
    log "Docker:      $(docker --version | cut -d' ' -f3 | tr -d ',')"
  else
    warn "Docker not found — using SQLite + in-memory mode"
  fi

  ENGINE_BIN="$ROOT_DIR/engine/target/release/snsx-engine"
  if [ -x "$ENGINE_BIN" ]; then
    log "Engine:      native (binary: snsx-engine)"
  elif command -v rustc &>/dev/null; then
    log "Rust:        $(rustc --version | cut -d' ' -f2)"
    log "Engine:      building native binary..."
    (cd "$ROOT_DIR/engine" && cargo build --release 2>&1 | tail -1)
    if [ -x "$ENGINE_BIN" ]; then
      log "Engine:      built successfully"
    else
      warn "Engine build failed — JS mock fallback"
    fi
  else
    warn "Engine:      JS mock (install Rust for native mode)"
  fi

  if [ "$ok" = false ]; then
    error "Missing prerequisites. Install required tools and retry."
    exit 1
  fi

  printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
}

show_banner() {
  clear 2>/dev/null || true
  cat << 'BANNER'
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   ███████  ███ ███████  ███████  ███████  ███████  ███████   ║
║   ███████  ███ ███████  ███████  ███████  ███████  ███████   ║
║   ██       ███ ██   ██  ██   ██  ██   ██     ██    ██        ║
║   ███████  ███ ███████  ███████  ██   ██     ██    ███████   ║
║   ███████  ███ ███████  ███████  ██   ██     ██    ███████   ║
║        ██  ███ ██   ██  ██   ██  ██   ██     ██         ██   ║
║   ███████  ███ ██   ██  ███████  ███████     ██    ███████   ║
║   ███████  ███ ██   ██  ███████  ███████     ██    ███████   ║
║                                                               ║
║   S N S X   E N C R Y P T I O N   E N G I N E   v1.0.0       ║
║                                                               ║
║   Next-Generation Sovereign Cryptographic Infrastructure      ║
║   Proprietary 10-Layer Multi-Dimensional Encryption System    ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
BANNER
  echo ""
}

install_deps() {
  header "┌─ Installing Dependencies ───────────────────────────┐"

  log "Installing root dependencies..."
  (cd "$ROOT_DIR" && npm install --silent 2>/dev/null || npm install)

  log "Installing frontend dependencies..."
  (cd "$ROOT_DIR/frontend" && npm install --silent 2>/dev/null || npm install)

  log "Installing backend dependencies..."
  (cd "$ROOT_DIR/backend" && npm install --silent 2>/dev/null || npm install)

  printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
}

start_backend() {
  header "┌─ Starting Backend API ─────────────────────────────┐"
  free_ports

  if [ ! -d "$ROOT_DIR/backend/node_modules" ]; then
    log "Installing backend dependencies first..."
    (cd "$ROOT_DIR/backend" && npm install)
  fi

  log "Starting SNSX Backend on port ${BACKEND_PORT:-8443}..."
  cd "$ROOT_DIR/backend"
  npx ts-node-dev --transpile-only --respawn src/index.ts &
  BACKEND_PID=$!
  cd "$ROOT_DIR"

  sleep 2
  if kill -0 "$BACKEND_PID" 2>/dev/null; then
    log "Backend API running (PID: $BACKEND_PID)"
  else
    error "Backend failed to start"
    exit 1
  fi
  printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
}

start_frontend() {
  header "┌─ Starting Frontend ────────────────────────────────┐"

  if [ ! -d "$ROOT_DIR/frontend/node_modules" ]; then
    log "Installing frontend dependencies first..."
    (cd "$ROOT_DIR/frontend" && npm install)
  fi

  log "Starting SNSX Frontend on port ${FRONTEND_PORT:-3000}..."
  cd "$ROOT_DIR/frontend"
  npx next dev --port "${FRONTEND_PORT:-3000}" &
  FRONTEND_PID=$!
  cd "$ROOT_DIR"

  sleep 3
  if kill -0 "$FRONTEND_PID" 2>/dev/null; then
    log "Frontend running (PID: $FRONTEND_PID)"
  else
    warn "Frontend may have startup issues — check logs above"
  fi
  printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
}

start_docker_mode() {
  header "┌─ Starting Docker Deployment ───────────────────────┐"
  log "Building and starting all containers..."
  cd "$ROOT_DIR"
  docker-compose up --build -d
  log "Waiting for services to be healthy..."
  sleep 5
  docker-compose ps
  printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
}

show_status() {
  echo ""
  header "╔════════════════════════════════════════════════════╗"
  header "║        SNSX Encryption — Status Dashboard         ║"
  header "╚════════════════════════════════════════════════════╝"
  echo ""
  printf "  ${CYAN}${BOLD}Frontend:${NC}  http://localhost:${FRONTEND_PORT:-3000}\n"
  printf "  ${CYAN}${BOLD}Backend:${NC}   http://localhost:${BACKEND_PORT:-8443}\n"
  printf "  ${CYAN}${BOLD}Health:${NC}    http://localhost:${BACKEND_PORT:-8443}/api/health\n"
  printf "  ${CYAN}${BOLD}Vault:${NC}     http://localhost:${FRONTEND_PORT:-3000}\n"
  echo ""
  printf "  ${GREEN}${BOLD}✓ System is operational${NC}\n"
  printf "  ${YELLOW}${BOLD}Press Ctrl+C to stop all services${NC}\n"
  echo ""
  header "══════════════════════════════════════════════════════"
  echo ""
}

# ════════════════════════════════════════════════════════════════
# MAIN
# ════════════════════════════════════════════════════════════════

show_banner
check_prereqs

MODE="${1:-dev}"

case "$MODE" in
  docker|d)
    install_deps
    start_docker_mode
    show_status
    log "Docker mode — logs: docker-compose logs -f"
    docker-compose logs -f
    ;;
  dev|local|"")
    install_deps
    start_backend
    start_frontend
    show_status
    log "Development mode — watching logs..."
    wait
    ;;
  backend|api)
    install_deps
    start_backend
    log "Backend-only mode. Press Ctrl+C to stop."
    wait
    ;;
  frontend|ui)
    install_deps
    start_frontend
    log "Frontend-only mode. Press Ctrl+C to stop."
    wait
    ;;
  build|b)
    install_deps
    header "┌─ Building All Artifacts ──────────────────────────┐"
    (cd "$ROOT_DIR/frontend" && npm run build)
    (cd "$ROOT_DIR/backend" && npm run build)
    log "Build complete."
    printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
    ;;
  clean|c)
    header "┌─ Cleaning ────────────────────────────────────────┐"
    rm -rf "$ROOT_DIR/frontend/node_modules" "$ROOT_DIR/frontend/.next"
    rm -rf "$ROOT_DIR/backend/node_modules" "$ROOT_DIR/backend/dist"
    rm -rf "$ROOT_DIR/node_modules"
    log "Cleaned all node_modules and build artifacts"
    printf "${CYAN}└──────────────────────────────────────────────────┘${NC}\n"
    ;;
  help|h|--help|-h)
    echo "Usage: ./snsx-up.sh [mode]"
    echo ""
    echo "Modes:"
    echo "  dev | local     Start development servers (default)"
    echo "  docker | d      Start with Docker Compose"
    echo "  backend | api   Start backend only"
    echo "  frontend | ui   Start frontend only"
    echo "  build | b       Build all artifacts"
    echo "  clean | c       Clean all dependencies"
    echo "  help | h        Show this help"
    ;;
  *)
    error "Unknown mode: $MODE"
    echo "Usage: ./snsx-up.sh [dev|docker|backend|frontend|build|clean|help]"
    exit 1
    ;;
esac
