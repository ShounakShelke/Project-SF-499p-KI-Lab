import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Play,
  PlugZap,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BridgeHealth,
  DocFileType,
  EngineMode,
  KIDocumentRecord,
  PipelineConfig,
  StageAuditEntry,
  StudioTab,
  TextMetrics,
} from '../types';
import { DEFAULT_PIPELINE_CONFIG } from '../engine/deterministicPipeline';
import { detectFileType, processDocxInPlace, triggerBlobDownload } from '../engine/fileHandlers';
import { computeWordDiff } from '../engine/metricsScorer';
import { runHybridPipeline } from '../services/aiRouter';
import { saveKIDocument } from '../services/storageAdapter';
import type { PaperMetadata } from '../../types/research';
import {
  BulkZipTab,
  CitationStudioTab,
  CodeHumanizerTab,
  PipelineInspectorTab,
  SavedDraftsTab,
} from './KIStudioSubTabs';

interface KIStudioWorkspaceProps {
  initialTab?: StudioTab;
  initialText?: string;
  initialFile?: File | null;
  onConsumeInitialFile?: () => void;
  activePapers: PaperMetadata[];
  activeRunId: string | null;
  oauthToken: string | null;
  bridgeHealth: BridgeHealth | null;
  engineMode: EngineMode;
  onOpenBridgeDrawer: () => void;
  zenMode: boolean;
  onToggleZen: () => void;
  onMetricsUpdate?: (m: { integrityPct: number; humanScore: number; watermarksPurged: number }) => void;
  isReadOnly?: boolean;
}

const SAMPLE_PROSE = `It is worth noting that in today's fast-paced world, leveraging large language models plays a crucial role in academic research. Furthermore, experimental results show that our methodology achieves 94.2% accuracy on the benchmark dataset [1, 2]. Additionally, the equation $E = mc^2$ and \\cite{vaswani2017} remain fully protected during processing.\u200B`;

