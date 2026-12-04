import React, { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Check, Copy, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { DatasetTrainingRow } from '../types/research';

const styles = stylex.create({
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '22px',
  },
  cardOchre: {
    backgroundColor: colors.bgCardOchre,
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    marginBottom: '12px',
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
    fontSize: '19px',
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
  reviewBody: {
    fontSize: '13.5px',
    lineHeight: 1.65,
    color: colors.textPrimary,
    whiteSpace: 'pre-wrap',
  },
  citeChip: {
    display: 'inline-block',
    marginInline: '2px',
    padding: '1px 7px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardSage,
    color: colors.textPrimary,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '11px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tableWrap: {
    overflowX: 'auto',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '12px',
    backgroundColor: colors.bgCard,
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
    backgroundColor: colors.bgCardOchreSoft,
    color: colors.textPrimary,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '10.5px',
    textTransform: 'uppercase',
  },
  td: {
    padding: '9px 12px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: colors.borderCrisp,
    color: colors.textPrimary,
    verticalAlign: 'top',
  },
  splitGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: '16px',
  },
  sageBox: {
    backgroundColor: colors.bgCardSageSoft,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    padding: '16px',
    fontSize: '13px',
    lineHeight: 1.55,
    color: colors.textPrimary,
  },
  codeBox: {
    backgroundColor: colors.codeBg,
    color: colors.codeText,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    padding: '14px',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '11.5px',
    lineHeight: 1.5,
    overflowX: 'auto',
    maxHeight: '360px',
    whiteSpace: 'pre',
    margin: 0,
  },
});

interface AgentBentoGridProps {
  runId: string | null;
  litReview: string;
  datasetsTraining: DatasetTrainingRow[];
  auditChecklist: string;
  pytestScript: string;
  onClickCitation: (paperId: string) => void;
  onExportWorkspace: (target: 'docs' | 'sheets') => void;
  onDownloadFormat: (fmt: 'py' | 'ipynb') => void;
}

