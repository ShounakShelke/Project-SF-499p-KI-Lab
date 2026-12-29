import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Copy,
  History,
  Home,
  LayoutGrid,
  LogOut,
  Moon,
  Network,
  Play,
  PlugZap,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import type {
  BridgeHealth,
  DocFileType,
  EngineMode,
  KIDocumentRecord,
  PipelineConfig,
  StageAuditEntry,
  TextMetrics,
} from '../ki-studio/types';
import { DEFAULT_PIPELINE_CONFIG } from '../ki-studio/engine/deterministicPipeline';
import { detectFileType, processDocxInPlace, triggerBlobDownload } from '../ki-studio/engine/fileHandlers';
import { computeWordDiff } from '../ki-studio/engine/metricsScorer';
import { runHybridPipeline } from '../ki-studio/services/aiRouter';
import { saveKIDocument } from '../ki-studio/services/storageAdapter';
import {
  BulkZipTab,
  CitationStudioTab,
  CodeHumanizerTab,
  PipelineInspectorTab,
  SavedDraftsTab,
} from '../ki-studio/components/KIStudioSubTabs';
import type { HistorySessionSummary, PaperMetadata, PipelineStepState, ResearchRunResponse } from '../types/research';

type MobileTab = 'home' | 'studio' | 'kg' | 'code' | 'more';
type MoreSub = 'menu' | 'citations' | 'zip' | 'inspector' | 'drafts' | 'history' | 'settings';

interface MobileAppWrapperProps {
  isDark: boolean;
  onToggleTheme: () => void;
  userRole?: 'admin' | 'guest';
  onSignOut?: () => void;
  steps: PipelineStepState[];
  runData: ResearchRunResponse | null;
  nodeCount: number;
  edgeCount: number;
  paperCount: number;
  isRunning: boolean;
  query: string;
  onChangeQuery: (q: string) => void;
  onRunPipeline: (override?: string) => void;
  recentSessions: HistorySessionSummary[];
  recentDocs: KIDocumentRecord[];
  bridgeHealth: BridgeHealth | null;
  engineMode: EngineMode;
  oauthToken: string | null;
  onOpenBridgeDrawer: () => void;
  onOpenSession: (id: string) => void;
  onExitToDesktop?: () => void;
  activePapers: PaperMetadata[];
  activeRunId: string | null;
  stats: { integrityPct: number; humanScore: number; watermarksPurged: number };
  onMetricsUpdate: (m: { integrityPct: number; humanScore: number; watermarksPurged: number }) => void;
  onNavigateDesktopPage?: (page: 'history' | 'settings') => void;
}

const SAMPLE_MOBILE = `It is worth noting that leveraging large language models plays a crucial role in modern research. Furthermore, our methodology achieves 94.2% accuracy [1, 2], keeping $E = mc^2$ and \\cite{vaswani2017} locked verbatim.\u200B`;

