import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import cytoscape from 'cytoscape';
import ForceGraph2D from 'react-force-graph-2d';
import { Download, Network, Table2 } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { CytoscapeElement, KGEdgeData, KGNodeData } from '../types/research';

const NODE_COLORS: Record<string, string> = {
  Survey: '#1E463A',
  Paper: '#3B6E8C',
  Dataset: '#C48A29',
  Model: '#8B4A6B',
  Metric: '#5A7D5A',
  CodeRepo: '#2F3437',
};

const styles = stylex.create({
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '22px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '14px',
  },
  eyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '11px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: '4px',
  },
  title: {
    margin: 0,
    fontSize: '20px',
    fontWeight: 700,
    color: colors.textPrimary,
  },
  controls: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  pillBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '999px',
    padding: '6px 13px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
    backgroundColor: colors.bgCard,
    color: colors.textPrimary,
    fontFamily: 'inherit',
  },
  pillActive: {
    backgroundColor: colors.accentPillActive,
    color: colors.accentPillText,
  },
  legendRow: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
    marginBottom: '12px',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legendItems: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },
  legendBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '11px',
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    color: colors.textPrimary,
    padding: '3px 9px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
  },
  graphCanvas: {
    height: '420px',
    width: '100%',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.bgCanvas,
  },
  emptyState: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    color: colors.textMuted,
    fontSize: '13.5px',
    padding: '20px',
    textAlign: 'center',
  },
  searchInput: {
    padding: '7px 12px',
    borderRadius: '10px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgInput,
    color: colors.textPrimary,
    fontSize: '12.5px',
    minWidth: '220px',
  },
  tableWrap: {
    overflowX: 'auto',
    maxHeight: '380px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '12px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '12.5px',
    textAlign: 'left',
  },
  th: {
    padding: '10px 12px',
    borderBottomWidth: '1.5px',
    borderBottomStyle: 'solid',
    borderBottomColor: colors.borderCrisp,
    backgroundColor: colors.bgCardSage,
    color: colors.textPrimary,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '11px',
    textTransform: 'uppercase',
    cursor: 'pointer',
    position: 'sticky',
    top: 0,
  },
  td: {
    padding: '9px 12px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: colors.borderCrisp,
    color: colors.textPrimary,
    verticalAlign: 'top',
  },
});

interface DualKGViewerProps {
  elements: CytoscapeElement[];
  runId: string | null;
  isDark: boolean;
  onSelectElement: (item: { kind: 'node' | 'edge'; data: KGNodeData | KGEdgeData }) => void;
  onDownloadFormat: (fmt: 'nodes_csv' | 'edges_csv' | 'graph_json') => void;
}

