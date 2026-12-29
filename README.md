# Project-SF-499p-KI-Lab

![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-5--Agent-1D4C72)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![StyleX](https://img.shields.io/badge/StyleX-0.11-000000)
![KI-Studio](https://img.shields.io/badge/KI--Studio-15--Stage%20Hybrid-F4CE9F?labelColor=0D1D2C)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20RLS-3ECF8E?logo=supabase&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Deployed-222222?logo=github)
![License](https://img.shields.io/badge/License-MIT-E5CE9A)

An atmospheric academic research, knowledge-graph verification, and document-refinement suite uniting:
- **Horizon Command Hub** — Default **Horizon Dark** gradient workspace (with matched **Horizon Daylight Light** toggle), slim frosted left icon rail, dynamic greeting, smart omnibar, 5 live glass Bento widgets, `⌘K` Command Palette, and recent-runs timeline strip.
- **KG Research Lab** — 5-agent **LangGraph + NetworkX + FastAPI** literature discovery, dual interactive Knowledge Graph viewer (**Cytoscape + Force-Graph 2D**), graph-grounded Copilot chat with immutable provenance trace IDs, reproducibility audit checklists, Pytest + Jupyter bundle exports, and Google Workspace (Drive / Docs / Sheets) exports.
- **KI-Studio** — Maximized **15-Stage Hybrid Document & Code Refinement Engine** that runs 100% offline in browser RAM (**Pure Deterministic Zero-AI Mode**) or connects optionally to **Gemini** (Google OAuth 2.0, local `gcloud` ADC, Apple On-Device `FoundationModels`, or direct key) and **Antigravity (`agy`)** via a secure loopback bridge (`127.0.0.1:8787`).
- **Dual Persistence & Cloud Sync** — Local **SQLite** (`backend/data/history.db`) paired with namespaced **Supabase Postgres** tables inside `Project RedAnt93` (`sf499p_*` and `ki_studio_*`) with full CRUD across sessions, drafts, revision snapshots, citations, and custom presets.

---

## System Architecture

```mermaid
flowchart LR
  subgraph FE["Frontend · React 19 + Vite 6 + StyleX"]
    HOME["Horizon Command Hub (/#/ )"]
    KG_UI["KG Research Lab (/#/kg-lab)"]
    KI_UI["KI-Studio 15-Stage (/#/ki-studio)"]
    CODE_UI["Code Comment Engine (/#/code)"]
    CITE_UI["Citation Studio (/#/citations)"]
    HIST["Session & Draft History (/#/history)"]
    SET["4-Tab Settings & OAuth (/#/settings)"]
  end

  subgraph BRIDGE["Local Loopback Bridge (:8787)"]
    LB["local-bridge/server.mjs (/health, /connect, /api/gemini, /api/agy)"]
    AGY["Local Antigravity (`agy`) CLI"]
  end

  subgraph BE["Backend · FastAPI + LangGraph (:8000)"]
    API["REST + SSE Streaming + PNA CORS"]
    LG["5-Agent LangGraph Pipeline"]
    KG["NetworkX DiGraph + Provenance Tracer"]
    SQL["SQLite Store (history.db)"]
  end

  subgraph DB["Cloud Sync · Supabase Postgres"]
    SB["Project RedAnt93 (sf499p_* & ki_studio_* RLS tables)"]
  end

  subgraph LLM["Auth & Inference Cascade"]
    T1["1. Browser Google OAuth 2.0 -> Gemini 4"]
    T2["2. Local gcloud ADC -> Gemini 4"]
    T3["3. Apple FoundationModels (Swift Bridge)"]
    T4["4. Grounded Offline Synthesizer"]
  end

  HOME --> KG_UI & KI_UI & CODE_UI & CITE_UI
  KI_UI -->|"HTTPS -> Loopback"| LB
  LB --> AGY
  LB --> API
  KG_UI -->|"REST / SSE + Bearer"| API
  API --> LG --> KG
  API --> SQL
  KI_UI -->|"Direct Publishable Key + RLS"| SB
  API --> T1
  T1 -.-> T2 -.-> T3 -.-> T4
```

---

## Visual Tour & Screenshot Guide

### Current Release — Horizon Command Hub & KI-Studio (`v2`)

#### 1. Horizon Command Hub — Dark Mode (Default)
![Horizon Command Hub Dark](docs/screenshots/v2_home_dark.png)
- **What it shows:** The new default **Horizon Dark** entry screen inspired by an atmospheric zenith-black → midnight navy → steel sky → warm horizon peach gradient.
- **Key elements:** Slim frosted vertical left icon rail (`Home`, `KG Lab`, `KI-Studio`, `Code`, `Citations`, `History`, `Settings`), top-right utility cluster (`Bridge ON` status pill, `⌘K` Command Palette, `Light` theme toggle), time-of-day greeting, unified smart omnibar (routes topics to KG Lab and pasted prose or dropped `.tex`/`.docx`/`.zip` files directly to KI-Studio), **5 live glass Bento widgets** (5-agent Pipeline checklist, KG Pulse with glowing node constellation, animated vertical liquid Shield gauge, KI Modes toggles, circular Score dial), and an expandable bottom timeline strip synced with saved runs.

#### 2. Horizon Command Hub — Matched Daylight Light Mode
![Horizon Command Hub Light](docs/screenshots/v2_home_light.png)
- **What it shows:** One-click switch to **Horizon Daylight Light** using the same sky-blue and warm horizon-sand color story on crisp porcelain paper (`#F6F5F1`).
- **Key elements:** High-contrast `#0E1A26` display typography, frosted translucent glass cards with crisp subtle borders, matching liquid Shield meter, and warm amber/steel-blue accents for comfortable daytime reading.

#### 3. KI-Studio Document Processor — Real LaTeX Manuscript (`main-2.tex`)
![KI-Studio LaTeX Dark](docs/screenshots/v2_ki_studio_tex_dark.png)
- **What it shows:** Maximized **KI-Studio** processing a real `51,445`-char IEEE LaTeX paper (`main-2.tex`) in **Pure Deterministic Mode** (100% browser RAM, zero retention).
- **Key elements:** Sub-tab strip (`Document Studio`, `Code Comments`, `Bulk ZIP`, `Citation Studio`, `15-Stage Inspector`, `Saved Drafts`), format & register selectors, intensity slider, **6-card live telemetry strip** (`Human Index`, `Burstiness (σ/μ)`, `Lexical TTR`, `Tokens Locked: 711`, `Watermarks Purged: 1`, `Integrity Gate: 100% PASS`), split-pane input/output editors, and one-click `Copy`, `Save Draft` (to `Project RedAnt93` / SQLite), and `Export .tex`.

#### 4. KI-Studio Word-Level Diff View
![KI-Studio Diff Dark](docs/screenshots/v2_ki_studio_diff_dark.png)
- **What it shows:** Switching the view mode pill from `Split` to `Diff` opens a full-width, word-level comparison view across the processed manuscript.
- **Key elements:** Confirms every LaTeX preamble directive, equation, macro, `\cite{}`, `\ref{}`, and numeric literal stays untouched verbatim while highlighting prose refinements inline.

#### 5. KI-Studio In-Place OOXML Word Processor (`Paper-2.docx`)
![KI-Studio DOCX Dark](docs/screenshots/v2_ki_studio_docx_dark.png)
- **What it shows:** Uploading a full Word manuscript (`Paper-2.docx`) triggers the browser-native `jszip` + `DOMParser` **OOXML run-level engine** without leaving RAM.
- **Key elements:** Processes `word/document.xml` paragraphs in place (excluding nested `<w:p>` duplication), locks `1,632` protected spans (numbers, dates, DOIs, URLs), scrubs hidden `docProps/` generator markers, keeps styles/fonts/tables/headers intact, displays `100% PASS` on the Integrity Gate, and enables one-click `.docx` export.

#### 6. KG Research Lab Restyled in Horizon Dark
![KG Research Lab Horizon Dark](docs/screenshots/v2_kg_lab_dark.png)
- **What it shows:** Navigating to `KG Lab` preserves the complete existing SF-499p multi-agent research workspace, now seamlessly unified with the Horizon icon rail, offset `FloatingTopBar`, Horizon sky-blue/sand Bento cards, and glassmorphic **Graph-Grounded Chat** sidebar.
- **Key elements:** Research query command bar, Seed Survey PDF uploader, Auto-Find Top Survey, Deep Scrape toggle, 4 KPI snapshot cards, 5-agent Process Blueprint, and the connected NetworkX Knowledge Graph canvas below.

#### 7. Responsive Mobile Web Wrapper — Samsung Galaxy S23 FE (`360×780`, DPR 3)
![Mobile Horizon Hub](docs/screenshots/v2_home_mobile.png)
- **What it shows:** Dedicated custom mobile web wrapper (`MobileAppWrapper.tsx` + `mobile.css`) auto-activated on phone screens (`≤600px`) or via `/#/mobile`, tuned for **Samsung Galaxy S23 FE (`360×780`)** AMOLED displays, punch-hole safe areas, and one-handed One UI navigation with zero horizontal overflow.
- **Mobile Standalone Wrapper (Browser-Native):** Backed by `manifest.webmanifest`, offline-first Service Worker (`sw.js`), and Horizon-themed `192×192`, `512×512`, and maskable `512×512` PNG icons so mobile browsers support standalone launch natively with **zero in-app install/download UI clutter**.

| S23 FE Home (Dark) | S23 FE Home (Light) | S23 FE KI-Studio (`main-2.tex`) | S23 FE KG Lab | S23 FE Tools & Sync |
| :---: | :---: | :---: | :---: | :---: |
| ![S23 FE Home Dark](docs/screenshots/s23fe_home_dark.png) | ![S23 FE Home Light](docs/screenshots/s23fe_home_light.png) | ![S23 FE Studio Dark](docs/screenshots/s23fe_studio_dark.png) | ![S23 FE KG Dark](docs/screenshots/s23fe_kg_dark.png) | ![S23 FE More Dark](docs/screenshots/s23fe_more_dark.png) |

---

### Previous Release — Core KG Research Lab (`v1` Editorial Views)

#### 8. Classic Editorial Light Mode Workspace (Full Pipeline Run)
![Classic Light Workspace](docs/screenshots/ui_light_workspace.png)
- **What it shows:** Complete end-to-end 5-agent LangGraph research synthesis run displaying the `18`-node / `20`-edge **Cytoscape** Knowledge Graph, Agent 03 synthesized literature review with clickable `[PaperID]` provenance chips, Agent 04 Datasets & Training Matrix table, and Agent 05 Reproducibility Audit checklist + executable `test_reproducibility.py` suite.

#### 9. Classic Dark Mode — Tabular KG View & Node-Scoped Chat
![Classic Dark Workspace](docs/screenshots/ui_dark_workspace.png)
- **What it shows:** Switching the Knowledge Graph card from **Graph View** to **Tabular View** exposes a searchable, sortable inventory of all `18` nodes and `20` edges with trace counts. On the right, **Graph-Grounded Chat** is scoped directly to a selected anchor survey node (`survey_knowledge_graph_grou_2025`), answering questions with inline `[NodeID]` citations and immutable `tr_...` trace stamps.

#### 10. Slide-Over Provenance Trace Drawer
![Trace Drawer](docs/screenshots/ui_trace_drawer.png)
- **What it shows:** Clicking any graph node, edge, or `[PaperID]` chip opens the slide-over **Provenance Trace Drawer**, revealing node metadata, venue/year, linked graph relationships, immutable agent trace history, and an **Ask Gemini About This Node** button that scopes the chat copilot.

#### 11. Live Academic Papers Run (On-Device Apple Fallback)
![Live LLM Papers](docs/screenshots/ui_llm_papers_verified.png)
- **What it shows:** Verified live run against real academic papers using the automatic fallback cascade when cloud OAuth/ADC tokens are absent, preserving full citation edges, dataset extraction, and node-scoped chat synthesis.

#### 12. 4-Tab Workspace Settings & Google OAuth 2.0
![Settings Page](docs/screenshots/ui_settings.png)
- **What it shows:** Dedicated configuration hub covering (1) **Google OAuth 2.0 Web Client ID & Scopes** (Gemini + Drive + Docs + Sheets), (2) **Model & Apple On-Device Fallback** defaults (`hydrogen` / `neon` / `carbon` / `argon`, thinking level, citation depth), (3) **Academic Sources & Playwright Deep Scraper Targets**, and (4) **Editable Prompt & Export Templates**.

---

## Core Capabilities

### A. KI-Studio — 15-Stage Hybrid Processing Pipeline

```text
Input (.txt | .md | .tex | .docx | Code | .zip)
  ├─► 01. Unicode Watermark Scrubber     (ZWSP, ZWNJ, ZWJ, BOM, soft hyphens, bidi overrides)
  ├─► 02. Covert Marker Purger           (DOCX docProps XML stamps, LaTeX generator comments)
  ├─► 03. Structural Token Shield        (Locks math, \cite, \ref, envs, URLs, DOIs, numbers, glossary)
  ├─► 04. Punctuation & Em-Dash Cadence  (Normalizes dashes, smart quotes, irregular spacing)
  ├─► 05. Cliché & Filler Neutralizer    (Replaces formulaic openers with natural scholarly phrasing)
  ├─► 06. PDTB 2.0 Discourse Rotation    (Anti-repetition connective cycling across contrast/expansion)
  ├─► 07. FIFO Contextual Synonyms       (1:1 register-safe substitutions with cooldown queue)
  ├─► 08. Active/Passive Voice Balancer  (Adjusts framing toward target active-voice ratio)
  ├─► 09. N-Gram Chain Breaker           (Disrupts repeated 4-gram+ multi-word sequences)
  ├─► 10. Burstiness Sculptor            (Shapes sentence-length variance for human cadence)
  ├─► 11. Paragraph Opener Diversifier   (Avoids repetitive consecutive sentence starts)
  ├─► 12. Register Calibration           (Academic IEEE/ACM | Medical | Technical | Editorial)
  ├─► [Optional AI Boost]                (Local Gemini Bridge | agy Terminal | OAuth | Direct Key)
  ├─► 13. Integrity Verification Gate    (Asserts 100% survival of top-level locks; safe auto-rollback)
  ├─► 14. Token Restoration Engine       (Restores exact original LaTeX, OOXML runs, or code verbatim)
  └─► 15. Telemetry & Word Diff Scorer   (Human Index, Burstiness σ/μ, TTR, Entropy, FK Grade, Diff)
```

Additional KI-Studio modules:
- **Source Code Comment & Docstring Humanizer:** String-aware scanner for Python, JS/TS, C/C++, Java, Go, Rust, SQL, and Shell with `Beginner`, `Intermediate`, and `Architect` personas plus a live **Logic Hash `100% IDENTICAL`** verification badge.
- **Bulk `.zip` Folder Processor:** In-memory recursive archive processor preserving exact directory hierarchy with per-file metrics and one-click `.zip` download.
- **Auto-Citation & BibTeX Studio:** Formats DOIs, arXiv IDs, URLs, raw notes, or **active KG Lab paper nodes** into **IEEE**, **APA 7**, **MLA 9**, **Chicago**, and **BibTeX** with full library CRUD.
- **Custom Presets & Locked Glossary:** Save/load/delete custom stage masks, intensity sliders, voice targets, and protected domain terms that are never rewritten.
- **Zero-Retention Default & Zen Maximize Mode:** Runs strictly in transient browser RAM by default; toggle **Maximize** for a `100vw × 100vh` distraction-free editor or opt in to save drafts & revision snapshots.

### B. KG Research Lab — 5-Agent Research & Provenance Pipeline
1. **Agent 01 · Academic Crawler:** Queries 9 open APIs (Semantic Scholar, OpenAlex, CORE, arXiv, Crossref, ACL Anthology, NeurIPS, ScienceOpen, ScienceDirect OA), optional Seed Survey PDF parser (`pypdf`), and on-demand Playwright deep scraper.
2. **Agent 02 · KG & Tracer:** Builds a typed `nx.DiGraph` (`Survey`, `Paper`, `Dataset`, `Model`, `Metric`, `CodeRepo`) with `SURVEYS`, `CITES`, `EXTENDS`, `EVALUATED_ON`, `IMPLEMENTS`, and `MEASURES` edges and immutable `TraceEntry` records.
3. **Agent 03 · Literature Review:** Thematic consensus synthesis citing every claim inline via clickable `[PaperID]` tags.
4. **Agent 04 · Data & Training Matrix:** Extracts datasets, splits, preprocessing, architectures, hyperparameters, compute, and code repos.
5. **Agent 05 · Verification & Pytest Suite:** Produces a reproducibility/leakage checklist alongside downloadable `test_reproducibility.py` and `verification_suite.ipynb` notebooks.

---

## Database Schema (Supabase `Project RedAnt93` + SQLite Parity)

All tables are strictly namespaced to avoid colliding with existing `Project RedAnt93` data, with **Row Level Security** enabled and **zero API keys or OAuth tokens stored** in any database table:

| Table | Purpose | Operations |
|---|---|---|
| `sf499p_research_sessions` | KG Lab snapshots, graph elements, chat history | Full CRUD + Cloud Sync |
| `ki_studio_documents` | Saved `.tex`, `.docx`, `.md`, `.txt`, code drafts & metrics | Create, Search, Filter, Rename, Status, Delete, Clear All |
| `ki_studio_revisions` | Versioned snapshots linked to `ki_studio_documents` | Create, List, Delete (`ON DELETE CASCADE`) |
| `ki_studio_citations` | Formatted IEEE / APA / MLA / Chicago / BibTeX library | Create, Search, Copy, KG Import, Delete |
| `ki_studio_presets` | Custom stage masks, voice/intensity, locked glossaries | Create, Apply, Delete (3 seeded defaults) |
| `ki_studio_settings` | Non-secret workspace preferences | Upsert / Read |

Local SQLite mirror lives in `backend/data/history.db` (`backend/app/db/history.py`), while the frontend adapter (`frontend/src/ki-studio/services/storageAdapter.ts`) seamlessly targets **Supabase (`RedAnt93`) → Local FastAPI SQLite → Browser LocalStorage**.

---

## API Reference

| Method & Endpoint | Description |
|---|---|
| `GET /api/health` | Runtime diagnostics (Python, arch, ADC, Apple `FoundationModels`) |
| `GET / PUT /api/settings` | Read/persist OAuth Client ID, model defaults, sources & templates |
| `POST /api/survey/discover` | Auto-discover highest-cited survey papers |
| `POST /api/survey/upload` | Parse uploaded Seed Survey `.pdf` (`pypdf`) |
| `POST /api/research/run` \| `/stream` | Execute 5-agent LangGraph pipeline (JSON or SSE) |
| `POST /api/chat` \| `/stream` | Graph-grounded chat with live thinking steps & trace IDs |
| `GET / POST / PATCH / DELETE /api/history` | Research session CRUD |
| `GET /api/export/{run_id}/bundle` | Download `nodes_csv`, `edges_csv`, `graph_json`, `py`, `ipynb`, or `zip` |
| `POST /api/export/drive\|docs\|sheets` | Google Workspace exports via OAuth 2.0 / ADC |
| `POST /api/ki/refine` | Hybrid Gemini refinement reusing SF-499p cascade |
| `GET / POST / PATCH / DELETE /api/ki/documents` | KI-Studio draft CRUD |
| `GET / POST / DELETE /api/ki/documents/{id}/revisions` | Revision snapshot CRUD |
| `GET / POST / DELETE /api/ki/citations` | Citation library CRUD |
| `GET / POST / DELETE /api/ki/presets` | Preset & glossary CRUD |

---

## Quick Start & GitHub Pages Deployment

### Run Locally (Full Stack)
```bash
git clone https://github.com/ShounakShelke/Project-SF-499p-KI-Lab.git
cd Project-SF-499p-KI-Lab
python3 run.py
```
- **Frontend UI:** `http://127.0.0.1:5173`
- **Backend API Docs:** `http://127.0.0.1:8000/docs`

### GitHub Pages + Local Gemini & Antigravity (`agy`) Bridge
- **Live Site:** `https://shounakshelke.github.io/Project-SF-499p-KI-Lab/` (auto-deployed via `.github/workflows/deploy-pages.yml` using dynamic `${{ github.event.repository.name }}` base path).
- Works **100% offline in browser RAM** immediately on load.
- To connect the hosted GitHub Pages app to your **local Gemini account** or **local `agy` terminal**:
  1. Start the loopback bridge:
     ```bash
     node local-bridge/server.mjs
     ```
  2. *(Optional, for Gemini ADC / Apple On-Device cascade)* Run `python3 run.py` in a second terminal.
  3. In **KI-Studio**, click **Bridge → Redirect & Pair Local Bridge**. It completes a `127.0.0.1:8787/connect` redirect handshake issuing an ephemeral in-memory pairing token. Zero secrets are ever committed to GitHub.

### Verification Commands
```bash
# Backend lint + unit & CRUD tests
cd backend && .venv/bin/ruff check app tests && .venv/bin/pytest -v

# Frontend typecheck + local & GitHub Pages builds
cd frontend && npx tsc --noEmit && npm run build && VITE_BASE_PATH=/Project-SF-499p-KI-Lab/ npm run build

# End-to-end Playwright suite (Horizon Dark/Light, main-2.tex, Paper-2.docx, CRUD, bridge, mobile)
backend/.venv/bin/python tests/e2e/verify_ki_studio.py
```

---

## Repository Structure

```text
Project SF-499p/
├── .github/workflows/
│   ├── ci.yml                              # Backend lint/pytest + frontend build CI
│   └── deploy-pages.yml                    # Automated GitHub Pages deployment
├── local-bridge/
│   ├── server.mjs                          # Loopback bridge (:8787) for Gemini + agy + /connect handshake
│   └── README.md                           # 3-step local bridge guide
├── supabase/migrations/
│   └── 0001_sf499p_ki_studio.sql           # Namespaced Project RedAnt93 Postgres schema + RLS
├── tests/e2e/
│   └── verify_ki_studio.py                 # Playwright E2E suite (tex, docx, CRUD, bridge, themes)
├── docs/screenshots/                       # v2 (Horizon + KI-Studio + S23 FE) & v1 (KG Lab) screenshots
├── backend/
│   ├── swift/apple_fm_bridge.swift         # Native macOS Apple FoundationModels CLI bridge
│   ├── app/
│   │   ├── main.py                         # FastAPI + SSE + PNA CORS + KG & KI-Studio routes
│   │   ├── llm_router.py                   # OAuth -> ADC -> Apple FM -> Offline cascade
│   │   ├── db/history.py                   # SQLite store (sessions + KI-Studio CRUD)
│   │   ├── academic/                       # Open APIs, PDF survey parser, Playwright scraper
│   │   ├── kg/graph_engine.py              # NetworkX DiGraph + provenance tracer
│   │   └── agents/pipeline.py              # 5-node LangGraph workflow
│   └── tests/                              # Pytest unit, smoke & CRUD suite
└── frontend/
    ├── public/404.html                     # GitHub Pages SPA hash redirect fallback
    └── src/
        ├── theme/
        │   ├── tokens.stylex.ts            # Horizon Dark (default) & Daylight Light StyleX tokens
        │   └── horizon.css                 # Full-bleed atmospheric backdrop, glass & motion utils
        ├── components/                     # HorizonIconRail, HomeCommandView, CommandPalette, FloatingTopBar, DualKGViewer, ChatSidebar, TraceDrawer, HistoryPage, SettingsPage
        └── ki-studio/
            ├── engine/                     # 15-stage deterministic pipeline, tokenShield, code comments, citations, DOCX/ZIP handlers, metrics/diff
            ├── services/                   # aiRouter, bridgeClient, dual RedAnt93/SQLite storageAdapter
            └── components/                 # KIStudioWorkspace, KIStudioSubTabs, BridgeConnectDrawer
```

---

## License

MIT — see [LICENSE](LICENSE).
