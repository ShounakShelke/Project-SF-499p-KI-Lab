import React, { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Send, X } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { ChatTurn } from '../types/research';

const styles = stylex.create({
  aside: {
    position: 'sticky',
    top: '86px',
    height: 'calc(100vh - 108px)',
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: '12px',
    boxSizing: 'border-box',
  },
  eyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '10.5px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: '4px',
  },
  title: {
    margin: '0 0 8px 0',
    fontSize: '17px',
    fontWeight: 700,
    color: colors.textPrimary,
  },
  scopePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 10px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardSage,
    color: colors.textPrimary,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '11px',
    marginBottom: '8px',
  },
  logBox: {
    padding: '8px 10px',
    borderRadius: '10px',
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardOchreSoft,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '10.5px',
    color: colors.textPrimary,
    maxHeight: '88px',
    overflowY: 'auto',
    marginBottom: '8px',
  },
  messages: {
    flex: 1,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    paddingRight: '4px',
  },
  bubbleUser: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
    padding: '9px 12px',
    borderRadius: '12px',
    backgroundColor: colors.accentPillActive,
    color: colors.accentPillText,
    fontSize: '12.5px',
    lineHeight: 1.45,
  },
  bubbleAssistant: {
    alignSelf: 'flex-start',
    maxWidth: '94%',
    padding: '10px 12px',
    borderRadius: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardSageSoft,
    color: colors.textPrimary,
    fontSize: '12.5px',
    lineHeight: 1.5,
    whiteSpace: 'pre-wrap',
  },
  inputRow: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    padding: '10px 12px',
    borderRadius: '11px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgInput,
    color: colors.textPrimary,
    fontSize: '12.5px',
    fontFamily: 'inherit',
  },
  sendBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '10px 13px',
    borderRadius: '11px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.accentPillActive,
    color: colors.accentPillText,
    cursor: 'pointer',
  },
});

interface ChatSidebarProps {
  messages: ChatTurn[];
  scopedNodeId: string | null;
  onClearScope: () => void;
  liveLogs: string[];
  thinkingSteps: string[];
  isSending: boolean;
  onSend: (msg: string) => void;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  messages,
  scopedNodeId,
  onClearScope,
  liveLogs,
  thinkingSteps,
  isSending,
  onSend,
}) => {
  const [draft, setDraft] = useState('');

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    onSend(trimmed);
    setDraft('');
  };

  return (
    <aside {...stylex.props(styles.aside)}>
      <div>
        <div {...stylex.props(styles.eyebrow)}>GEMINI 4 · APPLE SILICON COPILOT</div>
        <h3 {...stylex.props(styles.title)}>Graph-Grounded Chat</h3>

        {scopedNodeId && (
          <div {...stylex.props(styles.scopePill)}>
            <span>Scoped: {scopedNodeId}</span>
            <button
              type="button"
              onClick={onClearScope}
              aria-label="Clear node scope"
              style={{
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                cursor: 'pointer',
                padding: 0,
                display: 'inline-flex',
              }}
            >
              <X size={12} />
            </button>
          </div>
        )}

        {liveLogs.length > 0 && (
          <div {...stylex.props(styles.logBox)}>
            {liveLogs.slice(-4).map((l, i) => (
              <div key={i}>• {l}</div>
            ))}
          </div>
        )}
      </div>

      <div {...stylex.props(styles.messages)}>
        {messages.length === 0 ? (
          <div style={{ fontSize: '12.5px', opacity: 0.75, lineHeight: 1.5 }}>
            Ask about any citation, dataset split, contradiction, or reproducibility check. Clicking any node in the
            Knowledge Graph lets you scope questions directly to that subgraph.
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              {...stylex.props(m.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant)}
            >
              {m.role === 'assistant' && m.thinking_steps && m.thinking_steps.length > 0 && (
                <div
                  style={{
                    marginBottom: '8px',
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: '1px dashed currentColor',
                    fontSize: '10.5px',
                    fontFamily: 'ui-monospace, monospace',
                    opacity: 0.85,
                  }}
                >
                  <div style={{ fontWeight: 700, marginBottom: '2px' }}>PROCESS &amp; THINKING</div>
                  {m.thinking_steps.map((s, i) => (
                    <div key={i}>✓ {s}</div>
                  ))}
                </div>
              )}
              <div>{m.content}</div>
              {m.trace_id && (
                <div style={{ marginTop: '6px', fontSize: '10px', fontFamily: 'ui-monospace, monospace', opacity: 0.75 }}>
                  Trace: {m.trace_id} · {m.provider || 'local'}
                </div>
              )}
            </div>
          ))
        )}
        {isSending && (
          <div {...stylex.props(styles.bubbleAssistant)}>
            <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>
              ● THINKING &amp; GROUNDING IN KG...
            </div>
            {thinkingSteps.map((s, i) => (
              <div key={i} style={{ fontFamily: 'ui-monospace, monospace', fontSize: '10.5px', opacity: 0.9 }}>
                → {s}
              </div>
            ))}
          </div>
        )}
      </div>

      <div {...stylex.props(styles.inputRow)}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSubmit();
          }}
          placeholder={scopedNodeId ? `Ask about ${scopedNodeId}...` : 'Query KG nodes, datasets, or tests...'}
          {...stylex.props(styles.input)}
        />
        <button type="button" disabled={isSending} onClick={handleSubmit} {...stylex.props(styles.sendBtn)} aria-label="Send message">
          <Send size={14} />
        </button>
      </div>
    </aside>
  );
};
