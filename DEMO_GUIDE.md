# Demo & Testing Guide — Astryx KG Research & Multi-Agent Studio

A step-by-step walkthrough to launch, test, and demonstrate every feature of **Astryx · KG Lab** locally on macOS Apple Silicon.

---

## 1. Launch the Studio (Single Command)

```bash
cd "Project SF-499p"
python3 run.py
```

- **Frontend UI:** `http://127.0.0.1:5173` (opens automatically)
- **Backend API Docs:** `http://127.0.0.1:8000/docs`
- Press `Ctrl+C` in the terminal to stop both servers cleanly.

> **Optional Automated Check Suite:**
> ```bash
> python3 run.py --check
> ```
> Runs `ruff check`, `pytest -v`, `tsc --noEmit`, and `vite build`.

---

## 2. Choose Your Inference Mode (Google OAuth or Apple On-Device)

### Option A — Connect Google / Gemini 4 (OAuth 2.0)
1. Click **⚙ Settings** in the top-right Floating Bar → **Tab 1 (`1. Google OAuth & Scopes`)**.
2. Paste your Google OAuth 2.0 Web Client ID (with `http://localhost:5173` and `http://127.0.0.1:5173` in Authorized JavaScript origins, and your email added under **Test users**).
3. Click **Save Settings**, then **Sign in with Google**.
4. The top bar badge turns **`Google OAuth Active`**.

### Option B — Zero-Setup Local Apple On-Device Mode
- If you skip Google Sign-In, the backend automatically cascades to **Apple `FoundationModels` (`SystemLanguageModel.default`)** on Apple Silicon (`macOS 26+/27+`), showing **`Apple On-Device`** in the top bar.

---

## 3. Run the 5-Agent Research Pipeline (LLM Papers Demo)

1. In the **Hero Research Command Card**, enter a topic such as:
   ```text
   Large Language Model Reasoning Agents and Test-Time Compute
   ```
2. *(Optional)* Click **Auto-Find Top Survey** to anchor the highest-cited survey paper, or click **Seed Survey PDF** to upload any local survey `.pdf`.
3. *(Optional)* Toggle **Deep Scrape Closed Sources** if you want Playwright to also query Google Scholar, ResearchGate, JSTOR, and Consensus.
4. Click **Run LangGraph Pipeline** (`#1E463A` pill button).
5. Watch the **Process Blueprint (`01 → 05`)** light up live as each agent completes:
   - `01 Discovery` → `02 KG & Tracer` → `03 Lit Review` → `04 Data & Training` → `05 Audit & Pytest`

---

## 4. Test the Dual Knowledge Graph & Trace Drawer

1. **Graph View:**
   - Switch between **Cytoscape** (`Cluster` / `Concentric` layout) and **Force-Graph 2D** physics canvas.
   - Click any node (`Survey`, `Paper`, `Dataset`, `Model`, `Metric`, `CodeRepo`) or edge to open the **Slide-Over Trace Drawer**.
2. **Tabular View:**
   - Click **Tabular View**, switch between **Nodes** and **Edges** tabs, test sorting by `Label ▲/▼`, and filter with the search box.
   - Click any table row to inspect its **Provenance Traces (`tr_...`)** in the Trace Drawer.

---

## 5. Test Graph-Grounded & Node-Scoped Chat

1. With the **Trace Drawer** open on a paper node, click **Ask Gemini About This Node**.
2. Notice the `Scoped: <node_id>` pill appear in the right **Chat Sidebar**.
3. Try asking:
   - *"Explain how this paper connects to datasets and benchmarks in the KG."*
   - Clear the scope (`×` on the pill) and ask globally: *"Which datasets and LLM architectures appear most across these retrieved papers?"*
   - *"What methodology contradictions or data-leakage risks exist here?"*
4. Verify each reply cites `[PaperID]` tags and stamps a new `Trace: tr_...` ID.

---

## 6. Test Exports, Theme & Settings

- **Local Downloads:** Click **Export ▾** in the Floating Top Bar (or buttons in the KG / Verification cards) to download `nodes.csv`, `edges.csv`, `graph.json`, `test_reproducibility.py`, `verification_suite.ipynb`, or the full `.zip` bundle.
- **Run the Generated Pytest Suite:**
  ```bash
  pytest -v ~/Downloads/test_reproducibility.py
  ```
- **Google Workspace (when signed in):** Click **Export to Google Docs** on the Literature Review card, **Export to Google Sheets** on the Datasets & Training Matrix card, or **Push Bundle to Drive** from **Export ▾**.
- **Light / Dark Mode:** Toggle **☾ Dark / ☀ Light** in the Floating Top Bar to verify both `#FAF8F2` editorial and `#0F1115` high-contrast slate themes.
