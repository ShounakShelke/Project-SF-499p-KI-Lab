from __future__ import annotations

import asyncio
import io
import json
import os
import platform
import sys
import uuid
import zipfile
from typing import Annotated, Any, Dict, Optional

from fastapi import FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from sse_starlette.sse import EventSourceResponse

from app.academic.survey_parser import discover_top_surveys, parse_survey_pdf_bytes
from app.agents.pipeline import build_research_pipeline
from app.agents.prompts import SYSTEM_RESEARCH_ARCHITECT
from app.config import settings_manager
from app.db.history import history_store
from app.integrations.google_workspace import export_to_docs, export_to_drive, export_to_sheets
from app.kg.graph_engine import ResearchKnowledgeGraph
from app.llm_router import (
    check_adc_available,
    check_apple_fm_status,
    generate_with_cascade,
)
from app.schemas import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    LLMStatusInfo,
    PipelineRequest,
    ResearchRunResponse,
    SettingsPayload,
    SurveyDiscoverRequest,
    SurveyDiscoverResponse,
    SurveyUploadResponse,
    WorkspaceExportRequest,
)

app = FastAPI(
    title="Astryx KG Research & Multi-Agent Studio API",
    version="0.1.0",
)

cors_origins = [
    origin.strip()
    for origin in os.environ.get(
        "ASTRYX_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173,https://shounakshelke.github.io",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def private_network_cors_middleware(request, call_next):
    response = await call_next(request)
    if request.headers.get("access-control-request-private-network") == "true":
        response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response

KG_REGISTRY: Dict[str, ResearchKnowledgeGraph] = {}
RUN_STORE: Dict[str, Dict[str, Any]] = {}


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    if authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return authorization.strip() or None


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    settings = settings_manager.load()
    adc_ok = await asyncio.to_thread(check_adc_available)
    apple_ok, apple_reason = await check_apple_fm_status()
    return HealthResponse(
        status="ok",
        python_version=platform.python_version(),
        platform_arch=platform.machine(),
        adc_available=adc_ok,
        apple_fm_available=apple_ok,
        apple_fm_reason=apple_reason,
        custom_local_configured=bool(settings.custom_local_llm_url.strip()),
    )


@app.get("/api/settings", response_model=SettingsPayload)
async def get_settings() -> SettingsPayload:
    return settings_manager.load()


@app.put("/api/settings", response_model=SettingsPayload)
async def update_settings(payload: SettingsPayload) -> SettingsPayload:
    return settings_manager.save(payload)


@app.post("/api/survey/discover", response_model=SurveyDiscoverResponse)
async def survey_discover(req: SurveyDiscoverRequest) -> SurveyDiscoverResponse:
    settings = settings_manager.load()
    surveys = await discover_top_surveys(req.query, settings.sources)
    return SurveyDiscoverResponse(surveys=surveys)


@app.post("/api/survey/upload", response_model=SurveyUploadResponse)
async def survey_upload(file: Annotated[UploadFile, File()]) -> SurveyUploadResponse:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")
    try:
        return parse_survey_pdf_bytes(content, filename=file.filename or "seed_survey.pdf")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse survey PDF: {exc}") from exc


def _initial_state(req: PipelineRequest, run_id: str, oauth_token: Optional[str]) -> Dict[str, Any]:
    return {
        "run_id": run_id,
        "query": req.query,
        "seed_survey_id": req.seed_survey_id,
        "seed_survey_title": req.seed_survey_title,
        "seed_references": [r.model_dump() for r in req.seed_references],
        "deep_scrape": req.deep_scrape,
        "citation_depth": req.citation_depth,
        "model_choice": req.model_choice,
        "thinking_level": req.thinking_level,
        "oauth_token": oauth_token,
        "force_local": req.force_local,
        "papers": [],
        "scraper_warnings": [],
        "kg_cytoscape": {"elements": []},
        "kg_exports": {},
        "lit_review": "",
        "datasets_training": [],
        "audit_checklist": "",
        "pytest_script": "",
        "notebook_json": "",
        "llm_status": LLMStatusInfo(provider="offline_synthesizer", model="init").model_dump(),
    }


def _hydrate_run_from_history(run_id: str) -> None:
    if run_id in RUN_STORE and run_id in KG_REGISTRY:
        return
    session = history_store.get_session(run_id)
    if not session:
        return
    run_data = session.get("run_data") or {}
    RUN_STORE[run_id] = run_data
    kg = ResearchKnowledgeGraph()
    for el in (run_data.get("kg_cytoscape") or {}).get("elements", []):
        d = el.get("data", {})
        if "source" in d and "target" in d:
            kg.add_relation(d["source"], d["target"], d.get("relation", "CITES"), d.get("evidence", ""))
        elif "id" in d:
            kg.add_entity(d["id"], d.get("label", d["id"]), d.get("type", "Paper"), d)
    KG_REGISTRY[run_id] = kg


@app.post("/api/research/run", response_model=ResearchRunResponse)
async def run_research(
    req: PipelineRequest,
    authorization: Optional[str] = Header(default=None),
) -> ResearchRunResponse:
    run_id = f"run_{uuid.uuid4().hex[:10]}"
    token = _extract_bearer(authorization)
    pipeline = build_research_pipeline(KG_REGISTRY)
    result = await pipeline.ainvoke(_initial_state(req, run_id, token))
    RUN_STORE[run_id] = result
    resp = ResearchRunResponse(
        run_id=run_id,
        query=result["query"],
        llm_status=LLMStatusInfo(**result["llm_status"]),
        papers=result["papers"],
        kg_cytoscape=result["kg_cytoscape"],
        kg_exports=result["kg_exports"],
        lit_review=result["lit_review"],
        datasets_training=result["datasets_training"],
        audit_checklist=result["audit_checklist"],
        pytest_script=result["pytest_script"],
        notebook_json=result["notebook_json"],
        scraper_warnings=result.get("scraper_warnings", []),
    )
    history_store.save_session(
        session_id=run_id,
        title=req.query[:80],
        query=req.query,
        status="completed",
        model_choice=req.model_choice,
        thinking_level=req.thinking_level,
        run_data=resp.model_dump(),
    )
    return resp


@app.post("/api/research/stream")
async def stream_research(
    req: PipelineRequest,
    authorization: Optional[str] = Header(default=None),
) -> EventSourceResponse:
    run_id = f"run_{uuid.uuid4().hex[:10]}"
    token = _extract_bearer(authorization)
    queue: asyncio.Queue = asyncio.Queue()

    async def emit(event_name: str, data: Dict[str, Any]) -> None:
        await queue.put({"event": event_name, "data": json.dumps(data)})

    async def runner() -> None:
        try:
            pipeline = build_research_pipeline(KG_REGISTRY, emit=emit)
            result = await pipeline.ainvoke(_initial_state(req, run_id, token))
            RUN_STORE[run_id] = result
            response_payload = ResearchRunResponse(
                run_id=run_id,
                query=result["query"],
                llm_status=LLMStatusInfo(**result["llm_status"]),
                papers=result["papers"],
                kg_cytoscape=result["kg_cytoscape"],
                kg_exports=result["kg_exports"],
                lit_review=result["lit_review"],
                datasets_training=result["datasets_training"],
                audit_checklist=result["audit_checklist"],
                pytest_script=result["pytest_script"],
                notebook_json=result["notebook_json"],
                scraper_warnings=result.get("scraper_warnings", []),
            ).model_dump()
            history_store.save_session(
                session_id=run_id,
                title=req.query[:80],
                query=req.query,
                status="completed",
                model_choice=req.model_choice,
                thinking_level=req.thinking_level,
                run_data=response_payload,
            )
            await emit("run_complete", response_payload)
        except Exception as exc:
            await emit("error", {"message": str(exc)})
        finally:
            await queue.put(None)

    asyncio.create_task(runner())

    async def event_generator():
        while True:
            item = await queue.get()
            if item is None:
                break
            yield item

    return EventSourceResponse(event_generator())


@app.post("/api/chat/stream")
async def graph_grounded_chat_stream(
    req: ChatRequest,
    authorization: Optional[str] = Header(default=None),
) -> EventSourceResponse:
    token = _extract_bearer(authorization)
    if req.run_id:
        _hydrate_run_from_history(req.run_id)
    queue: asyncio.Queue = asyncio.Queue()

    async def emit(event_name: str, data: Dict[str, Any]) -> None:
        await queue.put({"event": event_name, "data": json.dumps(data)})

    async def runner() -> None:
        try:
            await emit("chat_step", {"step": "1/4 · Inspecting Knowledge Graph & node neighborhood..."})
            kg = KG_REGISTRY.get(req.run_id or "")
            run_data = RUN_STORE.get(req.run_id or "", {})

            cited_nodes = []
            context_block = "No active knowledge graph loaded yet."
            if kg is not None:
                if req.node_id:
                    sub = kg.get_node_subgraph_context(req.node_id)
                    cited_nodes = [req.node_id] + [n["id"] for n in sub["neighbors"][:4]]
                    context_block = f"Focused Node Subgraph:\n{json.dumps(sub, default=str)[:3000]}"
                else:
                    papers = run_data.get("papers", [])[:6]
                    cited_nodes = [p["id"] for p in papers]
                    context_block = (
                        f"Active Survey Query: {run_data.get('query', '')}\n"
                        f"Top Nodes: {json.dumps([{'id': p['id'], 'title': p['title']} for p in papers])}\n"
                        f"Lit Review Excerpt: {run_data.get('lit_review', '')[:1200]}"
                    )

            await emit(
                "chat_step",
                {"step": f"2/4 · Grounding {len(cited_nodes)} KG node(s) & provenance traces..."},
            )
            history_str = "\n".join(f"{t.role.upper()}: {t.content}" for t in req.history[-6:])
            prompt = (
                f"Knowledge Graph Context:\n{context_block}\n\n"
                f"Conversation History:\n{history_str}\n\n"
                f"User Question: {req.message}\n"
                "Answer accurately referencing [NodeID] provenance tags."
            )

            await emit(
                "chat_step",
                {"step": f"3/4 · Thinking ({req.thinking_level}) via {req.model_choice} / Apple On-Device..."},
            )

            def _offline_chat() -> str:
                if kg is not None and req.node_id:
                    sub = kg.get_node_subgraph_context(req.node_id)
                    node = sub.get("node") or {}
                    neighbor_labels = ", ".join(
                        f"[{n['id']}] {n.get('label', '')[:50]}" for n in sub.get("neighbors", [])[:4]
                    )
                    return (
                        f"**Node `{req.node_id}`** (`{node.get('type', 'Entity')}`): {node.get('label', '')}\n\n"
                        f"- **Venue / Year:** {node.get('venue') or 'N/A'} ({node.get('year') or 'n.d.'})\n"
                        f"- **Connected Neighbors:** {neighbor_labels or 'None'}\n"
                        f"- **Abstract / Details:** {(node.get('abstract') or 'No abstract attached.')[:420]}\n\n"
                        f"In response to *\"{req.message}\"*: examine the linked edges above for direct provenance."
                    )
                return (
                    f"Grounded summary across {len(cited_nodes)} active KG nodes "
                    f"({', '.join(f'[{nid}]' for nid in cited_nodes[:4])}): "
                    f"{run_data.get('lit_review', 'Run a pipeline query first.')[:480]}"
                )

            res = await generate_with_cascade(
                system_prompt=SYSTEM_RESEARCH_ARCHITECT,
                user_prompt=prompt,
                model_choice=req.model_choice,
                thinking_level=req.thinking_level,
                oauth_token=token,
                force_local=req.force_local,
                offline_fallback_fn=_offline_chat,
            )

            await emit("chat_step", {"step": "4/4 · Stamping immutable provenance trace ID..."})
            trace_id = None
            if kg is not None and cited_nodes:
                trace_id = kg.attach_trace(cited_nodes, "Gemini_Chat_Copilot", res.text[:220])
                if req.run_id in RUN_STORE:
                    RUN_STORE[req.run_id]["kg_cytoscape"] = kg.to_cytoscape()

            payload = ChatResponse(
                reply=res.text,
                cited_node_ids=cited_nodes,
                trace_id=trace_id,
                llm_status=res.status,
            ).model_dump()

            if req.run_id:
                updated_history = [h.model_dump() for h in req.history] + [
                    {
                        "role": "assistant",
                        "content": res.text,
                        "cited_node_ids": cited_nodes,
                        "trace_id": trace_id,
                        "provider": res.status.model,
                    }
                ]
                history_store.update_session(req.run_id, chat_history=updated_history)

            await emit("chat_complete", payload)
        except Exception as exc:
            await emit("error", {"message": str(exc)})
        finally:
            await queue.put(None)

    asyncio.create_task(runner())

    async def event_generator():
        while True:
            item = await queue.get()
            if item is None:
                break
            yield item

    return EventSourceResponse(event_generator())


@app.get("/api/history")
async def list_history_sessions() -> Dict[str, Any]:
    return {"sessions": history_store.list_sessions()}


@app.post("/api/history/save")
async def save_history_session(payload: Dict[str, Any]) -> Dict[str, Any]:
    session_id = str(payload.get("session_id") or f"run_{uuid.uuid4().hex[:10]}")
    _hydrate_run_from_history(session_id)
    run_data = RUN_STORE.get(session_id) or payload.get("run_data") or {}
    if not run_data:
        raise HTTPException(status_code=400, detail="No active research session to save.")
    RUN_STORE[session_id] = run_data
    saved = history_store.save_session(
        session_id=session_id,
        title=str(payload.get("title") or run_data.get("query") or "Saved Research Session"),
        query=str(payload.get("query") or run_data.get("query") or ""),
        status=str(payload.get("status") or "active"),
        model_choice=str(payload.get("model_choice") or "hydrogen"),
        thinking_level=str(payload.get("thinking_level") or "high"),
        run_data=run_data,
        chat_history=payload.get("chat_history") or [],
    )
    return saved


@app.get("/api/history/{session_id}")
async def get_history_session(session_id: str) -> Dict[str, Any]:
    session = history_store.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    _hydrate_run_from_history(session_id)
    return session


@app.patch("/api/history/{session_id}")
async def update_history_session(session_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    updated = history_store.update_session(
        session_id,
        title=payload.get("title"),
        status=payload.get("status"),
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Session not found.")
    return updated


@app.delete("/api/history/{session_id}")
async def delete_history_session(session_id: str) -> Dict[str, Any]:
    deleted = history_store.delete_session(session_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"deleted": True, "id": session_id}


@app.delete("/api/history")
async def clear_history_sessions() -> Dict[str, Any]:
    count = history_store.clear_all()
    return {"cleared": count}


# ---------- KI-Studio Hybrid Refinement & Full CRUD Endpoints ----------
@app.post("/api/ki/refine")
async def ki_studio_refine(
    payload: Dict[str, Any],
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    text = str(payload.get("text") or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required for refinement.")
    register = str(payload.get("register") or "academic")
    persona = str(payload.get("persona") or "")
    model_choice = str(payload.get("model_choice") or "hydrogen")
    thinking_level = str(payload.get("thinking_level") or "medium")
    force_local = bool(payload.get("force_local", False))
    token = _extract_bearer(authorization)

    persona_note = f" Developer comment persona: {persona}." if persona else ""
    system_prompt = (
        "You are KI-Studio, an expert academic and technical prose editor. "
        "Refine sentence rhythm, burstiness, and natural clarity while preserving 100% of facts, "
        "numbers, dates, citations, and every placeholder token matching ⟦KI_LOCK_...⟧ EXACTLY verbatim in place. "
        f"Target register: {register}.{persona_note} "
        "Return ONLY the refined text with zero preamble, markdown fences, or commentary."
    )
    res = await generate_with_cascade(
        system_prompt=system_prompt,
        user_prompt=text,
        model_choice=model_choice,
        thinking_level=thinking_level,
        oauth_token=token,
        force_local=force_local,
        offline_fallback_fn=lambda: text,
    )
    return {
        "refined_text": res.text,
        "llm_status": res.status.model_dump(),
    }


@app.get("/api/ki/documents")
async def list_ki_documents(search: str = "", status: str = "") -> Dict[str, Any]:
    return {"documents": history_store.list_ki_documents(search=search, status=status)}


@app.get("/api/ki/documents/{doc_id}")
async def get_ki_document(doc_id: str) -> Dict[str, Any]:
    doc = history_store.get_ki_document(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="KI-Studio document not found.")
    return doc


@app.post("/api/ki/documents")
async def create_ki_document(payload: Dict[str, Any]) -> Dict[str, Any]:
    return history_store.upsert_ki_document(payload)


@app.patch("/api/ki/documents/{doc_id}")
async def update_ki_document(doc_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    updated = history_store.update_ki_document(doc_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="KI-Studio document not found.")
    return updated


@app.delete("/api/ki/documents/{doc_id}")
async def delete_ki_document(doc_id: str) -> Dict[str, Any]:
    if not history_store.delete_ki_document(doc_id):
        raise HTTPException(status_code=404, detail="KI-Studio document not found.")
    return {"deleted": True, "id": doc_id}


@app.delete("/api/ki/documents")
async def clear_ki_documents() -> Dict[str, Any]:
    return {"cleared": history_store.clear_ki_documents()}


@app.get("/api/ki/documents/{doc_id}/revisions")
async def list_ki_revisions(doc_id: str) -> Dict[str, Any]:
    return {"revisions": history_store.list_ki_revisions(doc_id)}


@app.post("/api/ki/documents/{doc_id}/revisions")
async def create_ki_revision(doc_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    return history_store.add_ki_revision({**payload, "document_id": doc_id})


@app.delete("/api/ki/revisions/{rev_id}")
async def delete_ki_revision(rev_id: str) -> Dict[str, Any]:
    if not history_store.delete_ki_revision(rev_id):
        raise HTTPException(status_code=404, detail="Revision not found.")
    return {"deleted": True, "id": rev_id}


@app.get("/api/ki/citations")
async def list_ki_citations(search: str = "") -> Dict[str, Any]:
    return {"citations": history_store.list_ki_citations(search=search)}


@app.post("/api/ki/citations")
async def upsert_ki_citation(payload: Dict[str, Any]) -> Dict[str, Any]:
    return history_store.upsert_ki_citation(payload)


@app.delete("/api/ki/citations/{cit_id}")
async def delete_ki_citation(cit_id: str) -> Dict[str, Any]:
    if not history_store.delete_ki_citation(cit_id):
        raise HTTPException(status_code=404, detail="Citation not found.")
    return {"deleted": True, "id": cit_id}


@app.get("/api/ki/presets")
async def list_ki_presets() -> Dict[str, Any]:
    return {"presets": history_store.list_ki_presets()}


@app.post("/api/ki/presets")
async def upsert_ki_preset(payload: Dict[str, Any]) -> Dict[str, Any]:
    return history_store.upsert_ki_preset(payload)


@app.delete("/api/ki/presets/{preset_id}")
async def delete_ki_preset(preset_id: str) -> Dict[str, Any]:
    if not history_store.delete_ki_preset(preset_id):
        raise HTTPException(status_code=404, detail="Preset not found.")
    return {"deleted": True, "id": preset_id}


@app.post("/api/chat", response_model=ChatResponse)
async def graph_grounded_chat(
    req: ChatRequest,
    authorization: Optional[str] = Header(default=None),
) -> ChatResponse:
    token = _extract_bearer(authorization)
    kg = KG_REGISTRY.get(req.run_id or "")
    run_data = RUN_STORE.get(req.run_id or "", {})

    cited_nodes = []
    context_block = "No active knowledge graph loaded yet."
    if kg is not None:
        if req.node_id:
            sub = kg.get_node_subgraph_context(req.node_id)
            cited_nodes = [req.node_id] + [n["id"] for n in sub["neighbors"][:4]]
            context_block = f"Focused Node Subgraph:\n{json.dumps(sub, default=str)[:3000]}"
        else:
            papers = run_data.get("papers", [])[:6]
            cited_nodes = [p["id"] for p in papers]
            context_block = (
                f"Active Survey Query: {run_data.get('query', '')}\n"
                f"Top Nodes: {json.dumps([{'id': p['id'], 'title': p['title']} for p in papers])}\n"
                f"Lit Review Excerpt: {run_data.get('lit_review', '')[:1200]}"
            )

    history_str = "\n".join(f"{t.role.upper()}: {t.content}" for t in req.history[-6:])
    prompt = (
        f"Knowledge Graph Context:\n{context_block}\n\n"
        f"Conversation History:\n{history_str}\n\n"
        f"User Question: {req.message}\n"
        "Answer accurately referencing [NodeID] provenance tags."
    )

    def _offline_chat() -> str:
        if kg is not None and req.node_id:
            sub = kg.get_node_subgraph_context(req.node_id)
            node = sub.get("node") or {}
            neighbor_labels = ", ".join(f"[{n['id']}] {n.get('label', '')[:50]}" for n in sub.get("neighbors", [])[:4])
            return (
                f"**Node `{req.node_id}`** (`{node.get('type', 'Entity')}`): {node.get('label', '')}\n\n"
                f"- **Venue / Year:** {node.get('venue') or 'N/A'} ({node.get('year') or 'n.d.'})\n"
                f"- **Connected Neighbors:** {neighbor_labels or 'None'}\n"
                f"- **Abstract / Details:** {(node.get('abstract') or 'No abstract attached.')[:420]}\n\n"
                f"In response to *\"{req.message}\"*: examine the linked edges above for direct provenance."
            )
        return (
            f"Grounded summary across {len(cited_nodes)} active KG nodes "
            f"({', '.join(f'[{nid}]' for nid in cited_nodes[:4])}): {run_data.get('lit_review', 'Run a pipeline query first.')[:480]}"
        )

    res = await generate_with_cascade(
        system_prompt=SYSTEM_RESEARCH_ARCHITECT,
        user_prompt=prompt,
        model_choice=req.model_choice,
        thinking_level=req.thinking_level,
        oauth_token=token,
        force_local=req.force_local,
        offline_fallback_fn=_offline_chat,
    )

    trace_id = None
    if kg is not None and cited_nodes:
        trace_id = kg.attach_trace(cited_nodes, "Gemini_Chat_Copilot", res.text[:220])
        if req.run_id in RUN_STORE:
            RUN_STORE[req.run_id]["kg_cytoscape"] = kg.to_cytoscape()

    return ChatResponse(
        reply=res.text,
        cited_node_ids=cited_nodes,
        trace_id=trace_id,
        llm_status=res.status,
    )


@app.get("/api/export/{run_id}/bundle")
async def export_local_bundle(
    run_id: str,
    fmt: str = Query(default="zip", pattern="^(nodes_csv|edges_csv|graph_json|py|ipynb|zip)$"),
) -> Response:
    run_data = RUN_STORE.get(run_id)
    if not run_data:
        raise HTTPException(status_code=404, detail=f"Run '{run_id}' not found.")

    exports = run_data.get("kg_exports", {})
    if fmt == "nodes_csv":
        return Response(
            content=exports.get("nodes_csv", ""),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="nodes.csv"'},
        )
    if fmt == "edges_csv":
        return Response(
            content=exports.get("edges_csv", ""),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="edges.csv"'},
        )
    if fmt == "graph_json":
        return Response(
            content=exports.get("graph_json", "{}"),
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="graph.json"'},
        )
    if fmt == "py":
        return Response(
            content=run_data.get("pytest_script", ""),
            media_type="text/x-python",
            headers={"Content-Disposition": 'attachment; filename="test_reproducibility.py"'},
        )
    if fmt == "ipynb":
        return Response(
            content=run_data.get("notebook_json", "{}"),
            media_type="application/x-ipynb+json",
            headers={"Content-Disposition": 'attachment; filename="verification_suite.ipynb"'},
        )

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("nodes.csv", exports.get("nodes_csv", ""))
        zf.writestr("edges.csv", exports.get("edges_csv", ""))
        zf.writestr("graph.json", exports.get("graph_json", "{}"))
        zf.writestr("test_reproducibility.py", run_data.get("pytest_script", ""))
        zf.writestr("verification_suite.ipynb", run_data.get("notebook_json", "{}"))
        zf.writestr("literature_review.md", run_data.get("lit_review", ""))
        zf.writestr("audit_checklist.md", run_data.get("audit_checklist", ""))
    return Response(
        content=buf.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{run_id}_astryx_bundle.zip"'},
    )


@app.post("/api/export/drive")
async def api_export_drive(
    req: WorkspaceExportRequest,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    run_data = RUN_STORE.get(req.run_id)
    if not run_data:
        raise HTTPException(status_code=404, detail="Run not found.")
    try:
        return export_to_drive(run_data, req.title, _extract_bearer(authorization))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/export/docs")
async def api_export_docs(
    req: WorkspaceExportRequest,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, str]:
    run_data = RUN_STORE.get(req.run_id)
    if not run_data:
        raise HTTPException(status_code=404, detail="Run not found.")
    try:
        return export_to_docs(run_data, req.title, _extract_bearer(authorization))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/export/sheets")
async def api_export_sheets(
    req: WorkspaceExportRequest,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, str]:
    run_data = RUN_STORE.get(req.run_id)
    if not run_data:
        raise HTTPException(status_code=404, detail="Run not found.")
    try:
        return export_to_sheets(run_data, req.title, _extract_bearer(authorization))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


if __name__ == "__main__":
    import uvicorn

    print(f"Python {sys.version.split()[0]} starting Astryx KG backend...")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
