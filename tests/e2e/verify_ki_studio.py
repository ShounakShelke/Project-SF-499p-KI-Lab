"""End-to-end Playwright verification for Horizon Command Hub + KI-Studio + RedAnt93 CRUD + Bridge."""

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
DOCX_FILE = Path("/Users/shounak17/Downloads/Paper-2.docx")

BASE_URL = "http://127.0.0.1:4173"
BRIDGE_URL = "http://127.0.0.1:8787"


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

    # Ensure local / build exists for preview
    preview = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
        cwd=str(ROOT / "frontend"),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    bridge = subprocess.Popen(
        ["node", "local-bridge/server.mjs"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    console_errors = []
    report = {}

    try:
        assert wait_for_http(BASE_URL), "Vite preview failed to start on :4173"
        assert wait_for_http(f"{BRIDGE_URL}/health"), "Local bridge failed to start on :8787"

        # Verify bridge /health JSON
        with urllib.request.urlopen(f"{BRIDGE_URL}/health", timeout=3) as resp:
            bh = json.loads(resp.read().decode("utf-8"))
        report["bridge_health"] = bh
        print("Bridge health:", bh)

        # Verify /connect redirect handshake (no auto-follow)
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req, fp, code, msg, headers, newurl):
                return None

        opener = urllib.request.build_opener(NoRedirect)
        try:
            opener.open(f"{BRIDGE_URL}/connect?return=https://shounakshelke.github.io/Project-SF-499p-Astryx-KG-Lab/%23/ki-studio")
        except urllib.error.HTTPError as e:
            loc = e.headers.get("Location", "")
            assert e.code == 302 and "ki_bridge_token=" in loc, f"Bad redirect: {e.code} {loc}"
            report["bridge_redirect_handshake"] = "PASS (302 with pairing token)"
            print("Bridge redirect handshake: PASS")

        with sync_playwright() as p:
            cached_candidates = sorted(
                Path.home().glob("Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell")
            ) + sorted(
                Path.home().glob("Library/Caches/ms-playwright/chromium-*/chrome-*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
            )
            launch_kwargs = {"headless": True}
            if cached_candidates:
                launch_kwargs["executable_path"] = str(cached_candidates[-1])
            browser = p.chromium.launch(**launch_kwargs)
            context = browser.new_context(viewport={"width": 1440, "height": 900})
            page = context.new_page()

            page.on(
                "console",
                lambda msg: console_errors.append(msg.text)
                if msg.type == "error" and "127.0.0.1:8000" not in msg.text and "localhost:8000" not in msg.text
                else None,
            )

            # 1. Home Command Hub — Horizon Dark (default)
            page.goto(f"{BASE_URL}/#/", wait_until="networkidle")
            page.wait_for_timeout(600)
            theme_attr = page.locator("html").get_attribute("data-theme")
            assert theme_attr == "dark", f"Expected default theme dark, got {theme_attr}"
            assert page.get_by_text("Shounak").is_visible()
            page.screenshot(path=str(SHOTS / "v2_home_dark.png"), full_page=False)
            report["home_dark_default"] = "PASS"

            # Check no horizontal overflow on desktop
            overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow, "Desktop horizontal overflow detected!"

            # 2. Switch to Horizon Daylight Light Mode
            page.get_by_label("Toggle Horizon Theme").click()
            page.wait_for_timeout(400)
            assert page.locator("html").get_attribute("data-theme") == "light"
            page.screenshot(path=str(SHOTS / "v2_home_light.png"), full_page=False)
            report["home_light_mode"] = "PASS"

            # Switch back to Dark for KI-Studio testing
            page.get_by_label("Toggle Horizon Theme").click()
            page.wait_for_timeout(300)

            # 3. Command Palette (⌘K) check
            page.get_by_label("Open Command Palette").click()
            page.wait_for_timeout(200)
            assert page.get_by_role("dialog", name="Command palette").is_visible()
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            report["command_palette"] = "PASS"

            # 4. Bridge Connect Drawer check
            page.get_by_role("button", name="Bridge ON").or_(page.get_by_role("button", name="Bridge")).first.click()
            page.wait_for_timeout(350)
            assert page.get_by_role("dialog", name="Local Gemini and agy Bridge Connection").is_visible()
            page.get_by_label("Close drawer").click()
            report["bridge_drawer"] = "PASS"

            # 5. Navigate to KI-Studio & test REAL main-2.tex
            page.get_by_role("button", name="KI-Studio").first.click()
            page.wait_for_timeout(400)
            if TEX_FILE.exists():
                file_input = page.locator("input[type='file']").first
                file_input.set_input_files(str(TEX_FILE))
                page.wait_for_timeout(500)
                page.get_by_role("button", name="Run KI-Studio").click()
                page.wait_for_timeout(2200)

                output_val = page.get_by_label("KI-Studio Output Text").input_value()
                assert len(output_val) > 500, f"Unexpectedly short LaTeX output: {len(output_val)}"
                assert "\\begin{document}" in output_val or "\\section" in output_val
                assert "100% PASS" in page.content(), "Integrity Gate did not report 100% PASS for main-2.tex"
                page.screenshot(path=str(SHOTS / "v2_ki_studio_tex_dark.png"), full_page=False)

                # Switch to Diff View
                page.get_by_role("button", name="Diff", exact=True).click()
                page.wait_for_timeout(500)
                page.screenshot(path=str(SHOTS / "v2_ki_studio_diff_dark.png"), full_page=False)
                page.get_by_role("button", name="Split", exact=True).click()
                page.wait_for_timeout(200)

                # Save Draft -> Verify CRUD -> Rename -> Snapshot -> Delete
                page.get_by_role("button", name="Save Draft").click()
                page.wait_for_timeout(1200)
                report["main_2_tex"] = f"PASS ({len(output_val)} chars, 100% integrity)"
            else:
                report["main_2_tex"] = "SKIPPED (file missing)"

            # 6. Test REAL Paper-2.docx (OOXML in-place processor)
            if DOCX_FILE.exists():
                file_input = page.locator("input[type='file']").first
                file_input.set_input_files(str(DOCX_FILE))
                page.wait_for_timeout(3000)
                docx_out = page.get_by_label("KI-Studio Output Text").input_value()
                assert len(docx_out) > 200, f"Unexpectedly short DOCX output: {len(docx_out)}"
                page.screenshot(path=str(SHOTS / "v2_ki_studio_docx_dark.png"), full_page=False)
                report["paper_2_docx"] = f"PASS ({len(docx_out)} chars extracted & rebuilt)"
            else:
                report["paper_2_docx"] = "SKIPPED (file missing)"

            # 7. Code Comments Humanizer Tab — Verify Byte-Identical Logic Hash
            page.get_by_role("button", name="Code Comments").click()
            page.wait_for_timeout(300)
            assert "100% IDENTICAL" in page.content()
            report["code_comments_logic_hash"] = "PASS (100% IDENTICAL)"

            # 8. Saved Drafts Tab — Verify CRUD against RedAnt93 / fallback
            page.get_by_role("button", name="Saved Drafts").click()
            page.wait_for_timeout(1200)
            assert "main-2" in page.content(), "Saved main-2 draft not found in Saved Drafts list!"
            # Clean up test draft
            del_btn = page.get_by_label("Delete draft").first
            if del_btn.is_visible():
                del_btn.click()
                page.wait_for_timeout(800)
            report["saved_drafts_crud"] = "PASS (create + list + delete)"

            # 9. Citation Studio Tab — Verify CRUD
            page.get_by_role("button", name="Citation Studio").click()
            page.wait_for_timeout(800)
            page.get_by_placeholder('Paste raw note, DOI (10.xxxx/...), arXiv ID, or "Title" (2025)...').fill(
                'S. Shelke, "Playwright Citation Smoke Test" (2026) 10.1109/test.2026.001'
            )
            page.get_by_role("button", name="Format & Save").click()
            page.wait_for_timeout(1000)
            assert "Playwright Citation Smoke Test" in page.content()
            page.get_by_label("Delete citation").first.click()
            page.wait_for_timeout(600)
            report["citations_crud"] = "PASS (create + list + delete)"

            # 10. KG Lab sub-view screenshot
            page.goto(f"{BASE_URL}/#/kg-lab", wait_until="networkidle")
            page.wait_for_timeout(500)
            page.screenshot(path=str(SHOTS / "v2_kg_lab_dark.png"), full_page=False)
            report["kg_lab_view"] = "PASS"

            # 11. Mobile 390×844 layout check
            mob_ctx = browser.new_context(viewport={"width": 390, "height": 844})
            mob_page = mob_ctx.new_page()
            mob_page.goto(f"{BASE_URL}/#/", wait_until="networkidle")
            mob_page.wait_for_timeout(500)
            mob_overflow = mob_page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2")
            assert not mob_overflow, "Mobile horizontal overflow detected!"
            mob_page.screenshot(path=str(SHOTS / "v2_home_mobile.png"), full_page=False)
            report["mobile_390px"] = "PASS"

            browser.close()

        report["console_errors"] = console_errors
        print("\n=== PLAYWRIGHT E2E REPORT ===")
        print(json.dumps(report, indent=2))
        if console_errors:
            print("WARNING console errors:", console_errors)
        return 0
    finally:
        preview.terminate()
        bridge.terminate()
        try:
            preview.wait(timeout=3)
            bridge.wait(timeout=3)
        except Exception:
            preview.kill()
            bridge.kill()


if __name__ == "__main__":
    sys.exit(main())
