"""Samsung Galaxy S23 FE (360×780, DPR 3) Mobile Web Wrapper + PWA verification."""

import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SHOTS = ROOT / "docs" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
TEX_FILE = Path("/Users/shounak17/Downloads/MedLMP/main-2.tex")
BASE_URL = "http://127.0.0.1:4174"


def wait_for_http(url: str, timeout: float = 15.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status < 500:
                    return True
        except Exception:
            time.sleep(0.25)
    return False


def main() -> int:
    env = os.environ.copy()
    env["PATH"] = "/usr/local/bin:/opt/homebrew/bin:" + env.get("PATH", "")

    preview = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", "4174", "--strictPort"],
        cwd=str(ROOT / "frontend"),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        assert wait_for_http(BASE_URL), "Preview failed to start on :4174"

        # 1. Verify PWA manifest & icons exist & are valid
        with urllib.request.urlopen(f"{BASE_URL}/manifest.webmanifest", timeout=3) as r:
            manifest = json.loads(r.read().decode("utf-8"))
        assert manifest["display"] == "standalone"
        assert len(manifest["icons"]) == 3
        for ic in manifest["icons"]:
            ic_path = ic["src"].replace("./", "/")
            with urllib.request.urlopen(f"{BASE_URL}{ic_path}", timeout=3) as ir:
                assert ir.status == 200 and ir.headers.get("Content-Type", "").startswith("image/png")
        with urllib.request.urlopen(f"{BASE_URL}/sw.js", timeout=3) as swr:
            assert swr.status == 200 and "CACHE_NAME" in swr.read().decode("utf-8")

        report = {"pwa_manifest_icons_sw": "PASS"}

        with sync_playwright() as p:
            cached = sorted(
                Path.home().glob("Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell")
            ) + sorted(
                Path.home().glob("Library/Caches/ms-playwright/chromium-*/chrome-*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
            )
            launch_kwargs = {"headless": True}
            if cached:
                launch_kwargs["executable_path"] = str(cached[-1])

            browser = p.chromium.launch(**launch_kwargs)
            # Samsung Galaxy S23 FE exact CSS viewport & DPR
            ctx = browser.new_context(
                viewport={"width": 360, "height": 780},
                device_scale_factor=3,
                is_mobile=True,
                has_touch=True,
                user_agent=(
                    "Mozilla/5.0 (Linux; Android 14; SM-S711B) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
                ),
            )
            page = ctx.new_page()

            # Home Dark (default)
            page.goto(f"{BASE_URL}/#/", wait_until="networkidle")
            page.wait_for_timeout(600)
            assert page.locator("html").get_attribute("data-theme") == "dark"
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"), "S23 FE overflow on Home!"

            # CRITICAL RULE: ZERO download/install app UI button or mention
            body_text = page.inner_text("body").lower()
            for forbidden in ("install app", "download app", "add to home screen"):
                assert forbidden not in body_text, f"Forbidden UI prompt found: {forbidden}"
            report["zero_install_ui_prompt"] = "PASS"

            page.screenshot(path=str(SHOTS / "s23fe_home_dark.png"), full_page=False)
            report["s23fe_home_dark"] = "PASS"

            # Home Light Mode
            page.get_by_label("Toggle Horizon Theme").click()
            page.wait_for_timeout(350)
            assert page.locator("html").get_attribute("data-theme") == "light"
            page.screenshot(path=str(SHOTS / "s23fe_home_light.png"), full_page=False)
            report["s23fe_home_light"] = "PASS"

            # Back to Dark -> Studio tab -> Upload main-2.tex & Run
            page.get_by_label("Toggle Horizon Theme").click()
            page.wait_for_timeout(200)
            page.get_by_role("button", name="Studio", exact=True).click()
            page.wait_for_timeout(300)
            if TEX_FILE.exists():
                page.locator("input[type='file']").first.set_input_files(str(TEX_FILE))
                page.wait_for_timeout(400)
                page.get_by_role("button", name="Run KI-Studio (15 Stages)").click()
                page.wait_for_timeout(2000)
                out = page.get_by_label("Mobile KI-Studio Output").input_value()
                assert len(out) > 500 and "PASS" in page.content()
                report["s23fe_ki_studio_tex"] = f"PASS ({len(out)} chars)"
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"), "S23 FE overflow on Studio!"
            page.screenshot(path=str(SHOTS / "s23fe_studio_dark.png"), full_page=False)

            # KG tab
            page.get_by_role("button", name="KG", exact=True).click()
            page.wait_for_timeout(300)
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"), "S23 FE overflow on KG!"
            page.screenshot(path=str(SHOTS / "s23fe_kg_dark.png"), full_page=False)
            report["s23fe_kg_tab"] = "PASS"

            # More tab
            page.get_by_role("button", name="More", exact=True).click()
            page.wait_for_timeout(250)
            page.screenshot(path=str(SHOTS / "s23fe_more_dark.png"), full_page=False)
            report["s23fe_more_tab"] = "PASS"

            browser.close()

        print("\n=== SAMSUNG S23 FE MOBILE WRAPPER REPORT ===")
        print(json.dumps(report, indent=2))
        return 0
    finally:
        preview.terminate()
        try:
            preview.wait(timeout=3)
        except Exception:
            preview.kill()


if __name__ == "__main__":
    sys.exit(main())