export const KIStudioWorkspace: React.FC<KIStudioWorkspaceProps> = ({
  initialTab = 'document',
  initialText = '',
  initialFile = null,
  onConsumeInitialFile,
  activePapers,
  activeRunId,
  oauthToken,
  bridgeHealth,
  engineMode,
  onOpenBridgeDrawer,
  zenMode,
  onToggleZen: _onToggleZen,
  onMetricsUpdate,
  isReadOnly = false,
}) => {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [config, setConfig] = useState<PipelineConfig>(DEFAULT_PIPELINE_CONFIG);
  const [filename, setFilename] = useState('draft_manuscript.tex');
  const [fileType, setFileType] = useState<DocFileType>('tex');
  const [inputText, setInputText] = useState(initialText || SAMPLE_PROSE);
  const [outputText, setOutputText] = useState('');
  const [docxBlobOut, setDocxBlobOut] = useState<Blob | null>(null);
  const [docxParagraphs, setDocxParagraphs] = useState<number>(0);

  const [beforeMetrics, setBeforeMetrics] = useState<TextMetrics | null>(null);
  const [afterMetrics, setAfterMetrics] = useState<TextMetrics | null>(null);
  const [auditLog, setAuditLog] = useState<StageAuditEntry[]>([]);
  const [providerLabel, setProviderLabel] = useState('Pure Deterministic (Browser RAM)');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'diff'>('split');
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [zeroRetention, setZeroRetention] = useState(true);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialText) {
      setInputText(initialText);
      if (initialText.includes('\\begin{') || initialText.includes('\\cite{')) {
        setFileType('tex');
        setFilename('pasted_paper.tex');
      }
    }
  }, [initialText]);

  const handleLoadFile = async (file: File) => {
    const ftype = detectFileType(file.name);
    setFilename(file.name);
    setFileType(ftype);
    setDocxBlobOut(null);
    setStatusNote(null);

    if (ftype === 'docx') {
      setTab('document');
      setProcessing(true);
      try {
        const res = await processDocxInPlace(file, config);
        setInputText(res.extractedBefore);
        setOutputText(res.extractedAfter);
        setDocxBlobOut(res.blob);
        setDocxParagraphs(res.paragraphCount);
        setBeforeMetrics(res.result.beforeMetrics);
        setAfterMetrics(res.result.afterMetrics);
        setAuditLog(res.result.auditLog);
        setProviderLabel('In-Place OOXML DOCX Engine (Zero-AI)');
        setStatusNote(
          `Processed ${file.name} (${res.paragraphCount} paragraphs, ${res.metadataPurged} metadata stamps purged, styles/tables intact).`,
        );
        onMetricsUpdate?.({
          integrityPct: res.result.afterMetrics.integrityPass ? 100 : 88,
          humanScore: res.result.afterMetrics.humanScore,
          watermarksPurged: res.result.watermarksPurged,
        });
      } catch (err) {
        setStatusNote(err instanceof Error ? err.message : 'DOCX processing failed.');
      } finally {
        setProcessing(false);
      }
      return;
    }

    if (ftype === 'zip') {
      setTab('zip');
      return;
    }

    const txt = await file.text();
    setInputText(txt);
    if (ftype === 'code') {
      setTab('code');
    } else {
      setTab('document');
      setStatusNote(`Loaded ${file.name} (${txt.length.toLocaleString()} chars). Click Run KI-Studio.`);
    }
  };

  useEffect(() => {
    if (initialFile) {
      void handleLoadFile(initialFile);
      onConsumeInitialFile?.();
    }
  }, [initialFile]);

  const handleRun = async () => {
    if (!inputText.trim()) return;
    setProcessing(true);
    setStatusNote(null);
    try {
      const res = await runHybridPipeline({
        inputText,
        fileType,
        mode: engineMode,
        config,
        oauthToken,
      });
      setOutputText(res.outputText);
      setBeforeMetrics(res.beforeMetrics);
      setAfterMetrics(res.afterMetrics);
      setAuditLog(res.auditLog);
      setProviderLabel(res.providerLabel);
      setStatusNote(res.aiNote || `Completed 15 stages · ${res.lockedCount} tokens locked · ${res.watermarksPurged} watermarks purged.`);
      onMetricsUpdate?.({
        integrityPct: res.afterMetrics.integrityPass ? 100 : 85,
        humanScore: res.afterMetrics.humanScore,
        watermarksPurged: res.watermarksPurged,
      });

      if (!zeroRetention && !isReadOnly) {
        await saveKIDocument({
          session_id: activeRunId,
          title: filename,
          filename,
          file_type: fileType,
          mode: engineMode,
          register_name: config.register,
          status: 'draft',
          input_text: inputText,
          output_text: res.outputText,
          metrics_json: { before: res.beforeMetrics, after: res.afterMetrics },
          pipeline_config_json: config,
          audit_log_json: res.auditLog,
        });
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveDraft = async () => {
    if (isReadOnly) {
      setStatusNote('Guest mode is read-only. Sign in as Admin to save drafts.');
      return;
    }
    if (!outputText) return;
    const saved = await saveKIDocument({
      session_id: activeRunId,
      title: filename.replace(/\.[^.]+$/, '') || 'KI-Studio Draft',
      filename,
      file_type: fileType,
      mode: engineMode,
      register_name: config.register,
      status: 'draft',
      input_text: inputText,
      output_text: outputText,
      metrics_json: { before: beforeMetrics || undefined, after: afterMetrics || undefined },
      pipeline_config_json: config,
      audit_log_json: auditLog,
    });
    setStatusNote(`Saved draft "${saved.item.title}" to ${saved.backend.toUpperCase()}.`);
  };

  const handleClear = () => {
    setInputText('');
    setOutputText('');
    setDocxBlobOut(null);
    setDocxParagraphs(0);
    setBeforeMetrics(null);
    setAfterMetrics(null);
    setAuditLog([]);
    setFilename('untitled.tex');
    setStatusNote(null);
    setViewMode('split');
    setProviderLabel('Pure Deterministic (Browser RAM)');
  };

  const handleDownloadOutput = () => {
    if (fileType === 'docx' && docxBlobOut) {
      triggerBlobDownload(docxBlobOut, `ki_${filename}`);
      return;
    }
    const blob = new Blob([outputText || inputText], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `ki_${filename}`);
  };

  const diffChunks = useMemo(() => {
    if (viewMode !== 'diff' || !outputText) return [];
    return computeWordDiff(inputText, outputText);
  }, [viewMode, inputText, outputText]);

  const shellStyle: React.CSSProperties = zenMode
    ? {
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        padding: '18px',
        overflowY: 'auto',
        background: 'var(--ki-canvas)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }
    : {
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      };

  const tabBtn = (active: boolean): React.CSSProperties => ({
    padding: '8px 14px',
    borderRadius: '999px',
    border: active ? '1px solid var(--ki-warm)' : '1px solid var(--ki-glass-border)',
    background: active ? 'rgba(244, 206, 159, 0.22)' : 'rgba(142, 184, 216, 0.06)',
    color: 'var(--ki-text)',
    fontSize: '12px',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
  });

  return (
    <section style={shellStyle} aria-label="KI-Studio Workspace">
      <input
        ref={fileRef}
        type="file"
        accept=".tex,.docx,.md,.txt,.zip,.py,.ts,.js,.cpp,.java,.go,.rs,.sql"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadFile(f);
          e.target.value = '';
        }}
      />

      {/* Maximized Studio Header */}
      <div
        className="liquid-glass"
        style={{
          borderRadius: '20px',
          padding: '16px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)', letterSpacing: '0.09em' }}>
            15-STAGE HYBRID PROCESSOR · {zeroRetention ? 'TRANSIENT RAM ONLY' : 'DB AUTO-SAVE ON'}
          </div>
          <h1 style={{ margin: '2px 0 0', fontFamily: 'var(--ki-font-display)', fontSize: '24px', letterSpacing: '-0.025em' }}>
            KI-Studio
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <button type="button" style={tabBtn(false)} onClick={onOpenBridgeDrawer}>
            <span
              className="status-dot-pulse"
              style={{
                display: 'inline-block',
                width: '7px',
                height: '7px',
                borderRadius: '999px',
                marginRight: '6px',
                background: bridgeHealth?.ok ? '#34D399' : '#F4CE9F',
              }}
            />
            <PlugZap size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
            {engineMode === 'deterministic' ? 'Deterministic' : engineMode === 'agy' ? 'agy Terminal' : engineMode === 'gemini_bridge' ? 'Local Gemini' : 'Gemini Direct'}
          </button>

          <button
            type="button"
            style={tabBtn(!zeroRetention)}
            onClick={() => setZeroRetention((z) => !z)}
            title="Toggle Zero-Retention RAM mode vs auto-save to RedAnt93"
          >
            <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
            {zeroRetention ? 'Zero-Retention' : 'Auto-Save DB'}
          </button>
        </div>
      </div>

      {/* Gliding Sub-Tab Strip */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        {([
          ['document', 'Document Studio'],
          ['code', 'Code Comments'],
          ['zip', 'Bulk ZIP'],
          ['citations', 'Citation Studio'],
          ['inspector', '15-Stage Inspector'],
          ['drafts', 'Saved Drafts'],
        ] as Array<[StudioTab, string]>).map(([id, label]) => (
          <button key={id} type="button" style={tabBtn(tab === id)} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {statusNote && (
        <div
          className="liquid-glass"
          style={{
            borderRadius: '14px',
            padding: '10px 14px',
            fontSize: '12.5px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            borderColor: 'rgba(182,206,224,0.34)',
          }}
        >
          <span>{statusNote}</span>
          <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-warm)' }}>
            {providerLabel}
          </span>
        </div>
      )}

      {tab === 'code' ? (
        <CodeHumanizerTab />
      ) : tab === 'zip' ? (
        <BulkZipTab config={config} />
      ) : tab === 'citations' ? (
        <CitationStudioTab activePapers={activePapers} activeRunId={activeRunId} isReadOnly={isReadOnly} />
      ) : tab === 'inspector' ? (
        <PipelineInspectorTab config={config} onChangeConfig={setConfig} auditLog={auditLog} isReadOnly={isReadOnly} />
      ) : tab === 'drafts' ? (
        <SavedDraftsTab
          isReadOnly={isReadOnly}
          onLoadDraft={(doc: KIDocumentRecord) => {
            setFilename(doc.filename);
            setFileType(doc.file_type);
            setInputText(doc.input_text);
            setOutputText(doc.output_text);
            setBeforeMetrics(doc.metrics_json?.before || null);
            setAfterMetrics(doc.metrics_json?.after || null);
            setAuditLog(doc.audit_log_json || []);
            setTab('document');
          }}
        />
      ) : (
        <>
          {/* Controls Toolbar */}
          <div
            className="liquid-glass"
            style={{
              borderRadius: '16px',
              padding: '12px 16px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <button type="button" style={tabBtn(false)} onClick={() => fileRef.current?.click()}>
                <Upload size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
                Upload .tex / .docx / .md
              </button>
              <select
                value={fileType}
                aria-label="Document format"
                onChange={(e) => setFileType(e.target.value as DocFileType)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '999px',
                  border: '1px solid var(--ki-glass-border)',
                  background: 'rgba(6, 12, 20, 0.35)',
                  color: 'var(--ki-text)',
                  fontFamily: 'var(--ki-font-mono)',
                  fontSize: '11.5px',
                }}
              >
                <option value="tex">LaTeX (.tex)</option>
                <option value="docx">Word (.docx)</option>
                <option value="md">Markdown (.md)</option>
                <option value="txt">Plain Text (.txt)</option>
              </select>
              <select
                value={config.register}
                aria-label="Writing register"
                onChange={(e) => setConfig({ ...config, register: e.target.value as PipelineConfig['register'] })}
                style={{
                  padding: '7px 10px',
                  borderRadius: '999px',
                  border: '1px solid var(--ki-glass-border)',
                  background: 'rgba(6, 12, 20, 0.35)',
                  color: 'var(--ki-text)',
                  fontSize: '12px',
                }}
              >
                <option value="academic">Academic IEEE/ACM</option>
                <option value="medical">Medical / Clinical</option>
                <option value="technical">Technical Eng.</option>
                <option value="editorial">Editorial Prose</option>
              </select>
              <label style={{ fontSize: '11.5px', fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                INTENSITY {Math.round(config.intensity * 100)}%
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={config.intensity}
                  onChange={(e) => setConfig({ ...config, intensity: Number(e.target.value) })}
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <button type="button" style={tabBtn(viewMode === 'split')} onClick={() => setViewMode('split')}>Split</button>
              <button type="button" style={tabBtn(viewMode === 'diff')} onClick={() => setViewMode('diff')}>Diff</button>
              <button
                type="button"
                onClick={handleClear}
                title="Clear editor, output, and telemetry"
                style={{
                  ...tabBtn(false),
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  color: 'var(--ki-muted)',
                }}
              >
                <Trash2 size={13} />
                Clear
              </button>
              <button
                type="button"
                disabled={processing || !inputText.trim()}
                onClick={() => void handleRun()}
                className="toggle-squash"
                style={{
                  padding: '9px 18px',
                  borderRadius: '11px',
                  border: 'none',
                  background: 'var(--ki-warm)',
                  color: '#081018',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  cursor: inputText.trim() ? 'pointer' : 'not-allowed',
                  opacity: inputText.trim() ? 1 : 0.55,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {processing ? <Sparkles size={14} /> : <Play size={14} />}
                {processing ? 'Processing...' : 'Run KI-Studio'}
              </button>
            </div>
          </div>

          {/* Square-type Shield & Telemetry Strip */}
          {afterMetrics ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                {(() => {
                  const riskColor =
                    afterMetrics.aiRiskScore >= 52
                      ? 'var(--ki-danger)'
                      : afterMetrics.aiRiskScore >= 28
                        ? 'var(--ki-warn)'
                        : 'var(--ki-ok)';
                  const cards: Array<[string, string, string?]> = [
                    ['AI Risk Score', `${beforeMetrics?.aiRiskScore ?? '—'}% → ${afterMetrics.aiRiskScore}%`, riskColor],
                    ['Verdict', afterMetrics.aiVerdict, riskColor],
                    ['Human Index', `${beforeMetrics?.humanScore ?? '—'} → ${afterMetrics.humanScore}`],
                    ['Burstiness (σ/μ)', `${beforeMetrics?.burstiness ?? '—'} → ${afterMetrics.burstiness}`],
                    ['Lexical MATTR', `${beforeMetrics?.lexicalDiversityTTR ?? '—'} → ${afterMetrics.lexicalDiversityTTR}`],
                    ['Token Lock', afterMetrics.integrityPass ? `${afterMetrics.lockedTokensCount} OK` : 'ROLLBACK', afterMetrics.integrityPass ? 'var(--ki-sky-soft)' : 'var(--ki-danger)'],
                  ];
                  return cards.map(([label, val, color]) => (
                    <div
                      key={label}
                      className="liquid-glass"
                      style={{
                        borderRadius: '14px',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        minHeight: '78px',
                      }}
                    >
                      <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10px', color: 'var(--ki-muted)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                        {label}
                      </div>
                      <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '19px', fontWeight: 700, marginTop: '6px', color: color || 'var(--ki-text)' }}>
                        {val}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {(beforeMetrics?.detectedSignals?.length || afterMetrics.detectedSignals.length) ? (
                <div
                  className="liquid-glass-subtle"
                  style={{
                    borderRadius: '14px',
                    padding: '10px 14px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '11.5px',
                  }}
                >
                  <span style={{ fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)', fontSize: '10.5px' }}>
                    SIGNALS ({beforeMetrics?.aiSignalCount ?? 0} → {afterMetrics.aiSignalCount}):
                  </span>
                  {afterMetrics.detectedSignals.length > 0 ? (
                    afterMetrics.detectedSignals.map((sig) => (
                      <span
                        key={sig}
                        style={{
                          padding: '3px 9px',
                          borderRadius: '8px',
                          border: '1px solid var(--ki-glass-border)',
                          background: 'rgba(248, 113, 113, 0.12)',
                          color: 'var(--ki-text)',
                          fontFamily: 'var(--ki-font-mono)',
                          fontSize: '10.5px',
                        }}
                      >
                        {sig}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: 'var(--ki-ok)', fontFamily: 'var(--ki-font-mono)', fontSize: '11px' }}>
                      No major AI formulaic signals remaining.
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              {/* Compact square-type Shield & quick format upload card */}
              <div
                className="liquid-glass"
                style={{
                  borderRadius: '16px',
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '12px',
                      border: '1px solid var(--ki-glass-border)',
                      background: 'linear-gradient(145deg, rgba(111, 162, 200, 0.34), rgba(29, 76, 114, 0.42))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
                      flexShrink: 0,
                    }}
                  >
                    <ShieldCheck size={22} style={{ color: 'var(--ki-sky-soft)' }} />
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10px', color: 'var(--ki-muted)', letterSpacing: '0.06em' }}>
                      SHIELD READY
                    </div>
                    <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '15px', fontWeight: 700 }}>
                      {inputText.trim() ? 'Ready to Analyze' : 'Drop or Paste Text'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', justifyContent: 'flex-end' }}>
                  {['+.tex', '+.docx', '+.zip'].map((ext) => (
                    <button
                      key={ext}
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      style={{
                        padding: '5px 9px',
                        borderRadius: '9px',
                        border: '1px solid var(--ki-glass-border)',
                        background: 'rgba(142, 184, 216, 0.12)',
                        color: 'var(--ki-text)',
                        fontFamily: 'var(--ki-font-mono)',
                        fontSize: '10.5px',
                        cursor: 'pointer',
                      }}
                    >
                      {ext}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Split-Pane Editor or Word Diff */}
          {viewMode === 'diff' && outputText ? (
            <div className="liquid-glass" style={{ borderRadius: '18px', padding: '18px', minHeight: '360px', maxHeight: '540px', overflowY: 'auto' }}>
              <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)', marginBottom: '10px' }}>
                WORD-LEVEL DIFF ({filename})
              </div>
              <div style={{ fontSize: '13.5px', lineHeight: 1.75, whiteSpace: 'pre-wrap' }}>
                {diffChunks.map((part, i) => (
                  <span key={i} className={part.added ? 'diff-add' : part.removed ? 'diff-del' : undefined}>
                    {part.value}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px' }}>
              <div
                className="liquid-glass"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleLoadFile(f);
                }}
                style={{ borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
                  <span>INPUT · {filename}{docxParagraphs ? ` (${docxParagraphs} paras)` : ''}</span>
                  <span>{inputText.length.toLocaleString()} chars</span>
                </div>
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  aria-label="KI-Studio Input Text"
                  placeholder="Paste text/LaTeX or drag & drop .tex / .docx / .md / .zip..."
                  className="ki-glass-input"
                  style={{
                    minHeight: '390px',
                    width: '100%',
                    borderRadius: '12px',
                    padding: '12px',
                    fontFamily: 'var(--ki-font-mono)',
                    fontSize: '12.5px',
                    lineHeight: 1.6,
                    resize: 'vertical',
                  }}
                />
              </div>

              <div className="liquid-glass" style={{ borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
                    KI-STUDIO OUTPUT · {outputText.length.toLocaleString()} chars
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      disabled={!outputText}
                      style={{ ...tabBtn(false), padding: '5px 10px', fontSize: '11px' }}
                      onClick={async () => {
                        await navigator.clipboard?.writeText(outputText);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1600);
                      }}
                    >
                      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      disabled={!outputText || isReadOnly}
                      title={isReadOnly ? 'Read-only Guest mode' : 'Save Draft'}
                      style={{ ...tabBtn(false), padding: '5px 10px', fontSize: '11px', opacity: isReadOnly ? 0.5 : 1 }}
                      onClick={() => void handleSaveDraft()}
                    >
                      <Save size={12} /> Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={!outputText}
                      style={{ ...tabBtn(true), padding: '5px 10px', fontSize: '11px' }}
                      onClick={handleDownloadOutput}
                    >
                      <Download size={12} /> Export {fileType === 'docx' ? '.docx' : `.${fileType}`}
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  value={outputText}
                  aria-label="KI-Studio Output Text"
                  placeholder="Refined output appears here with AI risk scoring and locked-token protection..."
                  className="ki-glass-input"
                  style={{
                    minHeight: '390px',
                    width: '100%',
                    borderRadius: '12px',
                    padding: '12px',
                    fontFamily: 'var(--ki-font-mono)',
                    fontSize: '12.5px',
                    lineHeight: 1.6,
                    resize: 'vertical',
                  }}
                />
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
