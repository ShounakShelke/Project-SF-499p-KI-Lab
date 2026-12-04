#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
SWIFT_BIN_DIR="$BACKEND_DIR/.bin"
SWIFT_BIN="$SWIFT_BIN_DIR/apple_fm_bridge"

echo "=== Astryx KG Research & Multi-Agent Studio ==="

# 1. Compile native Apple FoundationModels bridge on macOS if Swift is available
if [[ "$(uname -s)" == "Darwin" ]] && command -v swiftc >/dev/null 2>&1; then
  if [[ ! -x "$SWIFT_BIN" ]] || [[ "$BACKEND_DIR/swift/apple_fm_bridge.swift" -nt "$SWIFT_BIN" ]]; then
    echo "[1/3] Compiling Apple FoundationModels native bridge..."
    mkdir -p "$SWIFT_BIN_DIR" /tmp/swift_module_cache
    TMPDIR=/tmp swiftc \
      -parse-as-library \
      -module-cache-path /tmp/swift_module_cache \
      -O \
      "$BACKEND_DIR/swift/apple_fm_bridge.swift" \
      -o "$SWIFT_BIN" || echo "Warning: Apple FoundationModels bridge compilation skipped; offline synthesizer remains active."
  fi
fi

# 2. Verify Python venv & Node dependencies
if [[ ! -d "$BACKEND_DIR/.venv" ]]; then
  echo "Error: backend/.venv not found. Run: cd backend && /usr/bin/python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt"
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "Error: frontend/node_modules not found. Run: cd frontend && npm install"
  exit 1
fi

cleanup() {
  echo ""
  echo "Shutting down Astryx KG Research services..."
  [[ -n "${BACKEND_PID:-}" ]] && kill "$BACKEND_PID" 2>/dev/null || true
  [[ -n "${FRONTEND_PID:-}" ]] && kill "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# 3. Start FastAPI backend
echo "[2/3] Starting FastAPI backend on http://localhost:8000 ..."
(
  cd "$BACKEND_DIR"
  source .venv/bin/activate
  exec uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
) &
BACKEND_PID=$!

# 4. Start Vite frontend
echo "[3/3] Starting Vite frontend on http://localhost:5173 ..."
(
  cd "$FRONTEND_DIR"
  exec npm run dev -- --host 127.0.0.1 --port 5173
) &
FRONTEND_PID=$!

echo ""
echo "Ready!"
echo "  Frontend UI : http://localhost:5173"
echo "  Backend API : http://localhost:8000/docs"
echo "Press Ctrl+C to stop both services."
echo ""

wait "$BACKEND_PID" "$FRONTEND_PID"
