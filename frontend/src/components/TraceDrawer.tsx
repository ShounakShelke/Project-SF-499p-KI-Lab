import React from 'react';
import * as stylex from '@stylexjs/stylex';
import { ExternalLink, MessageSquarePlus, X } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { KGEdgeData, KGNodeData } from '../types/research';

const styles = stylex.create({
  backdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 17, 21, 0.35)',
    zIndex: 90,
    display: 'flex',
    justifyContent: 'flex-end',
  },
  drawer: {
    width: 'min(480px, 92vw)',
    height: '100vh',
    backgroundColor: colors.bgCard,
    borderLeftWidth: '1.5px',
    borderLeftStyle: 'solid',
    borderLeftColor: colors.borderCrisp,
    padding: '24px',
    overflowY: 'auto',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
  },
  eyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '11px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  badge: {
    display: 'inline-block',
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: colors.badgeDarkBg,
    color: colors.badgeDarkText,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '11px',
    fontWeight: 600,
  },
  title: {
    margin: '4px 0',
    fontSize: '19px',
    fontWeight: 700,
    color: colors.textPrimary,
  },
  box: {
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '12px',
    padding: '13px',
    backgroundColor: colors.bgCardSageSoft,
    fontSize: '13px',
    lineHeight: 1.5,
    color: colors.textPrimary,
  },
  traceCard: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '10px',
    padding: '10px 12px',
    backgroundColor: colors.bgCardOchreSoft,
    fontSize: '12px',
    lineHeight: 1.45,
    color: colors.textPrimary,
  },
  pillBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '999px',
    padding: '8px 14px',
    fontSize: '12.5px',
    fontWeight: 600,
    cursor: 'pointer',
    backgroundColor: colors.accentPillActive,
    color: colors.accentPillText,
    fontFamily: 'inherit',
  },
  closeBtn: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '999px',
    padding: '6px',
    backgroundColor: 'transparent',
    color: colors.textPrimary,
    cursor: 'pointer',
  },
});

interface TraceDrawerProps {
  selected: { kind: 'node' | 'edge'; data: KGNodeData | KGEdgeData } | null;
  edges: KGEdgeData[];
  onClose: () => void;
  onAskGeminiAboutNode: (nodeId: string) => void;
}

export const TraceDrawer: React.FC<TraceDrawerProps> = ({
  selected,
  edges,
  onClose,
  onAskGeminiAboutNode,
}) => {
  if (!selected) return null;

  if (selected.kind === 'edge') {
    const edge = selected.data as KGEdgeData;
    return (
      <div {...stylex.props(styles.backdrop)} onClick={onClose}>
        <aside {...stylex.props(styles.drawer)} onClick={(e) => e.stopPropagation()}>
          <div {...stylex.props(styles.topRow)}>
            <span {...stylex.props(styles.badge)}>EDGE · {edge.relation}</span>
            <button type="button" {...stylex.props(styles.closeBtn)} onClick={onClose} aria-label="Close drawer">
              <X size={16} />
            </button>
          </div>
          <h3 {...stylex.props(styles.title)}>
            {edge.source} → {edge.target}
          </h3>
          <div {...stylex.props(styles.box)}>
            <div {...stylex.props(styles.eyebrow)}>EVIDENCE</div>
            <p style={{ margin: '6px 0 0 0' }}>{edge.evidence || 'Direct citation / extraction edge.'}</p>
          </div>
          <button type="button" {...stylex.props(styles.pillBtn)} onClick={() => onAskGeminiAboutNode(edge.source)}>
            <MessageSquarePlus size={14} /> Ask Gemini About Source Node
          </button>
        </aside>
      </div>
    );
  }

  const node = selected.data as KGNodeData;
  const linkedEdges = edges.filter((e) => e.source === node.id || e.target === node.id);

  return (
    <div {...stylex.props(styles.backdrop)} onClick={onClose}>
      <aside {...stylex.props(styles.drawer)} onClick={(e) => e.stopPropagation()}>
        <div {...stylex.props(styles.topRow)}>
          <span {...stylex.props(styles.badge)}>
            {node.type.toUpperCase()} · {node.id}
          </span>
          <button type="button" {...stylex.props(styles.closeBtn)} onClick={onClose} aria-label="Close drawer">
            <X size={16} />
          </button>
        </div>

        <h3 {...stylex.props(styles.title)}>{node.label}</h3>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '12px' }}>
          {node.venue && <span>Venue: <strong>{node.venue}</strong></span>}
          {node.year && <span>Year: <strong>{node.year}</strong></span>}
          {typeof node.citation_count === 'number' && (
            <span>Citations: <strong>{node.citation_count}</strong></span>
          )}
        </div>

        {node.url && (
          <a
            href={node.url}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600 }}
          >
            <ExternalLink size={13} /> Open Source Record
          </a>
        )}

        <button type="button" {...stylex.props(styles.pillBtn)} onClick={() => onAskGeminiAboutNode(node.id)}>
          <MessageSquarePlus size={14} /> Ask Gemini About This Node
        </button>

        {node.abstract && (
          <div {...stylex.props(styles.box)}>
            <div {...stylex.props(styles.eyebrow)}>ABSTRACT / SUMMARY</div>
            <p style={{ margin: '6px 0 0 0' }}>{node.abstract}</p>
          </div>
        )}

        <div>
          <div {...stylex.props(styles.eyebrow)}>LINKED RELATIONS ({linkedEdges.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
            {linkedEdges.map((e) => (
              <div key={e.id} {...stylex.props(styles.traceCard)}>
                <code>{e.source}</code> —<strong>{e.relation}</strong>→ <code>{e.target}</code>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div {...stylex.props(styles.eyebrow)}>
            PROVENANCE TRACES ({node.traces?.length || 0})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
            {node.traces && node.traces.length > 0 ? (
              node.traces.map((tr) => (
                <div key={tr.trace_id} {...stylex.props(styles.traceCard)}>
                  <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: '10.5px', marginBottom: '4px' }}>
                    {tr.trace_id} · {tr.agent}
                  </div>
                  <div>{tr.snippet}</div>
                </div>
              ))
            ) : (
              <div {...stylex.props(styles.traceCard)}>No agent trace snippets stamped on this node yet.</div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
