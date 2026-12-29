import React, { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  Download,
  FileSpreadsheet,
  FileText,
  HardDriveUpload,
  History,
  MessageSquare,
  Moon,
  Plus,
  Save,
  Settings,
  Sun,
} from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { LLMStatusInfo, ModelChoice, ThinkingLevel } from '../types/research';

const styles = stylex.create({
  bar: {
    position: 'fixed',
    top: '14px',
    left: 'calc(50% + 37px)',
    transform: 'translateX(-50%)',
    width: 'min(1340px, calc(96vw - 74px))',
    minHeight: '56px',
    backgroundColor: colors.bgFloatingBar,
    backdropFilter: 'blur(14px)',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    paddingInline: '18px',
    paddingBlock: '6px',
    zIndex: 60,
    boxSizing: 'border-box',
    flexWrap: 'wrap',
  },
  group: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    fontWeight: 700,
    fontSize: '13px',
    letterSpacing: '0.06em',
    cursor: 'pointer',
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
    padding: '6px 12px',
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
  selectPill: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '999px',
    padding: '6px 11px',
    fontSize: '12px',
    fontWeight: 600,
    backgroundColor: colors.bgCard,
    color: colors.textPrimary,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  statusDotWrap: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '6px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCard,
    cursor: 'default',
  },
  statusTooltip: {
    position: 'absolute',
    top: '38px',
    right: 0,
    width: '240px',
    padding: '10px 12px',
    borderRadius: '12px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCard,
    color: colors.textPrimary,
    fontSize: '11.5px',
    lineHeight: 1.45,
    zIndex: 90,
    boxShadow: '0 10px 24px rgba(0,0,0,0.16)',
  },
  modelPopover: {
    position: 'absolute',
    top: '42px',
    left: 0,
    width: '270px',
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    zIndex: 85,
    boxShadow: '0 10px 28px rgba(0,0,0,0.16)',
  },
  dropdownWrap: {
    position: 'relative',
  },
  dropdownMenu: {
    position: 'absolute',
    top: '42px',
    right: 0,
    width: '236px',
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    padding: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    zIndex: 80,
    boxShadow: '0 10px 28px rgba(0,0,0,0.14)',
  },
  menuItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 10px',
    borderRadius: '8px',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: colors.textPrimary,
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'left',
    width: '100%',
    fontFamily: 'inherit',
  },
  menuDivider: {
    height: '1px',
    backgroundColor: colors.borderCrisp,
    opacity: 0.2,
    marginBlock: '4px',
  },
});

interface FloatingTopBarProps {
  isDark: boolean;
  onToggleDark: () => void;
  page: 'workspace' | 'history' | 'settings';
  onSetPage: (page: 'workspace' | 'history' | 'settings') => void;
  model: ModelChoice;
  onChangeModel: (m: ModelChoice) => void;
  thinking: ThinkingLevel;
  onChangeThinking: (t: ThinkingLevel) => void;
  chatOpen: boolean;
  onToggleChat: () => void;
  onNewSurvey: () => void;
  runId: string | null;
  oauthToken: string | null;
  llmStatus: LLMStatusInfo | null;
  onDownloadFormat: (fmt: 'nodes_csv' | 'edges_csv' | 'graph_json' | 'py' | 'ipynb' | 'zip') => void;
  onExportWorkspace: (target: 'drive' | 'docs' | 'sheets') => void;
  onSaveSession: () => void;
}

