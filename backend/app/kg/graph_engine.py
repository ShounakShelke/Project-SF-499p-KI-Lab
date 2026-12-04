from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List, Optional

import networkx as nx
import pandas as pd


class ResearchKnowledgeGraph:
    """Directed property graph with immutable provenance traces and Cytoscape/CSV/JSON exporters."""

    def __init__(self) -> None:
        self.graph = nx.DiGraph()

    def add_entity(
        self,
        node_id: str,
        label: str,
        node_type: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        meta = dict(metadata or {})
        existing_traces = []
        if node_id in self.graph.nodes:
            existing_traces = list(self.graph.nodes[node_id].get("traces", []))
        self.graph.add_node(
            node_id,
            label=label,
            type=node_type,  # Survey | Paper | Dataset | Model | Metric | CodeRepo
            traces=existing_traces,
            **{k: v for k, v in meta.items() if k not in ("id", "label", "type", "traces")},
        )

    def add_relation(
        self,
        source: str,
        target: str,
        relation: str,
        evidence: str = "",
    ) -> str:
        if source not in self.graph.nodes or target not in self.graph.nodes:
            return ""
        # Avoid duplicate edges with identical relation between same pair
        if self.graph.has_edge(source, target):
            existing = self.graph.edges[source, target]
            if existing.get("relation") == relation:
                return str(existing.get("id", ""))
        edge_id = f"edge_{uuid.uuid4().hex[:8]}"
        self.graph.add_edge(
            source,
            target,
            id=edge_id,
            relation=relation,  # SURVEYS | CITES | EXTENDS | EVALUATED_ON | IMPLEMENTS | MEASURES
            evidence=evidence,
        )
        return edge_id

    def attach_trace(
        self,
        node_ids: List[str],
        agent_name: str,
        claim_snippet: str,
    ) -> str:
        trace_id = f"tr_{uuid.uuid4().hex[:8]}"
        entry = {
            "trace_id": trace_id,
            "agent": agent_name,
            "snippet": claim_snippet,
        }
        for nid in node_ids:
            if nid in self.graph.nodes:
                self.graph.nodes[nid].setdefault("traces", []).append(entry)
        return trace_id

    def get_node_subgraph_context(self, node_id: str) -> Dict[str, Any]:
        if node_id not in self.graph.nodes:
            return {"node": None, "neighbors": [], "edges": []}
        node_data = {"id": node_id, **self.graph.nodes[node_id]}
        neighbor_ids = set(self.graph.predecessors(node_id)) | set(self.graph.successors(node_id))
        neighbors = [{"id": nid, **self.graph.nodes[nid]} for nid in neighbor_ids]
        edges = []
        for u, v, data in self.graph.edges(data=True):
            if u == node_id or v == node_id:
                edges.append({"source": u, "target": v, **data})
        return {"node": node_data, "neighbors": neighbors, "edges": edges}

    def to_cytoscape(self) -> Dict[str, Any]:
        elements: List[Dict[str, Any]] = []
        for nid, data in self.graph.nodes(data=True):
            elements.append({"data": {"id": nid, **data}})
        for u, v, data in self.graph.edges(data=True):
            elements.append({"data": {"source": u, "target": v, **data}})
        return {"elements": elements}

    def export_artifacts(
        self,
        node_columns: Optional[List[str]] = None,
        edge_columns: Optional[List[str]] = None,
    ) -> Dict[str, str]:
        nodes_rows: List[Dict[str, Any]] = []
        for nid, data in self.graph.nodes(data=True):
            flat: Dict[str, Any] = {"id": nid}
            for k, v in data.items():
                flat[k] = json.dumps(v) if isinstance(v, (list, dict)) else v
            nodes_rows.append(flat)

        edges_rows: List[Dict[str, Any]] = []
        for u, v, data in self.graph.edges(data=True):
            edges_rows.append({"source": u, "target": v, **data})

        if nodes_rows:
            df_nodes = pd.DataFrame(nodes_rows)
            if node_columns:
                cols = [c for c in node_columns if c in df_nodes.columns]
                extra = [c for c in df_nodes.columns if c not in cols]
                df_nodes = df_nodes[cols + extra]
            nodes_csv = df_nodes.to_csv(index=False)
        else:
            nodes_csv = ",".join(node_columns or ["id", "label", "type"]) + "\n"

        if edges_rows:
            df_edges = pd.DataFrame(edges_rows)
            if edge_columns:
                cols = [c for c in edge_columns if c in df_edges.columns]
                extra = [c for c in df_edges.columns if c not in cols]
                df_edges = df_edges[cols + extra]
            edges_csv = df_edges.to_csv(index=False)
        else:
            edges_csv = ",".join(edge_columns or ["id", "source", "target", "relation"]) + "\n"

        graph_json = json.dumps(nx.node_link_data(self.graph), indent=2, default=str)
        return {
            "nodes_csv": nodes_csv,
            "edges_csv": edges_csv,
            "graph_json": graph_json,
        }