export const MobileAppWrapper: React.FC<MobileAppWrapperProps> = ({
  isDark,
  onToggleTheme,
  userRole = 'admin',
  onSignOut,
  steps,
  runData,
  nodeCount,
  edgeCount,
  paperCount,
  isRunning,
  query,
  onChangeQuery,
  onRunPipeline,
  recentSessions,
  recentDocs,
  bridgeHealth,
  engineMode,
  oauthToken,
  onOpenBridgeDrawer,
  onOpenSession,
  onExitToDesktop,
  activePapers,
  activeRunId,
  stats,
  onMetricsUpdate,
  onNavigateDesktopPage,
}) => {
  const [tab, setTab] = useState<MobileTab>('home');
  const [moreSub, setMoreSub] = useState<MoreSub>('menu');
  const [omnibar, setOmnibar] = useState('');

  // Mobile KI-Studio State
  const [studioView, setStudioView] = useState<'input' | 'output' | 'diff'>('input');
  const [config, setConfig] = useState<PipelineConfig>(DEFAULT_PIPELINE_CONFIG);
  const [filename, setFilename] = useState('mobile_draft.tex');
  const [fileType, setFileType] = useState<DocFileType>('tex');
  const [inputText, setInputText] = useState(SAMPLE_MOBILE);
  const [outputText, setOutputText] = useState('');
  const [docxBlob, setDocxBlob] = useState<Blob | null>(null);
  const [beforeM, setBeforeM] = useState<TextMetrics | null>(null);
  const [afterM, setAfterM] = useState<TextMetrics | null>(null);
  const [auditLog, setAuditLog] = useState<StageAuditEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleFilePick = async (file: File) => {
    const ft = detectFileType(file.name);
    setFilename(file.name);
    setFileType(ft);
    setDocxBlob(null);
    setTab('studio');

    if (ft === 'docx') {
      setBusy(true);
      try {
        const res = await processDocxInPlace(file, config);
        setInputText(res.extractedBefore);
        setOutputText(res.extractedAfter);
        setDocxBlob(res.blob);
        setBeforeM(res.result.beforeMetrics);
        setAfterM(res.result.afterMetrics);
        setAuditLog(res.result.auditLog);
        setStudioView('output');
        onMetricsUpdate({
          integrityPct: res.result.afterMetrics.integrityPass ? 100 : 88,
          humanScore: res.result.afterMetrics.humanScore,
          watermarksPurged: res.result.watermarksPurged,
        });
        showToast(`${file.name} processed · ${res.result.lockedCount} locked.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'DOCX failed');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (ft === 'zip') {
      setTab('more');
      setMoreSub('zip');
      return;
    }

    const txt = await file.text();
    setInputText(txt);
    setStudioView('input');
    if (ft === 'code') {
      setTab('code');
    } else {
      showToast(`Loaded ${file.name}`);
    }
  };

  const handleRunStudio = async () => {
    if (!inputText.trim() || busy) return;
    setBusy(true);
    try {
      const res = await runHybridPipeline({
        inputText,
        fileType,
        mode: engineMode,
        config,
        oauthToken,
      });
      setOutputText(res.outputText);
      setBeforeM(res.beforeMetrics);
      setAfterM(res.afterMetrics);
      setAuditLog(res.auditLog);
      setStudioView('output');
      onMetricsUpdate({
        integrityPct: res.afterMetrics.integrityPass ? 100 : 85,
        humanScore: res.afterMetrics.humanScore,
        watermarksPurged: res.watermarksPurged,
      });
      showToast(`15 stages done · ${res.lockedCount} locked.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!outputText) return;
    const saved = await saveKIDocument({
      session_id: activeRunId,
      title: filename.replace(/\.[^.]+$/, '') || 'Mobile Draft',
      filename,
      file_type: fileType,
      mode: engineMode,
      register_name: config.register,
      status: 'draft',
      input_text: inputText,
      output_text: outputText,
      metrics_json: { before: beforeM || undefined, after: afterM || undefined },
      pipeline_config_json: config,
      audit_log_json: auditLog,
    });
    showToast(`Saved to ${saved.backend.toUpperCase()}`);
  };

  const handleOmnibar = (e: React.FormEvent) => {
    e.preventDefault();
    const v = omnibar.trim();
    if (!v) {
      setTab('studio');
      return;
    }
    if (v.length > 80 || v.includes('\\cite') || v.includes('. ')) {
      setInputText(v);
      setFileType(v.includes('\\') ? 'tex' : 'txt');
      setTab('studio');
      setStudioView('input');
    } else {
      onChangeQuery(v);
      setTab('kg');
      onRunPipeline(v);
    }
    setOmnibar('');
  };

  const diffParts = useMemo(() => {
    if (studioView !== 'diff' || !outputText) return [];
    return computeWordDiff(inputText, outputText);
  }, [studioView, inputText, outputText]);

  const scoreRingPct = Math.max(12, Math.min(100, stats.humanScore || 60));
  const r = 24;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - scoreRingPct / 100);

  const tabTitles: Record<MobileTab, string> = {
    home: 'Horizon Hub',
    studio: 'KI-Studio',
    kg: 'KG Lab',
    code: 'Code Comments',
    more: moreSub === 'menu' ? 'Tools & Sync' : moreSub.charAt(0).toUpperCase() + moreSub.slice(1),
  };

  return (
    <div className="mob-shell">
      <input
        ref={fileRef}
        type="file"
        accept=".tex,.docx,.md,.txt,.zip,.py,.ts,.js,.cpp,.java,.go,.rs,.sql"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFilePick(f);
          e.target.value = '';
        }}
      />

      {/* Safe-Area Top Header (matched with desktop liquid-glass topbar) */}
      <header className="mob-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ lineHeight: 1.1 }}>
            <div style={{ fontFamily: 'var(--ki-font-display)', fontWeight: 700, fontSize: '15px', letterSpacing: '-0.02em' }}>
              {tab === 'home' ? 'Project SF 499p' : tabTitles[tab]}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={userRole === 'admin' ? 'Admin — Sign Out' : 'Guest — Switch Profile'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                height: '32px',
                paddingInline: '9px',
                borderRadius: '10px',
                border: '1px solid var(--ki-glass-border)',
                background: 'rgba(142,184,216,0.1)',
                color: userRole === 'admin' ? 'var(--ki-warm)' : 'var(--ki-muted)',
                fontFamily: 'var(--ki-font-mono)',
                fontSize: '10.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {userRole === 'admin' ? <Shield size={12} /> : <User size={12} />}
              {userRole === 'admin' ? 'Admin' : 'Guest'}
              <LogOut size={10} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBridgeDrawer}
            aria-label="Connection Status"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '10px',
              border: '1px solid var(--ki-glass-border)',
              background: 'rgba(142,184,216,0.1)',
              color: bridgeHealth?.ok ? 'var(--ki-ok)' : 'var(--ki-warm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <PlugZap size={14} />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Dark mode active. Switch to Light' : 'Light mode active. Switch to Dark'}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '10px',
              border: '1px solid var(--ki-glass-border)',
              background: 'rgba(142,184,216,0.1)',
              color: 'var(--ki-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {isDark ? <Moon size={14} /> : <Sun size={14} />}
          </button>
        </div>
      </header>

      <main className="mob-body">
        {toast && (
          <div
            className="mob-card"
            style={{
              padding: '9px 12px',
              borderRadius: '14px',
              fontSize: '12px',
              borderColor: 'rgba(182,206,224,0.45)',
              color: 'var(--ki-warm)',
            }}
          >
            {toast}
          </div>
        )}

        {/* ---------- TAB 1: HOME (S23 FE Horizon Hub) ---------- */}
        {tab === 'home' && (
          <>
            <div style={{ paddingTop: '14px', paddingBottom: '6px' }}>
              <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)', marginBottom: '4px' }}>
                {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} ·{' '}
                {bridgeHealth?.ok ? 'BRIDGE ON' : 'OFFLINE READY'}
              </div>
              <h1 style={{ margin: 0, fontFamily: 'var(--ki-font-display)', fontSize: '30px', letterSpacing: '-0.03em', lineHeight: 1.08 }}>
                {greeting}, Shounak
              </h1>
            </div>

            {/* Single-Row Full-Width Omnibar */}
            <form
              onSubmit={handleOmnibar}
              className="mob-card"
              style={{
                padding: '6px 6px 6px 14px',
                borderRadius: '999px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <input
                value={omnibar}
                onChange={(e) => setOmnibar(e.target.value)}
                placeholder="Topic, prose, or file..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ki-text)',
                  fontSize: '13.5px',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                aria-label="Pick file"
                onClick={() => fileRef.current?.click()}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '999px',
                  border: 'none',
                  background: 'rgba(142,184,216,0.16)',
                  color: 'var(--ki-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Upload size={15} />
              </button>
              <button type="submit" className="mob-cta" style={{ minHeight: '36px', padding: '0 14px', fontSize: '12.5px', flexShrink: 0 }}>
                Go
              </button>
            </form>

            {/* 2×2 Tactile Glass Status Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {/* KG Pulse Mini */}
              <button
                type="button"
                onClick={() => setTab('kg')}
                className="mob-card"
                style={{ textAlign: 'left', color: 'var(--ki-text)', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '124px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <Network size={18} style={{ color: 'var(--ki-sky-soft)' }} />
                  <ArrowRight size={14} style={{ color: 'var(--ki-muted)' }} />
                </div>
                <div>
                  <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '20px', fontWeight: 700 }}>
                    {nodeCount || 18} nodes
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--ki-muted)' }}>
                    {edgeCount || 20} edges · {paperCount || 3} papers
                  </div>
                </div>
              </button>

              {/* Liquid Shield Mini */}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mob-card"
                style={{ textAlign: 'left', color: 'var(--ki-text)', cursor: 'pointer', display: 'flex', alignItems: 'flex-end', gap: '10px', minHeight: '124px' }}
              >
                <div style={{ width: '32px', height: '84px', borderRadius: '8px 8px 12px 12px', border: '1px solid rgba(182,206,224,0.4)', overflow: 'hidden', position: 'relative', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${stats.integrityPct}%`, background: 'linear-gradient(180deg, #A9CEE8, #285E8F)' }} />
                </div>
                <div>
                  <div style={{ fontSize: '10px', fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)' }}>SHIELD</div>
                  <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '24px', fontWeight: 700, lineHeight: 1.05 }}>
                    {stats.integrityPct}%
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--ki-muted)' }}>{stats.watermarksPurged} purged</div>
                </div>
              </button>

              {/* Circular Score Dial Mini */}
              <button
                type="button"
                onClick={() => setTab('studio')}
                className="mob-card"
                style={{ color: 'var(--ki-text)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', minHeight: '104px' }}
              >
                <div style={{ position: 'relative', width: '58px', height: '58px', flexShrink: 0 }}>
                  <svg width="58" height="58" viewBox="0 0 58 58" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="29" cy="29" r={r} fill="none" stroke="rgba(142,184,216,0.22)" strokeWidth="5" />
                    <circle cx="29" cy="29" r={r} fill="none" stroke={isDark ? '#F4CE9F' : '#1D4C72'} strokeWidth="5" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={dashOffset} />
                  </svg>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--ki-font-display)', fontWeight: 700, fontSize: '15px' }}>
                    {scoreRingPct}
                  </div>
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px' }}>KI-Studio</div>
                  <div style={{ fontSize: '11px', color: 'var(--ki-muted)' }}>15-stage engine</div>
                </div>
              </button>

              {/* Code Mode Card */}
              <button
                type="button"
                onClick={() => setTab('code')}
                className="mob-card"
                style={{ textAlign: 'left', color: 'var(--ki-text)', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '104px' }}
              >
                <Code2 size={18} style={{ color: 'var(--ki-warm)' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px' }}>Code Mode</div>
                  <div style={{ fontSize: '11px', color: 'var(--ki-muted)' }}>Logic-safe docs</div>
                </div>
              </button>
            </div>

            {/* Pipeline Mini Checklist */}
            <div className="mob-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>Research Pipeline</span>
                <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
                  {steps.filter((s) => s.status === 'done').length}/{steps.length}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {steps.slice(0, 4).map((st) => (
                  <div key={st.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      {st.status === 'done' ? <CheckCircle2 size={14} style={{ color: 'var(--ki-sky-soft)' }} /> : <Circle size={14} style={{ color: 'var(--ki-muted)' }} />}
                      {st.title}
                    </span>
                    <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10px', color: 'var(--ki-muted)' }}>{st.num}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Cloud Runs */}
            {(recentDocs.length > 0 || recentSessions.length > 0) && (
              <div className="mob-card">
                <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10px', color: 'var(--ki-muted)', marginBottom: '8px' }}>
                  RECENT ACTIVITY (REDANT93)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {recentDocs.slice(0, 2).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setFilename(d.filename);
                        setFileType(d.file_type);
                        setInputText(d.input_text);
                        setOutputText(d.output_text);
                        setTab('studio');
                        setStudioView('output');
                      }}
                      style={{ textAlign: 'left', border: '1px solid var(--ki-glass-border)', background: 'rgba(244,206,159,0.08)', color: 'var(--ki-text)', borderRadius: '12px', padding: '9px 11px', fontSize: '12px' }}
                    >
                      <strong>{d.title}</strong> · <span style={{ color: 'var(--ki-muted)' }}>{d.file_type.toUpperCase()}</span>
                    </button>
                  ))}
                  {recentSessions.slice(0, 2).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onOpenSession(s.id)}
                      style={{ textAlign: 'left', border: '1px solid var(--ki-glass-border)', background: 'rgba(142,184,216,0.08)', color: 'var(--ki-text)', borderRadius: '12px', padding: '9px 11px', fontSize: '12px' }}
                    >
                      <strong>{s.title}</strong> · <span style={{ color: 'var(--ki-muted)' }}>{s.node_count} nodes</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ---------- TAB 2: MOBILE KI-STUDIO ---------- */}
        {tab === 'studio' && (
          <>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="mob-pill" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> Pick .tex / .docx
              </button>
              <select
                value={config.register}
                onChange={(e) => setConfig({ ...config, register: e.target.value as PipelineConfig['register'] })}
                aria-label="Mobile register"
                className="mob-pill"
                style={{ background: 'rgba(7,13,21,0.45)' }}
              >
                <option value="academic">Academic</option>
                <option value="medical">Medical</option>
                <option value="technical">Technical</option>
                <option value="editorial">Editorial</option>
              </select>
            </div>

            <div className="mob-seg" role="tablist" aria-label="KI-Studio Mobile View">
              {(['input', 'output', 'diff'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={studioView === v}
                  className={`mob-seg-btn ${studioView === v ? 'active' : ''}`}
                  onClick={() => setStudioView(v)}
                >
                  {v.toUpperCase()}
                </button>
              ))}
            </div>

            {studioView === 'input' && (
              <div className="mob-card">
                <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)', marginBottom: '6px' }}>
                  {filename} · {inputText.length.toLocaleString()} chars
                </div>
                <textarea
                  className="mob-textarea"
                  aria-label="Mobile KI-Studio Input"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Paste LaTeX, Markdown, or prose..."
                />
              </div>
            )}

            {studioView === 'output' && (
              <div className="mob-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
                    OUTPUT · {outputText.length.toLocaleString()} chars
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="mob-pill"
                      style={{ minHeight: '34px', padding: '0 10px', fontSize: '11.5px' }}
                      disabled={!outputText}
                      onClick={async () => {
                        await navigator.clipboard?.writeText(outputText);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                    >
                      {copied ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                    <button
                      type="button"
                      className="mob-pill"
                      style={{ minHeight: '34px', padding: '0 10px', fontSize: '11.5px' }}
                      disabled={!outputText}
                      onClick={() => void handleSaveDraft()}
                    >
                      <Save size={12} />
                    </button>
                    <button
                      type="button"
                      className="mob-pill"
                      style={{ minHeight: '34px', padding: '0 10px', fontSize: '11.5px' }}
                      disabled={!outputText}
                      onClick={() => {
                        if (fileType === 'docx' && docxBlob) triggerBlobDownload(docxBlob, `ki_${filename}`);
                        else triggerBlobDownload(new Blob([outputText], { type: 'text/plain;charset=utf-8' }), `ki_${filename}`);
                      }}
                    >
                      Export
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  className="mob-textarea"
                  aria-label="Mobile KI-Studio Output"
                  value={outputText}
                  placeholder="Tap Run KI-Studio below to refine..."
                />
              </div>
            )}

            {studioView === 'diff' && (
              <div className="mob-card" style={{ maxHeight: '340px', overflowY: 'auto', fontSize: '12.5px', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                {diffParts.length > 0 ? (
                  diffParts.map((p, i) => (
                    <span key={i} className={p.added ? 'diff-add' : p.removed ? 'diff-del' : undefined}>
                      {p.value}
                    </span>
                  ))
                ) : (
                  <span style={{ color: 'var(--ki-muted)' }}>Run KI-Studio first to inspect word diffs.</span>
                )}
              </div>
            )}

            {/* Primary Thumb Run Button */}
            <button type="button" className="mob-cta" style={{ width: '100%' }} disabled={busy} onClick={() => void handleRunStudio()}>
              {busy ? <Sparkles size={16} /> : <Play size={16} />}
              {busy ? 'Processing 15 stages...' : 'Run KI-Studio (15 Stages)'}
            </button>

            {afterM && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {[
                  ['Score', `${afterM.humanScore}`],
                  ['Burst (σ/μ)', `${afterM.burstiness}`],
                  ['TTR', `${afterM.lexicalDiversityTTR}`],
                  ['Locked', `${afterM.lockedTokensCount}`],
                  ['Purged', `${afterM.watermarksPurged}`],
                  ['Gate', afterM.integrityPass ? 'PASS' : 'LOCK'],
                ].map(([k, v]) => (
                  <div key={k} className="mob-card" style={{ padding: '10px', borderRadius: '14px', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '9.5px', color: 'var(--ki-muted)' }}>{k}</div>
                    <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '16px', fontWeight: 700, color: k === 'Gate' && afterM.integrityPass ? 'var(--ki-ok)' : 'var(--ki-text)' }}>
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ---------- TAB 3: MOBILE KG LAB ---------- */}
        {tab === 'kg' && (
          <>
            <div className="mob-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10px', color: 'var(--ki-muted)' }}>
                5-AGENT LANGGRAPH RESEARCH ENGINE
              </div>
              <input
                value={query}
                onChange={(e) => onChangeQuery(e.target.value)}
                placeholder="Research topic..."
                style={{
                  width: '100%',
                  padding: '11px 12px',
                  borderRadius: '12px',
                  border: '1px solid var(--ki-glass-border)',
                  background: 'rgba(5,11,18,0.34)',
                  color: 'var(--ki-text)',
                  fontSize: '13.5px',
                }}
              />
              <button type="button" className="mob-cta" disabled={isRunning} onClick={() => onRunPipeline()}>
                <Play size={15} /> {isRunning ? 'Running Pipeline...' : 'Run KG Pipeline'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {[
                ['Nodes', `${nodeCount}`],
                ['Edges', `${edgeCount}`],
                ['Papers', `${runData?.papers.length || 0}`],
              ].map(([k, v]) => (
                <div key={k} className="mob-card" style={{ padding: '10px', textAlign: 'center', borderRadius: '14px' }}>
                  <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '9.5px', color: 'var(--ki-muted)' }}>{k}</div>
                  <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '19px', fontWeight: 700 }}>{v}</div>
                </div>
              ))}
            </div>

            <div className="mob-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontWeight: 700, fontSize: '13px' }}>Agent Progress</div>
              {steps.map((st) => (
                <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {st.status === 'done' ? <CheckCircle2 size={14} style={{ color: 'var(--ki-sky-soft)' }} /> : <Circle size={14} style={{ color: 'var(--ki-muted)' }} />}
                    {st.title}
                  </span>
                  <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10px', color: 'var(--ki-muted)' }}>{st.status.toUpperCase()}</span>
                </div>
              ))}
            </div>

            {runData && runData.papers.length > 0 && (
              <div className="mob-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontWeight: 700, fontSize: '13px' }}>Retrieved Papers ({runData.papers.length})</div>
                {runData.papers.slice(0, 6).map((p) => (
                  <div key={p.id} style={{ padding: '8px 0', borderTop: '1px solid var(--ki-glass-border)', fontSize: '12px' }}>
                    <div style={{ fontWeight: 600 }}>{p.title}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--ki-muted)', fontFamily: 'var(--ki-font-mono)' }}>
                      {p.venue || 'Preprint'} · {p.year || 'n.d.'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ---------- TAB 4: CODE COMMENTS ---------- */}
        {tab === 'code' && <CodeHumanizerTab />}

        {/* ---------- TAB 5: MORE (Citations / ZIP / Inspector / Drafts / Settings) ---------- */}
        {tab === 'more' && (
          <>
            {moreSub !== 'menu' && (
              <button type="button" className="mob-pill" style={{ alignSelf: 'flex-start' }} onClick={() => setMoreSub('menu')}>
                ← All Tools
              </button>
            )}

            {moreSub === 'menu' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {[
                  { id: 'citations' as MoreSub, label: 'Citations', sub: 'IEEE / APA / BibTeX', icon: BookMarked },
                  { id: 'zip' as MoreSub, label: 'Bulk ZIP', sub: 'Folder processor', icon: ShieldCheck },
                  { id: 'inspector' as MoreSub, label: '15 Stages', sub: 'Rules & presets', icon: LayoutGrid },
                  { id: 'drafts' as MoreSub, label: 'Drafts DB', sub: 'Shared DB', icon: Save },
                  { id: 'history' as MoreSub, label: 'KG History', sub: 'Saved sessions', icon: History },
                  { id: 'settings' as MoreSub, label: 'Settings', sub: 'OAuth & sources', icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="mob-card"
                      onClick={() => {
                        if (item.id === 'history' || item.id === 'settings') {
                          onNavigateDesktopPage?.(item.id);
                        } else {
                          setMoreSub(item.id);
                        }
                      }}
                      style={{ textAlign: 'left', color: 'var(--ki-text)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '100px' }}
                    >
                      <Icon size={18} style={{ color: 'var(--ki-sky-soft)' }} />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{item.label}</div>
                        <div style={{ fontSize: '11px', color: 'var(--ki-muted)' }}>{item.sub}</div>
                      </div>
                    </button>
                  );
                })}
                {onExitToDesktop && (
                  <button
                    type="button"
                    className="mob-pill"
                    style={{ gridColumn: '1 / -1' }}
                    onClick={onExitToDesktop}
                  >
                    Switch to Desktop Layout
                  </button>
                )}
              </div>
            )}

            {moreSub === 'citations' && <CitationStudioTab activePapers={activePapers} activeRunId={activeRunId} isReadOnly={userRole !== 'admin'} />}
            {moreSub === 'zip' && <BulkZipTab config={config} />}
            {moreSub === 'inspector' && <PipelineInspectorTab config={config} onChangeConfig={setConfig} auditLog={auditLog} isReadOnly={userRole !== 'admin'} />}
            {moreSub === 'drafts' && (
              <SavedDraftsTab
                isReadOnly={userRole !== 'admin'}
                onLoadDraft={(d) => {
                  setFilename(d.filename);
                  setFileType(d.file_type);
                  setInputText(d.input_text);
                  setOutputText(d.output_text);
                  setTab('studio');
                  setStudioView('output');
                }}
              />
            )}
          </>
        )}
        <div
          style={{
            textAlign: 'center',
            fontFamily: 'var(--ki-font-mono)',
            fontSize: '10.5px',
            color: 'var(--ki-muted)',
            opacity: 0.78,
            paddingTop: '10px',
            paddingBottom: '4px',
          }}
        >
          Made with <span style={{ color: '#EF1A2D' }} aria-label="love">♥</span> by Shounak Shelke
        </div>
      </main>

      {/* One UI-inspired Floating Translucent Bottom Dock */}
      <nav className="mob-dock" aria-label="Mobile app navigation">
        {([
          { id: 'home', label: 'Home', icon: Home },
          { id: 'studio', label: 'Studio', icon: Sparkles },
          { id: 'kg', label: 'KG', icon: Network },
          { id: 'code', label: 'Code', icon: Code2 },
          { id: 'more', label: 'More', icon: LayoutGrid },
        ] as Array<{ id: MobileTab; label: string; icon: React.ComponentType<{ size?: number }> }>).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={`mob-dock-item ${active ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