export const DualKGViewer: React.FC<DualKGViewerProps> = ({
  elements,
  runId,
  isDark,
  onSelectElement,
  onDownloadFormat,
}) => {
  const [kgMode, setKgMode] = useState<'graph' | 'table'>('graph');
  const [graphEngine, setGraphEngine] = useState<'cytoscape' | 'force'>('cytoscape');
  const [layoutMode, setLayoutMode] = useState<'cose' | 'concentric'>('cose');
  const [tableTab, setTableTab] = useState<'nodes' | 'edges'>('nodes');
  const [search, setSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  const cyContainerRef = useRef<HTMLDivElement | null>(null);
  const forceWrapRef = useRef<HTMLDivElement | null>(null);
  const [forceWidth, setForceWidth] = useState(820);

  const { nodes, edges } = useMemo(() => {
    const n: KGNodeData[] = [];
    const e: KGEdgeData[] = [];
    for (const el of elements) {
      const d = el.data as KGNodeData & KGEdgeData;
      if ('source' in d && 'target' in d && d.source && d.target) {
        e.push(d);
      } else if (d.id) {
        n.push(d);
      }
    }
    return { nodes: n, edges: e };
  }, [elements]);

  useEffect(() => {
    if (!forceWrapRef.current) return;
    setForceWidth(forceWrapRef.current.clientWidth || 820);
  }, [kgMode, graphEngine, elements]);

  useEffect(() => {
    if (kgMode !== 'graph' || graphEngine !== 'cytoscape' || !cyContainerRef.current) return;
    if (elements.length === 0) return;

    const cy = cytoscape({
      container: cyContainerRef.current,
      elements: elements as unknown as cytoscape.ElementDefinition[],
      style: [
        {
          selector: 'node',
          style: {
            label: (ele: cytoscape.NodeSingular) => {
              const raw = String(ele.data('label') || ele.data('id') || '');
              return raw.length > 34 ? `${raw.slice(0, 32)}…` : raw;
            },
            'font-size': '9px',
            'text-wrap': 'wrap',
            'text-max-width': '96px',
            color: isDark ? '#F2F0E6' : '#1A1C1A',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            width: 30,
            height: 30,
            'border-width': 1.5,
            'border-color': isDark ? '#F2F0E6' : '#1E201E',
            'background-color': (ele) => NODE_COLORS[String(ele.data('type'))] || '#3B6E8C',
          },
        },
        {
          selector: 'node[type="Survey"]',
          style: { width: 40, height: 40, shape: 'hexagon' },
        },
        {
          selector: 'node[type="Dataset"]',
          style: { shape: 'round-rectangle' },
        },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': isDark ? '#64748B' : '#4B5563',
            'target-arrow-color': isDark ? '#64748B' : '#4B5563',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(relation)',
            'font-size': '8px',
            color: isDark ? '#9CA3AF' : '#5A5E5A',
            'text-rotation': 'autorotate',
          },
        },
      ],
      layout:
        layoutMode === 'cose'
          ? {
              name: 'cose',
              animate: false,
              padding: 32,
              nodeRepulsion: () => 12000,
              idealEdgeLength: () => 115,
            }
          : {
              name: 'concentric',
              animate: false,
              padding: 28,
            },
    });

    cy.on('tap', 'node', (evt) => {
      onSelectElement({ kind: 'node', data: evt.target.data() as KGNodeData });
    });
    cy.on('tap', 'edge', (evt) => {
      onSelectElement({ kind: 'edge', data: evt.target.data() as KGEdgeData });
    });

    return () => {
      cy.destroy();
    };
  }, [elements, kgMode, graphEngine, layoutMode, isDark, onSelectElement]);

  const forceData = useMemo(() => {
    const nodeIds = new Set(nodes.map((n) => n.id));
    return {
      nodes: nodes.map((n) => ({ ...n })),
      links: edges
        .filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target))
        .map((e) => ({ ...e })),
    };
  }, [nodes, edges]);

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = nodes.filter(
      (n) =>
        !q ||
        n.id.toLowerCase().includes(q) ||
        n.label.toLowerCase().includes(q) ||
        n.type.toLowerCase().includes(q),
    );
    return [...list].sort((a, b) =>
      sortAsc ? a.label.localeCompare(b.label) : b.label.localeCompare(a.label),
    );
  }, [nodes, search, sortAsc]);

  const filteredEdges = useMemo(() => {
    const q = search.trim().toLowerCase();
    return edges.filter(
      (e) =>
        !q ||
        e.source.toLowerCase().includes(q) ||
        e.target.toLowerCase().includes(q) ||
        e.relation.toLowerCase().includes(q),
    );
  }, [edges, search]);

  return (
    <section {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.header)}>
        <div>
          <div {...stylex.props(styles.eyebrow)}>NETWORKX PROVENANCE KNOWLEDGE GRAPH</div>
          <h2 {...stylex.props(styles.title)}>Connected Literature &amp; Artifact Graph</h2>
        </div>

        <div {...stylex.props(styles.controls)}>
          <button
            type="button"
            {...stylex.props(styles.pillBtn, kgMode === 'graph' && styles.pillActive)}
            onClick={() => setKgMode('graph')}
          >
            <Network size={14} /> Graph View
          </button>
          <button
            type="button"
            {...stylex.props(styles.pillBtn, kgMode === 'table' && styles.pillActive)}
            onClick={() => setKgMode('table')}
          >
            <Table2 size={14} /> Tabular View
          </button>

          {kgMode === 'graph' && (
            <>
              <button
                type="button"
                {...stylex.props(styles.pillBtn, graphEngine === 'cytoscape' && styles.pillActive)}
                onClick={() => setGraphEngine('cytoscape')}
              >
                Cytoscape
              </button>
              <button
                type="button"
                {...stylex.props(styles.pillBtn, graphEngine === 'force' && styles.pillActive)}
                onClick={() => setGraphEngine('force')}
              >
                Force-Graph 2D
              </button>
              {graphEngine === 'cytoscape' && (
                <button
                  type="button"
                  {...stylex.props(styles.pillBtn)}
                  onClick={() => setLayoutMode((m) => (m === 'cose' ? 'concentric' : 'cose'))}
                >
                  Layout: {layoutMode === 'cose' ? 'Cluster' : 'Concentric'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div {...stylex.props(styles.legendRow)}>
        <div {...stylex.props(styles.legendItems)}>
          {Object.entries(NODE_COLORS).map(([kind, hex]) => (
            <span key={kind} {...stylex.props(styles.legendBadge)}>
              <span
                style={{
                  width: '9px',
                  height: '9px',
                  borderRadius: '999px',
                  backgroundColor: hex,
                  display: 'inline-block',
                }}
              />
              {kind}
            </span>
          ))}
        </div>

        <div {...stylex.props(styles.controls)}>
          <button
            type="button"
            disabled={!runId}
            {...stylex.props(styles.pillBtn)}
            onClick={() => onDownloadFormat('nodes_csv')}
          >
            <Download size={12} /> nodes.csv
          </button>
          <button
            type="button"
            disabled={!runId}
            {...stylex.props(styles.pillBtn)}
            onClick={() => onDownloadFormat('edges_csv')}
          >
            <Download size={12} /> edges.csv
          </button>
          <button
            type="button"
            disabled={!runId}
            {...stylex.props(styles.pillBtn)}
            onClick={() => onDownloadFormat('graph_json')}
          >
            <Download size={12} /> graph.json
          </button>
        </div>
      </div>

      {kgMode === 'graph' ? (
        <div key="kg-graph-panel" ref={forceWrapRef} {...stylex.props(styles.graphCanvas)}>
          {elements.length === 0 ? (
            <div {...stylex.props(styles.emptyState)}>
              Enter a research topic or upload a Seed Survey PDF above, then click{' '}
              <strong>Run LangGraph Pipeline</strong> to populate the interactive Knowledge Graph.
            </div>
          ) : graphEngine === 'cytoscape' ? (
            <div key="kg-cy-container" ref={cyContainerRef} style={{ width: '100%', height: '100%' }} />
          ) : (
            <ForceGraph2D
              width={forceWidth}
              height={420}
              graphData={forceData}
              nodeLabel={(node) => {
                const n = node as unknown as KGNodeData;
                return `${n.type}: ${n.label}`;
              }}
              nodeColor={(node) => NODE_COLORS[String((node as unknown as KGNodeData).type)] || '#3B6E8C'}
              linkLabel={(link) => String((link as unknown as KGEdgeData).relation || '')}
              linkDirectionalArrowLength={4}
              linkDirectionalArrowRelPos={1}
              onNodeClick={(node) => onSelectElement({ kind: 'node', data: node as unknown as KGNodeData })}
            />
          )}
        </div>
      ) : (
        <div key="kg-table-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <div {...stylex.props(styles.controls)}>
              <button
                type="button"
                {...stylex.props(styles.pillBtn, tableTab === 'nodes' && styles.pillActive)}
                onClick={() => setTableTab('nodes')}
              >
                Nodes ({nodes.length})
              </button>
              <button
                type="button"
                {...stylex.props(styles.pillBtn, tableTab === 'edges' && styles.pillActive)}
                onClick={() => setTableTab('edges')}
              >
                Edges ({edges.length})
              </button>
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${tableTab}...`}
              {...stylex.props(styles.searchInput)}
            />
          </div>

          <div {...stylex.props(styles.tableWrap)}>
            {tableTab === 'nodes' ? (
              <table {...stylex.props(styles.table)}>
                <thead>
                  <tr>
                    <th {...stylex.props(styles.th)}>ID</th>
                    <th {...stylex.props(styles.th)} onClick={() => setSortAsc((v) => !v)}>
                      Label {sortAsc ? '▲' : '▼'}
                    </th>
                    <th {...stylex.props(styles.th)}>Type</th>
                    <th {...stylex.props(styles.th)}>Venue / Year</th>
                    <th {...stylex.props(styles.th)}>Traces</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNodes.map((n) => (
                    <tr
                      key={n.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectElement({ kind: 'node', data: n })}
                    >
                      <td {...stylex.props(styles.td)}>
                        <code>{n.id}</code>
                      </td>
                      <td {...stylex.props(styles.td)}>{n.label}</td>
                      <td {...stylex.props(styles.td)}>{n.type}</td>
                      <td {...stylex.props(styles.td)}>
                        {n.venue || '—'} {n.year ? `(${n.year})` : ''}
                      </td>
                      <td {...stylex.props(styles.td)}>{n.traces?.length || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table {...stylex.props(styles.table)}>
                <thead>
                  <tr>
                    <th {...stylex.props(styles.th)}>Source</th>
                    <th {...stylex.props(styles.th)}>Relation</th>
                    <th {...stylex.props(styles.th)}>Target</th>
                    <th {...stylex.props(styles.th)}>Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEdges.map((e) => (
                    <tr
                      key={e.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectElement({ kind: 'edge', data: e })}
                    >
                      <td {...stylex.props(styles.td)}>
                        <code>{e.source}</code>
                      </td>
                      <td {...stylex.props(styles.td)}>
                        <strong>{e.relation}</strong>
                      </td>
                      <td {...stylex.props(styles.td)}>
                        <code>{e.target}</code>
                      </td>
                      <td {...stylex.props(styles.td)}>{e.evidence || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
