#!/usr/bin/env python3
"""
Astryx KG Research & Multi-Agent Studio — Single-File Project Launcher
Works directly with macOS Python 3.9+ (/usr/bin/python3).

Usage:
  python3 run.py              # Prepare deps if needed, launch Backend (:8000) & Frontend (:5173)
  python3 run.py --no-browser # Launch both servers without opening a browser tab
  python3 run.py --check      # Run backend Ruff/Pytest + frontend TypeScript/Vite build checks
"""

from __future__ import annotations

import argparse
import os
import platform
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path
from typing import List, Optional


ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
FRONTEND_DIR = ROOT_DIR / "frontend"
VENV_DIR = BACKEND_DIR / ".venv"
VENV_PYTHON = VENV_DIR / "bin" / "python"
VENV_PIP = VENV_DIR / "bin" / "pip"
SWIFT_SRC = BACKEND_DIR / "swift" / "apple_fm_bridge.swift"
SWIFT_BIN = BACKEND_DIR / ".bin" / "apple_fm_bridge"


def _augmented_env() -> dict:
    env = os.environ.copy()
    extra_paths = ["/opt/homebrew/bin", "/usr/local/bin", str(VENV_DIR / "bin")]
    current = env.get("PATH", "")
    env["PATH"] = ":".join(extra_paths + ([current] if current else []))
    return env


def _run(cmd: List[str], cwd: Optional[Path] = None, env: Optional[dict] = None) -> int:
    print(f"→ Running: {' '.join(cmd)}")
    proc = subprocess.run(cmd, cwd=str(cwd) if cwd else None, env=env or _augmented_env())
    return proc.returncode


def ensure_swift_bridge(env: dict) -> None:
    if platform.system() != "Darwin" or not shutil.which("swiftc", path=env["PATH"]):
        return
    needs_build = (
        not SWIFT_BIN.exists()
        or SWIFT_SRC.stat().st_mtime > SWIFT_BIN.stat().st_mtime
    )
    if needs_build and SWIFT_SRC.exists():
        print("[1/4] Compiling native Apple FoundationModels bridge...")
        SWIFT_BIN.parent.mkdir(parents=True, exist_ok=True)
        cache_dir = Path("/tmp/swift_module_cache")
        cache_dir.mkdir(parents=True, exist_ok=True)
        swift_env = dict(env)
        swift_env["TMPDIR"] = "/tmp"
        rc = _run(
            [
                "swiftc",
                "-parse-as-library",
                "-module-cache-path",
                str(cache_dir),
                "-O",
                str(SWIFT_SRC),
                "-o",
                str(SWIFT_BIN),
            ],
            env=swift_env,
        )
        if rc != 0:
            print("Warning: Apple FoundationModels bridge compilation failed; offline synthesizer remains active.")


def ensure_backend_venv(env: dict) -> None:
    if not VENV_PYTHON.exists():
        print("[2/4] Creating Python virtual environment in backend/.venv ...")
        rc = _run([sys.executable, "-m", "venv", str(VENV_DIR)], cwd=BACKEND_DIR, env=env)
        if rc != 0:
            sys.exit(rc)
        _run([str(VENV_PIP), "install", "--upgrade", "pip"], cwd=BACKEND_DIR, env=env)
        rc = _run([str(VENV_PIP), "install", "-r", "requirements.txt"], cwd=BACKEND_DIR, env=env)
        if rc != 0:
            sys.exit(rc)


def ensure_frontend_deps(env: dict) -> None:
    npm_bin = shutil.which("npm", path=env["PATH"])
    if not npm_bin:
        print("Error: 'npm' not found on PATH. Please install Node.js 20+.")
        sys.exit(1)
    if not (FRONTEND_DIR / "node_modules").exists():
        print("[3/4] Installing frontend dependencies...")
        rc = _run([npm_bin, "install"], cwd=FRONTEND_DIR, env=env)
        if rc != 0:
            sys.exit(rc)


def wait_for_http(url: str, timeout_s: float = 20.0) -> bool:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=4.0) as resp:
                if resp.status < 500:
                    return True
        except (urllib.error.URLError, TimeoutError, socket.timeout, ConnectionError, OSError):
            time.sleep(0.4)
    return False


