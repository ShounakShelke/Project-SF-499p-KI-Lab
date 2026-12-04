import React, { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Check, Edit3, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { HistorySessionSummary } from '../types/research';

const styles = stylex.create({
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '24px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '18px',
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
    fontSize: '22px',
    fontWeight: 700,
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
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  itemCard: {
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    padding: '16px',
    backgroundColor: colors.bgCardSageSoft,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
  },
  itemPaused: {
    backgroundColor: colors.bgCardOchreSoft,
  },
  statusBadge: {
    display: 'inline-block',
    padding: '3px 9px',
    borderRadius: '999px',
    fontSize: '10.5px',
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    textTransform: 'uppercase',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCard,
    color: colors.textPrimary,
  },
  input: {
    padding: '7px 10px',
    borderRadius: '8px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgInput,
    color: colors.textPrimary,
    fontSize: '13.5px',
    minWidth: '280px',
  },
});

interface HistoryPageProps {
  sessions: HistorySessionSummary[];
  onContinueSession: (sessionId: string) => void;
  onEditSession: (sessionId: string, title: string) => void;
  onTogglePause: (sessionId: string, nextStatus: 'active' | 'paused') => void;
  onDeleteSession: (sessionId: string) => void;
  onClearAll: () => void;
  onBackToWorkspace: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  sessions,
  onContinueSession,
  onEditSession,
  onTogglePause,
  onDeleteSession,
  onClearAll,
  onBackToWorkspace,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  return (
    <section {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.header)}>
        <div>
          <div {...stylex.props(styles.eyebrow)}>SQLITE SESSION ARCHIVE</div>
          <h2 {...stylex.props(styles.title)}>Research Session History ({sessions.length})</h2>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" {...stylex.props(styles.pillBtn)} onClick={onBackToWorkspace}>
            ← Back to Studio
          </button>
          <button
            type="button"
            disabled={sessions.length === 0}
            {...stylex.props(styles.pillBtn)}
            onClick={onClearAll}
          >
            <RotateCcw size={13} /> Clear All History
          </button>
        </div>
      </div>

      {sessions.length === 0 ? (
        <p style={{ fontSize: '13.5px', opacity: 0.78 }}>
          No saved research sessions yet. Run any LangGraph pipeline in the Studio and it will be saved automatically to
          SQLite.
        </p>
      ) : (
        <div {...stylex.props(styles.list)}>
          {sessions.map((s) => {
            const isPaused = s.status === 'paused';
            return (
              <div
                key={s.id}
                {...stylex.props(styles.itemCard, isPaused && styles.itemPaused)}
              >
                <div style={{ flex: '1 1 340px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <span {...stylex.props(styles.statusBadge)}>{s.status}</span>
                    <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: '11px', opacity: 0.8 }}>
                      {s.node_count} Nodes · {s.edge_count} Edges · {s.paper_count} Papers · {s.model_choice} ({s.thinking_level})
                    </span>
                  </div>

                  {editingId === s.id ? (
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
                      <input
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        {...stylex.props(styles.input)}
                      />
                      <button
                        type="button"
                        {...stylex.props(styles.pillBtn, styles.pillActive)}
                        onClick={() => {
                          if (draftTitle.trim()) onEditSession(s.id, draftTitle.trim());
                          setEditingId(null);
                        }}
                      >
                        <Check size={13} /> Save
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: '15.5px', fontWeight: 700, marginBottom: '3px' }}>{s.title}</div>
                  )}

                  <div style={{ fontSize: '12px', opacity: 0.78 }}>
                    Updated: {new Date(s.updated_at).toLocaleString()}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    {...stylex.props(styles.pillBtn, styles.pillActive)}
                    onClick={() => onContinueSession(s.id)}
                  >
                    <Play size={13} /> Continue
                  </button>
                  <button
                    type="button"
                    {...stylex.props(styles.pillBtn)}
                    onClick={() => {
                      setEditingId(s.id);
                      setDraftTitle(s.title);
                    }}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    {...stylex.props(styles.pillBtn)}
                    onClick={() => onTogglePause(s.id, isPaused ? 'active' : 'paused')}
                  >
                    {isPaused ? <Play size={13} /> : <Pause size={13} />}
                    {isPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    {...stylex.props(styles.pillBtn)}
                    onClick={() => onDeleteSession(s.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
