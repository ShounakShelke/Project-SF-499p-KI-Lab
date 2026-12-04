from __future__ import annotations

import asyncio
from typing import List, Tuple
from urllib.parse import quote_plus

from app.academic.open_apis import _slugify_id
from app.schemas import AcademicSourcesConfig, PaperMetadata


async def deep_scrape_closed_sources(
    query: str,
    sources: AcademicSourcesConfig,
) -> Tuple[List[PaperMetadata], List[str]]:
    """
    On-demand Playwright headless scraper for Google Scholar, ResearchGate, JSTOR, and Consensus.
    Runs ONLY when explicitly toggled by the user. Respects polite delays and stops cleanly
    if a site presents a CAPTCHA or anti-bot gate (never attempts to bypass).
    """
    try:
        from playwright.async_api import async_playwright
    except Exception as exc:
        return [], [f"Playwright not available: {exc}"]

    delay = max(1.0, float(sources.scrape_delay_seconds))
    targets: List[Tuple[str, str, str]] = []
    if sources.deep_scrape_scholar:
        targets.append(
            ("google_scholar", f"https://scholar.google.com/scholar?q={quote_plus(query)}", "h3.gs_rt")
        )
    if sources.deep_scrape_consensus:
        targets.append(
            ("consensus", f"https://consensus.app/results/?q={quote_plus(query)}", "h2, h3")
        )
    if sources.deep_scrape_researchgate:
        targets.append(
            ("researchgate", f"https://www.researchgate.net/search/publication?q={quote_plus(query)}", "a")
        )
    if sources.deep_scrape_jstor:
        targets.append(
            ("jstor", f"https://www.jstor.org/action/doBasicSearch?Query={quote_plus(query)}", "h3, .title")
        )

    if not targets:
        return [], []

    scraped: List[PaperMetadata] = []
    warnings: List[str] = []

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            context = await browser.new_context(
                user_agent=(
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
                )
            )
            page = await context.new_page()

            for source_name, url, selector in targets:
                try:
                    await page.goto(url, wait_until="domcontentloaded", timeout=12000)
                    await asyncio.sleep(delay)
                    body_text = (await page.inner_text("body"))[:2000].lower()
                    if any(
                        marker in body_text
                        for marker in ("captcha", "verify you are human", "unusual traffic", "cloudflare")
                    ):
                        warnings.append(
                            f"{source_name}: skipped cleanly due to anti-bot / CAPTCHA gate."
                        )
                        continue

                    elements = await page.locator(selector).all_inner_texts()
                    count = 0
                    for txt in elements:
                        clean = " ".join(txt.split()).strip()
                        if len(clean) < 18 or len(clean) > 220:
                            continue
                        scraped.append(
                            PaperMetadata(
                                id=_slugify_id(f"{source_name}_{clean[:40]}"),
                                title=clean,
                                venue=source_name.replace("_", " ").title(),
                                source=source_name,
                                url=url,
                            )
                        )
                        count += 1
                        if count >= 3:
                            break
                except Exception as exc:
                    warnings.append(f"{source_name}: skipped ({exc})")

            await browser.close()
    except Exception as exc:
        warnings.append(f"Deep scrape browser launch skipped: {exc}")

    return scraped, warnings