def run_checks(env: dict) -> int:
    ensure_swift_bridge(env)
    ensure_backend_venv(env)
    ensure_frontend_deps(env)

    print("\n=== Running Backend Lint & Pytest ===")
    rc = _run([str(VENV_DIR / "bin" / "ruff"), "check", "app", "tests"], cwd=BACKEND_DIR, env=env)
    if rc != 0:
        return rc
    rc = _run([str(VENV_DIR / "bin" / "pytest"), "-v"], cwd=BACKEND_DIR, env=env)
    if rc != 0:
        return rc

    print("\n=== Running Frontend TypeScript & Vite Build ===")
    npx_bin = shutil.which("npx", path=env["PATH"]) or "npx"
    npm_bin = shutil.which("npm", path=env["PATH"]) or "npm"
    rc = _run([npx_bin, "tsc", "--noEmit"], cwd=FRONTEND_DIR, env=env)
    if rc != 0:
        return rc
    rc = _run([npm_bin, "run", "build"], cwd=FRONTEND_DIR, env=env)
    return rc


def free_port(port: int) -> None:
    """Terminate any stale process listening on a local dev port."""
    lsof_bin = shutil.which("lsof") or "/usr/sbin/lsof"
    if not Path(lsof_bin).exists():
        return
    out = subprocess.run(
        [lsof_bin, "-ti", f":{port}"],
        capture_output=True,
        text=True,
    )
    pids = [p.strip() for p in out.stdout.splitlines() if p.strip().isdigit()]
    for pid_str in pids:
        try:
            os.kill(int(pid_str), signal.SIGTERM)
        except OSError:
            pass
    if pids:
        time.sleep(0.5)


def launch_all(open_browser: bool) -> int:
    env = _augmented_env()
    print("=== Astryx KG Research & Multi-Agent Studio ===")
    ensure_swift_bridge(env)
    ensure_backend_venv(env)
    ensure_frontend_deps(env)

    free_port(8000)
    free_port(5173)

    npm_bin = shutil.which("npm", path=env["PATH"]) or "npm"
    print("[4/4] Starting FastAPI (:8000) and Vite (:5173)...")

    backend_proc = subprocess.Popen(
        [
            str(VENV_PYTHON),
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
            "--reload",
            "--reload-dir",
            "app",
        ],
        cwd=str(BACKEND_DIR),
        env=env,
    )
    frontend_proc = subprocess.Popen(
        [npm_bin, "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173"],
        cwd=str(FRONTEND_DIR),
        env=env,
    )

    def shutdown(*_args: object) -> None:
        print("\nShutting down Astryx KG Research services...")
        for proc in (frontend_proc, backend_proc):
            if proc.poll() is None:
                proc.terminate()
        for proc in (frontend_proc, backend_proc):
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        backend_ok = wait_for_http("http://127.0.0.1:8000/api/health", timeout_s=20.0)
        frontend_ok = wait_for_http("http://127.0.0.1:5173/", timeout_s=20.0)

        print("")
        print(f"  Backend API : http://127.0.0.1:8000/docs  ({'READY' if backend_ok else 'STARTING'})")
        print(f"  Frontend UI : http://127.0.0.1:5173       ({'READY' if frontend_ok else 'STARTING'})")
        print("  Press Ctrl+C to stop both services.")
        print("")

        if open_browser and frontend_ok:
            webbrowser.open("http://127.0.0.1:5173")

        while backend_proc.poll() is None and frontend_proc.poll() is None:
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        shutdown()
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Single-file launcher for Astryx KG Research Studio.")
    parser.add_argument("--check", action="store_true", help="Run backend & frontend verification checks and exit.")
    parser.add_argument("--no-browser", action="store_true", help="Do not automatically open the browser tab.")
    args = parser.parse_args()

    if args.check:
        return run_checks(_augmented_env())
    return launch_all(open_browser=not args.no_browser)


if __name__ == "__main__":
    raise SystemExit(main())
