import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Command,
  FileCode2,
  FileText,
  FolderArchive,
  Network,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { BridgeHealth, KIDocumentRecord, RoutePage } from '../ki-studio/types';
import type { HistorySessionSummary, PipelineStepState } from '../types/research';

interface HomeCommandViewProps {
  isDark: boolean;
  steps: PipelineStepState[];
  nodeCount: number;
  edgeCount: number;
  paperCount: number;
  recentSessions: HistorySessionSummary[];
  recentDocs: KIDocumentRecord[];
  bridgeHealth: BridgeHealth | null;
  oauthActive: boolean;
  lastIntegrityPct: number;
  lastHumanScore: number;
  lastWatermarksPurged: number;
  activeModelLabel: string;
  onNavigate: (page: RoutePage) => void;
  onQuickResearch: (topic: string) => void;
  onQuickRefineText: (text: string) => void;
  onQuickUploadFile: (file: File) => void;
  onOpenPalette: () => void;
  onOpenBridgeDrawer: () => void;
  onOpenSession: (sessionId: string) => void;
}

const QUICK_MODES_INITIAL = [
  { id: 'unicode', label: 'Unicode Purge', streak: 15, active: true },
  { id: 'pdtb', label: 'PDTB 2.0 Rotation', streak: 10, active: true },
  { id: 'burst', label: 'Burstiness Sculpt', streak: 8, active: true },
  { id: 'gemini', label: 'Gemini / agy Boost', streak: 4, active: false },
];