export const FloatingTopBar: React.FC<FloatingTopBarProps> = ({
  isDark,
  onToggleDark,
  page,
  onSetPage,
  model,
  onChangeModel,
  thinking,
  onChangeThinking,
  chatOpen,
  onToggleChat,
  onNewSurvey,
  runId,
  oauthToken,
  llmStatus,
  onDownloadFormat,
  onExportWorkspace,
  onSaveSession,
}) => {
  const [exportOpen, setExportOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [statusHover, setStatusHover] = useState(false);

  const isOAuth = Boolean(oauthToken);
  const isOffline = !isOAuth && llmStatus?.provider === 'offline_synthesizer';
  const dotColor = isOAuth ? '#22C55E' : isOffline ? '#9CA3AF' : '#F59E0B';
  const statusTitle = isOAuth
    ? 'Google OAuth Active'
    : isOffline
      ? 'Offline Synthesizer'
      : 'Local Apple On-Device Model';
  const statusDetail = isOAuth
    ? `Connected via Google OAuth 2.0 (${llmStatus?.model || `gemini-4-${model}`})`
    : llmStatus?.reason || 'Using local macOS Apple FoundationModels fallback when unauthenticated.';

  const modelLabelMap: Record<ModelChoice, string> = {
    hydrogen: 'Gemini 4 Hydrogen',
    neon: 'Gemini 4 Neon',
    carbon: 'Gemini 4 Carbon',
    argon: 'Gemini 4 Argon',
  };

  return (
    <header {...stylex.props(styles.bar)}>
      <div {...stylex.props(styles.group)}>
        <div {...stylex.props(styles.brand)} onClick={() => onSetPage('workspace')}>
          {/* Research Papers + Knowledge Graph Logo */}
          <svg width="32" height="26" viewBox="0 0 28 22" aria-hidden="true">
            <rect x="2" y="2" width="13" height="17" rx="2.5" fill="#D3E1DC" stroke="currentColor" strokeWidth="1.4" />
            <line x1="5" y1="6.5" x2="11" y2="6.5" stroke="currentColor" strokeWidth="1.2" />
            <line x1="5" y1="9.5" x2="10" y2="9.5" stroke="currentColor" strokeWidth="1.2" />
            <line x1="14" y1="11" x2="21" y2="6" stroke="currentColor" strokeWidth="1.3" />
            <line x1="14" y1="11" x2="22" y2="15" stroke="currentColor" strokeWidth="1.3" />
            <line x1="21" y1="6" x2="22" y2="15" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="14" cy="11" r="2.6" fill="#E5CE9A" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="21" cy="6" r="2.6" fill="#1E463A" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="22" cy="15" r="2.6" fill="#E5CE9A" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
            <span style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Project-SF-499p-KI-Lab
            </span>
            <span style={{ fontSize: '11px', fontFamily: 'ui-monospace, monospace', opacity: 0.8 }}>
              KI-LAB · KG &amp; STUDIO
            </span>
          </div>
        </div>

        <div {...stylex.props(styles.dropdownWrap)}>
          <button
            type="button"
            {...stylex.props(styles.pillBtn)}
            onClick={() => setModelMenuOpen((v) => !v)}
          >
            {modelLabelMap[model]} · {thinking.toUpperCase()} ▾
          </button>
          {modelMenuOpen && (
            <div {...stylex.props(styles.modelPopover)} onMouseLeave={() => setModelMenuOpen(false)}>
              <div>
                <div style={{ fontSize: '10px', fontFamily: 'ui-monospace, monospace', opacity: 0.7, marginBottom: '6px' }}>
                  MODEL
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(['hydrogen', 'neon', 'carbon', 'argon'] as ModelChoice[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      {...stylex.props(styles.pillBtn, model === m && styles.pillActive)}
                      onClick={() => onChangeModel(m)}
                    >
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', fontFamily: 'ui-monospace, monospace', opacity: 0.7, marginBottom: '6px' }}>
                  THINKING LEVEL
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(['low', 'medium', 'high', 'xhigh'] as ThinkingLevel[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      {...stylex.props(styles.pillBtn, thinking === t && styles.pillActive)}
                      onClick={() => onChangeThinking(t)}
                    >
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div {...stylex.props(styles.group)}>
        <button type="button" {...stylex.props(styles.pillBtn)} onClick={onNewSurvey}>
          <Plus size={14} />
          New Survey
        </button>

        <div {...stylex.props(styles.dropdownWrap)}>
          <button
            type="button"
            {...stylex.props(styles.pillBtn)}
            onClick={() => setExportOpen((v) => !v)}
          >
            <Download size={14} />
            Export ▾
          </button>
          {exportOpen && (
            <div {...stylex.props(styles.dropdownMenu)} onMouseLeave={() => setExportOpen(false)}>
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onSaveSession();
                  setExportOpen(false);
                }}
              >
                <Save size={13} /> Save Session to History
              </button>
              <div {...stylex.props(styles.menuDivider)} />
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onDownloadFormat('nodes_csv');
                  setExportOpen(false);
                }}
              >
                <Download size={13} /> Download nodes.csv
              </button>
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onDownloadFormat('edges_csv');
                  setExportOpen(false);
                }}
              >
                <Download size={13} /> Download edges.csv
              </button>
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onDownloadFormat('graph_json');
                  setExportOpen(false);
                }}
              >
                <Download size={13} /> Download graph.json
              </button>
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onDownloadFormat('zip');
                  setExportOpen(false);
                }}
              >
                <Download size={13} /> Full Bundle (.zip)
              </button>
              <div {...stylex.props(styles.menuDivider)} />
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onExportWorkspace('drive');
                  setExportOpen(false);
                }}
              >
                <HardDriveUpload size={13} /> Push Bundle to Drive
              </button>
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onExportWorkspace('docs');
                  setExportOpen(false);
                }}
              >
                <FileText size={13} /> Export Review to Docs
              </button>
              <button
                type="button"
                disabled={!runId}
                {...stylex.props(styles.menuItem)}
                onClick={() => {
                  onExportWorkspace('sheets');
                  setExportOpen(false);
                }}
              >
                <FileSpreadsheet size={13} /> Export Matrix to Sheets
              </button>
            </div>
          )}
        </div>

        <div
          {...stylex.props(styles.statusDotWrap)}
          onMouseEnter={() => setStatusHover(true)}
          onMouseLeave={() => setStatusHover(false)}
          aria-label={statusTitle}
        >
          <span
            style={{
              width: '11px',
              height: '11px',
              borderRadius: '999px',
              backgroundColor: dotColor,
              display: 'inline-block',
            }}
          />
          {statusHover && (
            <div {...stylex.props(styles.statusTooltip)}>
              <div style={{ fontWeight: 700, marginBottom: '3px' }}>{statusTitle}</div>
              <div style={{ opacity: 0.85 }}>{statusDetail}</div>
            </div>
          )}
        </div>

        <button type="button" {...stylex.props(styles.pillBtn)} onClick={onToggleDark} aria-label="Toggle Theme">
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
          {isDark ? 'Light' : 'Dark'}
        </button>

        <button
          type="button"
          {...stylex.props(styles.pillBtn, chatOpen && page === 'workspace' && styles.pillActive)}
          onClick={onToggleChat}
        >
          <MessageSquare size={14} />
          {chatOpen ? 'Hide Chat' : 'Gemini Chat'}
        </button>

        <button
          type="button"
          {...stylex.props(styles.pillBtn, page === 'history' && styles.pillActive)}
          onClick={() => onSetPage(page === 'history' ? 'workspace' : 'history')}
        >
          <History size={14} />
          History
        </button>

        <button
          type="button"
          {...stylex.props(styles.pillBtn, page === 'settings' && styles.pillActive)}
          onClick={() => onSetPage(page === 'settings' ? 'workspace' : 'settings')}
        >
          <Settings size={14} />
          Settings
        </button>
      </div>
    </header>
  );
};
