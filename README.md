# Project SF-499p · Astryx-KG Lab

![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-5--Agent-1E463A)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![StyleX](https://img.shields.io/badge/StyleX-0.11-000000)
![Apple Silicon](https://img.shields.io/badge/Apple%20Silicon-FoundationModels-1A1C1A?logo=apple&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-E5CE9A)

An editorial Bento-grid academic research, knowledge graph, and reproducibility verification studio combining **React 19 + StyleX + Cytoscape + Force-Graph 2D** with a **FastAPI + LangGraph + NetworkX + SQLite** multi-agent engine powered by **Gemini 4 (`gemini-4-hydrogen` / `gemini-4-neon`)**, **Google Workspace (Drive, Docs, Sheets)**, and native **Apple On-Device FoundationModels** on Apple Silicon.

---

## System Architecture

```mermaid
flowchart LR
  subgraph FE["Frontend · React 19 + StyleX (:5173)"]
    UI["Bento Workspace + Dual KG Viewer"]
    CHAT["Graph-Grounded Chat (Live Thinking)"]
    HIST["SQLite History Page"]
    SET["4-Tab Settings + Google OAuth"]
  end

  subgraph BE["Backend · FastAPI + LangGraph (:8000)"]
    API["REST + SSE Streaming"]
    LG["5-Agent LangGraph Pipeline"]
    KG["NetworkX DiGraph + Provenance Tracer"]
    DB["SQLite Session Store (history.db)"]
  end

  subgraph DATA["Academic Connectors"]
    OPEN["Open APIs: Semantic Scholar, OpenAlex, CORE, arXiv, Crossref, ACL, NeurIPS, ScienceOpen, ScienceDirect OA"]
    PDF["Seed Survey PDF Parser (pypdf)"]
    PW["On-Demand Playwright Scraper (Scholar, RG, JSTOR, Consensus)"]
  end

  subgraph LLM["Auth & Inference Cascade"]
    T1["1. Browser Google OAuth 2.0 -> Gemini 4"]
    T2["2. Local gcloud ADC -> Gemini 4"]
    T3["3. Apple FoundationModels (On-Device Swift Bridge)"]
    T4["4. Grounded Offline Synthesizer"]
  end

  UI -->|"REST / SSE + Bearer"| API
  CHAT -->|"/api/chat/stream"| API
  HIST -->|"/api/history"| DB
  API --> LG
  LG --> OPEN & PDF & PW
  LG --> KG
  LG --> T1
  T1 -.->|"No Token"| T2
  T2 -.->|"Offline / Unconfigured"| T3
  T3 -.->|"Unavailable"| T4
  API -->|"Drive / Docs / Sheets"| GWS["Google Workspace APIs"]
```

---

## Knowledge Graph & Provenance Schema

### Node Types (`nx.DiGraph`)

| Node Type | Color | Description | Key Properties |
|---|---|---|---|
| `Survey` | `#1E463A` | Anchor survey paper (uploaded PDF or auto-discovered) | `id`, `label`, `year`, `venue`, `citation_count`, `traces[]` |
| `Paper` | `#3B6E8C` | Primary research paper or cited reference | `id`, `label`, `year`, `venue`, `abstract`, `url`, `traces[]` |
| `Dataset` | `#C48A29` | Benchmark dataset extracted from abstracts | `id`, `label`, `source`, `traces[]` |
| `Model` | `#8B4A6B` | Model architecture or backbone | `id`, `label`, `source`, `traces[]` |
| `Metric` | `#5A7D5A` | Evaluation metric | `id`, `label`, `source`, `traces[]` |
| `CodeRepo` | `#2F3437` | Reference implementation repository | `id`, `label`, `url`, `traces[]` |

### Edge Relations

- `SURVEYS`: Survey → Paper
- `CITES`: Paper → Paper
- `EXTENDS`: Paper → CodeRepo / Paper
- `EVALUATED_ON`: Paper → Dataset
- `IMPLEMENTS`: Paper → Model
- `MEASURES`: Paper → Metric

### Immutable Provenance Trace (`TraceEntry`)

Every agent claim and chat response stamps a trace onto referenced nodes:

```json
{
  "trace_id": "tr_3be2abab",
  "agent": "Gemini_Chat_Copilot",
  "snippet": "Grounded synthesis citing [10_48550_arxiv_2410_13639]..."
}
```

### SQLite Session Schema (`backend/data/history.db`)

| Column | Type | Purpose |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | Unique `run_<hex>` session identifier |
| `title` | `TEXT` | Editable session title |
| `query` | `TEXT` | Original research topic / DOI / arXiv query |
| `status` | `TEXT` | `active` \| `paused` \| `completed` |
| `model_choice` | `TEXT` | `hydrogen` \| `neon` \| `carbon` \| `argon` |
| `thinking_level` | `TEXT` | `low` \| `medium` \| `high` \| `xhigh` |
| `node_count`, `edge_count`, `paper_count` | `INTEGER` | Graph & corpus metrics |
| `run_data_json` | `TEXT` | Full serialized KG, papers, review, matrix, checklist, Pytest & `.ipynb` |
| `chat_history_json` | `TEXT` | Multi-turn chat transcript with trace IDs |
| `created_at`, `updated_at` | `TEXT` | ISO-8601 UTC timestamps |

---

## Screenshots

### Editorial Light Mode Workspace
![Light Mode Workspace](docs/screenshots/ui_light_workspace.png)

### High-Contrast Dark Mode + Graph-Grounded Chat
![Dark Mode Workspace](docs/screenshots/ui_dark_workspace.png)

### Slide-Over Provenance Trace Drawer
![Trace Drawer](docs/screenshots/ui_trace_drawer.png)

### Live LLM-Papers Run (Apple On-Device + Node-Scoped Chat)
![Live LLM Papers](docs/screenshots/ui_llm_papers_verified.png)

### 4-Tab Workspace Settings
![Settings Page](docs/screenshots/ui_settings.png)

---

## API Reference

| Method & Endpoint | Description |
|---|---|
| `GET /api/health` | Runtime diagnostics (Python version, `arm64`, ADC, Apple `FoundationModels` status) |
| `GET / PUT /api/settings` | Read/persist OAuth Client ID, model defaults, academic sources, and prompt templates |
| `POST /api/survey/discover` | Auto-discover highest-cited survey papers for a topic |
| `POST /api/survey/upload` | Parse uploaded Seed Survey `.pdf` (`pypdf`) for DOIs, arXiv IDs, and references |
| `POST /api/research/run` | Execute 5-agent LangGraph pipeline (blocking JSON) |
| `POST /api/research/stream` | Execute 5-agent LangGraph pipeline with live SSE progress |
| `POST /api/chat/stream` | Graph-grounded chat with live SSE thinking & process steps |
| `GET /api/history` | List all SQLite-saved research sessions |
| `GET /api/history/{id}` | Load full session & re-hydrate NetworkX KG |
| `PATCH /api/history/{id}` | Edit session title or pause/resume status |
| `DELETE /api/history/{id}` | Delete a single session (`DELETE /api/history` clears all) |
| `GET /api/export/{run_id}/bundle` | Download `nodes_csv`, `edges_csv`, `graph_json`, `py`, `ipynb`, or `zip` |
| `POST /api/export/drive\|docs\|sheets` | One-click Google Workspace exports via OAuth 2.0 / ADC |

---

## Quick Start (Single Command)

```bash
git clone https://github.com/ShounakShelke/Project-SF-499p-Astryx-KG-Lab.git
cd Project-SF-499p-Astryx-KG-Lab
python3 run.py
```

- **Frontend UI:** `http://127.0.0.1:5173`
- **Backend API Docs:** `http://127.0.0.1:8000/docs`
- **Run All Checks:** `python3 run.py --check`

---

## Google OAuth 2.0 Setup (Optional)

1. In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID** (**Web application**) with `http://localhost:5173` and `http://127.0.0.1:5173` in **Authorized JavaScript origins**.
2. Enable **Generative Language API**, **Google Drive API**, **Google Docs API**, and **Google Sheets API**.
3. Under **OAuth consent screen → Test users**, add your Google account email.
4. Paste the Client ID in **⚙ Settings → Tab 1**, click **Save Settings**, and click **Sign in with Google**.

---

## Repository Structure

```text
Project SF-499p/
├── run.py                          # Single-file launcher (--check, --no-browser)
├── start_dev.sh                    # Shell launcher alternative
├── DEMO_GUIDE.md                   # Step-by-step interactive testing guide
├── docs/screenshots/               # Verified Light/Dark/Trace/Settings screenshots
├── backend/
│   ├── swift/apple_fm_bridge.swift # Native macOS Apple FoundationModels CLI bridge
│   ├── app/
│   │   ├── main.py                 # FastAPI + SSE + History + Workspace routes
│   │   ├── llm_router.py           # OAuth -> ADC -> Apple FM -> Offline cascade
│   │   ├── db/history.py           # SQLite session persistence
│   │   ├── academic/               # Open APIs, PDF survey parser, Playwright scraper
│   │   ├── kg/graph_engine.py      # NetworkX DiGraph + provenance tracer
│   │   └── agents/pipeline.py      # 5-node LangGraph workflow
│   └── tests/                      # Pytest unit & smoke suite
└── frontend/
    └── src/
        ├── theme/tokens.stylex.ts  # Light (#FAF8F2) & Dark (#0B0E14) StyleX tokens
        └── components/             # FloatingTopBar, Hero, DualKGViewer, TraceDrawer, HistoryPage, SettingsPage
```

---

## License

MIT — see [LICENSE](LICENSE).