export const HomeCommandView: React.FC<HomeCommandViewProps> = ({
  isDark,
  steps,
  nodeCount,
  edgeCount,
  paperCount,
  recentSessions,
  recentDocs,
  bridgeHealth,
  oauthActive,
  lastIntegrityPct,
  lastHumanScore,
  lastWatermarksPurged,
  activeModelLabel,
  onNavigate,
  onQuickResearch,
  onQuickRefineText,
  onQuickUploadFile,
  onOpenPalette,
  onOpenBridgeDrawer,
  onOpenSession,
}) => {
  const [omnibar, setOmnibar] = useState('');
  const [modes, setModes] = useState(QUICK_MODES_INITIAL);
  const [intensityPreset, setIntensityPreset] = useState<25 | 60 | 90>(60);
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const dateLine = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  }, []);

  const doneSteps = steps.filter((s) => s.status === 'done').length;
  const activeModes = modes.filter((m) => m.active).length;

  const gaugePct = Math.max(20, Math.min(100, lastIntegrityPct || 96));
  const ringScore = Math.max(12, Math.min(100, lastHumanScore || intensityPreset));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - ringScore / 100);

  const handleOmnibarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = omnibar.trim();
    if (!val) {
      onNavigate('ki-studio');
      return;
    }
    // Smart route: longer text or LaTeX/prose goes straight to KI-Studio, short queries launch KG Lab!
    if (val.length > 90 || val.includes('\\cite') || val.includes('\\begin{') || val.includes('. ')) {
      onQuickRefineText(val);
    } else {
      onQuickResearch(val);
    }
    setOmnibar('');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) onQuickUploadFile(f);
  };

  const weekStrip = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const todayIdx = (new Date().getDay() + 6) % 7;
    return days.map((d, i) => ({
      day: d,
      active: i === todayIdx,
      count: i === todayIdx ? recentDocs.length + recentSessions.length : (i * 2) % 4,
    }));
  }, [recentDocs.length, recentSessions.length]);

  const bridgeDotColor = bridgeHealth?.ok
    ? '#34D399'
    : oauthActive
      ? '#6FA2C8'
      : '#F4CE9F';

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      style={{
        minHeight: 'calc(100vh - 28px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '24px',
        paddingTop: '14px',
        paddingBottom: '18px',
        position: 'relative',
      }}
    >
      {/* Hidden file picker for instant omnibar upload */}
      <input
        ref={fileRef}
        type="file"
        accept=".tex,.docx,.md,.txt,.zip,.py,.ts,.js,.cpp,.java,.go,.rs,.sql"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onQuickUploadFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Hero Area — Open Atmospheric Breathing Space */}
      <div style={{ paddingTop: 'clamp(36px, 9vh, 92px)', paddingInline: 'clamp(4px, 2vw, 22px)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            marginBottom: '10px',
            fontFamily: 'var(--ki-font-mono)',
            fontSize: '12px',
            color: 'var(--ki-muted)',
            letterSpacing: '0.04em',
          }}
        >
          <span>{dateLine}</span>
          <span style={{ opacity: 0.45 }}>·</span>
          <button
            type="button"
            onClick={onOpenBridgeDrawer}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'transparent',
              border: 'none',
              color: 'var(--ki-text)',
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '11.5px',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <span
              className="status-dot-pulse"
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '999px',
                background: bridgeDotColor,
                display: 'inline-block',
              }}
            />
            {bridgeHealth?.ok
              ? `Bridge :${bridgeHealth.port || 8787} · ${bridgeHealth.agyAvailable ? 'agy Ready' : 'Gemini Ready'}`
              : oauthActive
                ? 'Google OAuth Active'
                : 'Offline Zero-AI Ready'}
          </button>
          <span style={{ opacity: 0.45 }}>·</span>
          <span>{activeModelLabel}</span>
          <span style={{ opacity: 0.45 }}>·</span>
          <span style={{ color: 'var(--ki-warm)' }}>RedAnt93 DB</span>
        </div>

        <h1
          style={{
            margin: '0 0 22px 0',
            fontFamily: 'var(--ki-font-display)',
            fontSize: 'clamp(36px, 5.2vw, 62px)',
            fontWeight: 700,
            letterSpacing: '-0.035em',
            lineHeight: 1.05,
            color: isDark ? '#F6F1EA' : '#0E1A26',
            textShadow: isDark ? '0 8px 36px rgba(0, 0, 0, 0.45)' : 'none',
          }}
        >
          {greeting}, Shounak
        </h1>

        {/* Unified Frosted Command Omnibar */}
        <form
          onSubmit={handleOmnibarSubmit}
          className="liquid-glass"
          style={{
            maxWidth: '640px',
            borderRadius: '999px',
            padding: '7px 8px 7px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <input
            value={omnibar}
            onChange={(e) => setOmnibar(e.target.value)}
            placeholder="Type a research topic, paste prose, or drop .tex / .docx / .zip"
            aria-label="Command omnibar"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'var(--ki-text)',
              fontSize: '14px',
              fontFamily: 'var(--ki-font-body)',
              outline: 'none',
              minWidth: 0,
            }}
          />
          <button
            type="button"
            title="Upload .tex, .docx, .md, .zip, or code"
            onClick={() => fileRef.current?.click()}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '999px',
              border: 'none',
              background: 'rgba(142, 184, 216, 0.14)',
              color: 'var(--ki-text)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Upload size={15} />
          </button>
          <button
            type="button"
            title="Command Palette (⌘K)"
            className="ki-hide-mobile"
            onClick={onOpenPalette}
            style={{
              padding: '0 9px',
              height: '32px',
              borderRadius: '999px',
              border: '1px solid var(--ki-glass-border)',
              background: 'transparent',
              color: 'var(--ki-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '11px',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Command size={11} />K
          </button>
          <button
            type="submit"
            className="toggle-squash"
            style={{
              padding: '9px 20px',
              borderRadius: '999px',
              border: 'none',
              background: isDark ? '#F6F1EA' : '#0E1A26',
              color: isDark ? '#05080D' : '#F6F5F1',
              fontFamily: 'var(--ki-font-body)',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Launch
          </button>
        </form>

        {/* Subtle Quick-Jump Pills */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px' }}>
          {[
            { label: 'Open KI-Studio (15-Stage)', icon: Sparkles, page: 'ki-studio' as RoutePage },
            { label: 'Launch KG Research Lab', icon: Network, page: 'kg-lab' as RoutePage },
            { label: 'Code Comment Humanizer', icon: FileCode2, page: 'code' as RoutePage },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={() => onNavigate(btn.page)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 13px',
                  borderRadius: '999px',
                  border: '1px solid var(--ki-glass-border)',
                  background: isDark ? 'rgba(9, 17, 27, 0.45)' : 'rgba(255, 255, 255, 0.62)',
                  backdropFilter: 'blur(12px)',
                  color: 'var(--ki-text)',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} />
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Intense 5-Widget Glass Bento Dock */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          className="ki-home-widgets"
          style={{
            display: 'grid',
            gridTemplateColumns: '1.15fr 1.15fr 1.05fr 1.05fr 0.78fr',
            gap: '14px',
            alignItems: 'stretch',
          }}
        >
          {/* Widget 1: Pipeline Queue Checklist (Today-style widget) */}
          <div
            className="liquid-glass glass-card-interactive"
            style={{
              borderRadius: '22px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minHeight: '190px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontWeight: 700, fontSize: '13.5px' }}>Pipeline</span>
              <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
                {doneSteps} of {steps.length} done
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', flex: 1 }}>
              {steps.slice(0, 4).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onNavigate('kg-lab')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: 'var(--ki-text)',
                    textAlign: 'left',
                    fontSize: '12.5px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    {st.status === 'done' ? (
                      <CheckCircle2 size={14} style={{ color: 'var(--ki-sky-soft)', flexShrink: 0 }} />
                    ) : (
                      <Circle size={14} style={{ color: 'var(--ki-muted)', flexShrink: 0 }} />
                    )}
                    <span
                      style={{
                        textDecoration: st.status === 'done' ? 'line-through' : 'none',
                        opacity: st.status === 'done' ? 0.65 : 1,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {st.title}
                    </span>
                  </span>
                  <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
                    {st.num}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Widget 2: KG Pulse (Glowing node constellation rising above card top!) */}
          <div
            className="liquid-glass glass-card-interactive"
            style={{
              borderRadius: '22px',
              padding: '18px',
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: '10px',
              minHeight: '190px',
              overflow: 'visible',
            }}
          >
            {/* Sculptural Glowing Knowledge Graph Silhouette */}
            <svg
              width="124"
              height="156"
              viewBox="0 0 120 150"
              aria-hidden="true"
              style={{
                marginTop: '-46px',
                marginLeft: '-8px',
                flexShrink: 0,
                filter: isDark ? 'drop-shadow(0 0 16px rgba(137, 184, 218, 0.55))' : 'none',
              }}
            >
              <line x1="60" y1="28" x2="28" y2="72" stroke="rgba(182,206,224,0.6)" strokeWidth="1.6" />
              <line x1="60" y1="28" x2="92" y2="66" stroke="rgba(182,206,224,0.6)" strokeWidth="1.6" />
              <line x1="28" y1="72" x2="60" y2="96" stroke="rgba(244,206,159,0.7)" strokeWidth="1.6" />
              <line x1="92" y1="66" x2="60" y2="96" stroke="rgba(182,206,224,0.6)" strokeWidth="1.6" />
              <line x1="60" y1="96" x2="36" y2="130" stroke="rgba(142,184,216,0.45)" strokeWidth="1.4" />
              <line x1="60" y1="96" x2="86" y2="128" stroke="rgba(244,206,159,0.45)" strokeWidth="1.4" />
              <circle cx="60" cy="28" r="10" fill={isDark ? '#89B8DA' : '#1D4C72'} />
              <circle cx="28" cy="72" r="7" fill={isDark ? '#B6CEE0' : '#2E6E9E'} />
              <circle cx="92" cy="66" r="8" fill={isDark ? '#F4CE9F' : '#C78440'} />
              <circle cx="60" cy="96" r="12" fill={isDark ? '#F6F1EA' : '#0E1A26'} />
              <circle cx="36" cy="130" r="6" fill={isDark ? '#6FA2C8' : '#2E6E9E'} />
              <circle cx="86" cy="128" r="6" fill={isDark ? '#F4CE9F' : '#B87333'} />
            </svg>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: '11px', fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)' }}>
                KG Lab
              </span>
              <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '20px', fontWeight: 700, lineHeight: 1.15 }}>
                {nodeCount || 18} nodes
              </div>
              <span style={{ fontSize: '11.5px', color: 'var(--ki-muted)' }}>
                {edgeCount || 20} edges · {paperCount || 3} papers
              </span>
              <button
                type="button"
                onClick={() => onNavigate('kg-lab')}
                className="toggle-squash"
                style={{
                  marginTop: '8px',
                  padding: '9px 14px',
                  borderRadius: '999px',
                  border: 'none',
                  background: isDark ? '#B6CEE0' : '#1D4C72',
                  color: isDark ? '#061019' : '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  boxShadow: isDark ? '0 0 22px rgba(137, 184, 218, 0.4)' : 'none',
                }}
              >
                Open KG <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Widget 3: Integrity & Watermark Shield Vessel (Vertical Animated Liquid Gauge!) */}
          <div
            className="liquid-glass glass-card-interactive"
            style={{
              borderRadius: '22px',
              padding: '18px',
              display: 'flex',
              alignItems: 'flex-end',
              gap: '14px',
              minHeight: '190px',
              position: 'relative',
            }}
          >
            {/* Glass Vessel */}
            <div
              style={{
                width: '68px',
                height: '158px',
                marginTop: '-28px',
                borderRadius: '10px 10px 18px 18px',
                border: isDark ? '1.5px solid rgba(182,206,224,0.45)' : '1.5px solid rgba(29,76,114,0.35)',
                background: isDark ? 'rgba(6, 14, 24, 0.5)' : 'rgba(220, 232, 242, 0.36)',
                position: 'relative',
                overflow: 'hidden',
                flexShrink: 0,
                boxShadow: 'inset 0 2px 14px rgba(255,255,255,0.14)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: `${gaugePct}%`,
                  background: isDark
                    ? 'linear-gradient(180deg, rgba(169,206,232,0.88) 0%, rgba(74,132,182,0.92) 60%, rgba(30,72,112,0.95) 100%)'
                    : 'linear-gradient(180deg, rgba(111,162,200,0.88) 0%, rgba(29,76,114,0.92) 100%)',
                  transition: 'height 0.6s cubic-bezier(0.22,1,0.36,1)',
                }}
              >
                <div
                  className="liquid-wave"
                  style={{
                    position: 'absolute',
                    top: '-6px',
                    left: '-10%',
                    width: '140%',
                    height: '12px',
                    borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.34)',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
              <span style={{ fontSize: '11px', fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)' }}>
                Shield
              </span>
              <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '30px', fontWeight: 700, lineHeight: 1 }}>
                {gaugePct}%
              </div>
              <span style={{ fontSize: '11px', color: 'var(--ki-muted)' }}>
                {lastWatermarksPurged} purged
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
                {[
                  { label: '+.tex', icon: FileText },
                  { label: '+.docx', icon: Upload },
                  { label: '+.zip', icon: FolderArchive },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '999px',
                      border: '1px solid var(--ki-glass-border)',
                      background: 'rgba(142, 184, 216, 0.14)',
                      color: 'var(--ki-text)',
                      fontFamily: 'var(--ki-font-mono)',
                      fontSize: '10.5px',
                      cursor: 'pointer',
                    }}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Widget 4: Quick Pipeline Modes Checklist */}
          <div
            className="liquid-glass glass-card-interactive"
            style={{
              borderRadius: '22px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minHeight: '190px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontWeight: 700, fontSize: '13.5px' }}>KI Modes</span>
              <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
                {activeModes} of {modes.length}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', flex: 1 }}>
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setModes((prev) => prev.map((x) => (x.id === m.id ? { ...x, active: !x.active } : x)))
                  }
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    border: 'none',
                    background: 'transparent',
                    padding: 0,
                    color: 'var(--ki-text)',
                    fontSize: '12.5px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '999px',
                        background: m.active ? 'var(--ki-warm)' : 'transparent',
                        border: m.active ? 'none' : '1.5px solid var(--ki-muted)',
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ opacity: m.active ? 1 : 0.65 }}>{m.label}</span>
                  </span>
                  <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
                    {m.streak}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Widget 5: Glowing Circular Burstiness / Focus Dial */}
          <div
            className="liquid-glass glass-card-interactive"
            style={{
              borderRadius: '22px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              minHeight: '190px',
            }}
          >
            <button
              type="button"
              onClick={() => onNavigate('ki-studio')}
              title="Open KI-Studio"
              style={{
                position: 'relative',
                width: '92px',
                height: '92px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="92" height="92" viewBox="0 0 92 92" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="46" cy="46" r={radius} fill="none" stroke="rgba(142,184,216,0.22)" strokeWidth="7" />
                <circle
                  cx="46"
                  cy="46"
                  r={radius}
                  fill="none"
                  stroke={isDark ? '#F4CE9F' : '#1D4C72'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  style={{
                    transition: 'stroke-dashoffset 0.55s cubic-bezier(0.22,1,0.36,1)',
                    filter: isDark ? 'drop-shadow(0 0 8px rgba(244,206,159,0.55))' : 'none',
                  }}
                />
              </svg>
              <div style={{ position: 'absolute', textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--ki-font-display)', fontSize: '23px', fontWeight: 700, lineHeight: 1, color: 'var(--ki-text)' }}>
                  {ringScore}
                </div>
                <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '9.5px', color: 'var(--ki-muted)', marginTop: '2px' }}>
                  Score
                </div>
              </div>
            </button>

            <div style={{ display: 'flex', gap: '4px' }}>
              {([25, 60, 90] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setIntensityPreset(lvl)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '999px',
                    border: 'none',
                    background: intensityPreset === lvl
                      ? isDark ? 'rgba(244,206,159,0.28)' : 'rgba(29,76,114,0.18)'
                      : 'rgba(142,184,216,0.1)',
                    color: 'var(--ki-text)',
                    fontFamily: 'var(--ki-font-mono)',
                    fontSize: '10px',
                    fontWeight: intensityPreset === lvl ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Peeking Timeline & Recent Sessions Rail */}
        <div
          className="liquid-glass"
          style={{
            borderRadius: '16px',
            padding: timelineExpanded ? '14px 18px' : '9px 18px',
            transition: 'all 0.25s ease',
          }}
        >
          <button
            type="button"
            onClick={() => setTimelineExpanded((v) => !v)}
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'transparent',
              border: 'none',
              color: 'var(--ki-text)',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <div style={{ display: 'flex', gap: 'clamp(14px, 4vw, 44px)', overflowX: 'auto' }}>
              {weekStrip.map((w) => (
                <span
                  key={w.day}
                  style={{
                    fontFamily: 'var(--ki-font-mono)',
                    fontSize: '11.5px',
                    fontWeight: w.active ? 700 : 500,
                    color: w.active ? 'var(--ki-warm)' : 'var(--ki-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {w.day} {w.count > 0 ? `· ${w.count}` : ''}
                </span>
              ))}
            </div>
            <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
              {timelineExpanded ? 'Hide Activity ▾' : 'Recent Runs ▴'}
            </span>
          </button>

          {timelineExpanded && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginTop: '12px' }}>
              {recentSessions.slice(0, 3).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenSession(s.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    border: '1px solid var(--ki-glass-border)',
                    background: 'rgba(142,184,216,0.08)',
                    color: 'var(--ki-text)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{s.title}</div>
                  <div style={{ fontSize: '10.5px', fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)', marginTop: '2px' }}>
                    KG · {s.node_count} nodes · {s.paper_count} papers
                  </div>
                </button>
              ))}
              {recentDocs.slice(0, 3).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onNavigate('ki-studio')}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    border: '1px solid var(--ki-glass-border)',
                    background: 'rgba(244,206,159,0.08)',
                    color: 'var(--ki-text)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{d.title}</div>
                  <div style={{ fontSize: '10.5px', fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)', marginTop: '2px' }}>
                    KI-Studio · {d.file_type.toUpperCase()} · {d.status}
                  </div>
                </button>
              ))}
              {recentSessions.length === 0 && recentDocs.length === 0 && (
                <div style={{ fontSize: '12px', color: 'var(--ki-muted)' }}>
                  No saved cloud sessions yet — launch a research query or save a KI-Studio draft to sync with RedAnt93.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