export const AgentBentoGrid: React.FC<AgentBentoGridProps> = ({
  runId,
  litReview,
  datasetsTraining,
  auditChecklist,
  pytestScript,
  onClickCitation,
  onExportWorkspace,
  onDownloadFormat,
}) => {
  const [copied, setCopied] = useState(false);

  const renderInline = (line: string) => {
    const tokens = line.split(/(\[[a-zA-Z0-9_.-]+\]|\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((part, idx) => {
      const cite = part.match(/^\[([a-zA-Z0-9_.-]+)\]$/);
      if (cite) {
        return (
          <button
            key={`${cite[1]}_${idx}`}
            type="button"
            {...stylex.props(styles.citeChip)}
            onClick={() => onClickCitation(cite[1])}
            title="Inspect provenance in Knowledge Graph"
          >
            [{cite[1]}]
          </button>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={idx}>{part.slice(1, -1)}</code>;
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const renderMarkdownWithCitations = (text: string) => {
    if (!text) return 'Run the multi-agent pipeline to compile a citation-grounded literature review.';
    return text.split('\n').map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={i} style={{ height: '6px' }} />;
      if (trimmed.startsWith('## ')) {
        return (
          <h3 key={i} style={{ margin: '12px 0 4px 0', fontSize: '15px', fontWeight: 700 }}>
            {renderInline(trimmed.slice(3))}
          </h3>
        );
      }
      if (trimmed.startsWith('### ') || trimmed.startsWith('#### ')) {
        return (
          <h4 key={i} style={{ margin: '10px 0 4px 0', fontSize: '13.5px', fontWeight: 700 }}>
            {renderInline(trimmed.replace(/^#+\s+/, ''))}
          </h4>
        );
      }
      if (trimmed.startsWith('- ')) {
        return (
          <div key={i} style={{ paddingLeft: '14px', marginBottom: '4px' }}>
            • {renderInline(trimmed.slice(2))}
          </div>
        );
      }
      return (
        <p key={i} style={{ margin: '0 0 6px 0' }}>
          {renderInline(trimmed)}
        </p>
      );
    });
  };

  const copyCode = async () => {
    if (!pytestScript) return;
    await navigator.clipboard.writeText(pytestScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div {...stylex.props(styles.stack)}>
      {/* 1. LITERATURE REVIEW & REFERENCES CARD */}
      <section {...stylex.props(styles.card)}>
        <div {...stylex.props(styles.cardHeader)}>
          <div>
            <div {...stylex.props(styles.eyebrow)}>AGENT 03 · LITERATURE REVIEW &amp; PROVENANCE</div>
            <h2 {...stylex.props(styles.title)}>Synthesized Review &amp; References</h2>
          </div>
          <button
            type="button"
            disabled={!runId}
            {...stylex.props(styles.pillBtn, styles.pillActive)}
            onClick={() => onExportWorkspace('docs')}
          >
            <FileText size={14} /> Export to Google Docs
          </button>
        </div>
        <div {...stylex.props(styles.reviewBody)}>{renderMarkdownWithCitations(litReview)}</div>
      </section>

      {/* 2. DATASETS & TRAINING MATRIX CARD */}
      <section {...stylex.props(styles.card, styles.cardOchre)}>
        <div {...stylex.props(styles.cardHeader)}>
          <div>
            <div {...stylex.props(styles.eyebrow)}>AGENT 04 · DATASETS, SPLITS &amp; HYPERPARAMETERS</div>
            <h2 {...stylex.props(styles.title)}>Datasets &amp; Training Matrix</h2>
          </div>
          <button
            type="button"
            disabled={!runId}
            {...stylex.props(styles.pillBtn, styles.pillActive)}
            onClick={() => onExportWorkspace('sheets')}
          >
            <FileSpreadsheet size={14} /> Export to Google Sheets
          </button>
        </div>

        <div {...stylex.props(styles.tableWrap)}>
          <table {...stylex.props(styles.table)}>
            <thead>
              <tr>
                <th {...stylex.props(styles.th)}>Paper ID</th>
                <th {...stylex.props(styles.th)}>Dataset</th>
                <th {...stylex.props(styles.th)}>Split &amp; Preprocessing</th>
                <th {...stylex.props(styles.th)}>Architecture</th>
                <th {...stylex.props(styles.th)}>Hyperparameters &amp; Compute</th>
              </tr>
            </thead>
            <tbody>
              {datasetsTraining.length === 0 ? (
                <tr>
                  <td colSpan={5} {...stylex.props(styles.td)}>
                    Awaiting extraction from LangGraph Agent 04...
                  </td>
                </tr>
              ) : (
                datasetsTraining.map((row, idx) => (
                  <tr key={`${row.paper_id}_${idx}`}>
                    <td {...stylex.props(styles.td)}>
                      <button
                        type="button"
                        {...stylex.props(styles.citeChip)}
                        onClick={() => onClickCitation(row.paper_id)}
                      >
                        [{row.paper_id}]
                      </button>
                    </td>
                    <td {...stylex.props(styles.td)}>
                      <strong>{row.dataset}</strong>
                    </td>
                    <td {...stylex.props(styles.td)}>
                      <div>{row.split}</div>
                      <div style={{ fontSize: '11.5px', opacity: 0.8 }}>{row.preprocessing}</div>
                    </td>
                    <td {...stylex.props(styles.td)}>{row.architecture}</td>
                    <td {...stylex.props(styles.td)}>
                      <div>{row.hyperparameters}</div>
                      <div style={{ fontSize: '11.5px', opacity: 0.8 }}>{row.compute}</div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. VERIFICATION & TEST PLAN CARD (SPLIT BENTO LAYOUT) */}
      <section {...stylex.props(styles.card)}>
        <div {...stylex.props(styles.cardHeader)}>
          <div>
            <div {...stylex.props(styles.eyebrow)}>AGENT 05 · VERIFICATION &amp; TEST PLAN</div>
            <h2 {...stylex.props(styles.title)}>Reproducibility Audit &amp; Executable Pytest Suite</h2>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" disabled={!pytestScript} {...stylex.props(styles.pillBtn)} onClick={copyCode}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy Pytest'}
            </button>
            <button
              type="button"
              disabled={!runId}
              {...stylex.props(styles.pillBtn)}
              onClick={() => onDownloadFormat('py')}
            >
              <Download size={13} /> test_reproducibility.py
            </button>
            <button
              type="button"
              disabled={!runId}
              {...stylex.props(styles.pillBtn, styles.pillActive)}
              onClick={() => onDownloadFormat('ipynb')}
            >
              <Download size={13} /> verification_suite.ipynb
            </button>
          </div>
        </div>

        <div {...stylex.props(styles.splitGrid)}>
          <div {...stylex.props(styles.sageBox)}>
            <div {...stylex.props(styles.eyebrow)}>AUDIT &amp; REPRODUCTION CHECKLIST</div>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: '6px' }}>
              {auditChecklist ||
                'Generates dataset integrity checks, train/test overlap leakage tests, and baseline parity verification.'}
            </div>
          </div>

          <div style={{ minWidth: 0 }}>
            <pre {...stylex.props(styles.codeBox)}>
              {pytestScript || '# Executable test_reproducibility.py will appear here after pipeline run.'}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};
