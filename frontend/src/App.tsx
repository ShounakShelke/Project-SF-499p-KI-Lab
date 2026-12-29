import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Command, Download, LogOut, MessageSquare, Moon, PlugZap, Plus, Shield, Sun, User } from 'lucide-react';
import {
  clearAllHistory,
  deleteHistorySession,
  discoverSurveys,
  exportWorkspaceTarget,
  fetchHealth,
  fetchHistory,
  fetchSettings,
  getBundleDownloadUrl,
  loadHistorySession,
  saveSessionToHistory,
  saveSettings,
  streamChatMessage,
  streamResearchPipeline,
  updateHistorySession,
  uploadSeedSurvey,
} from './api/client';
import { AgentBentoGrid } from './components/AgentBentoGrid';
import { ChatSidebar } from './components/ChatSidebar';
import { CommandPalette } from './components/CommandPalette';
import { DualKGViewer } from './components/DualKGViewer';
import { HeroCommandCard } from './components/HeroCommandCard';
import { HistoryPage } from './components/HistoryPage';
import { HomeCommandView } from './components/HomeCommandView';
import { HorizonIconRail } from './components/HorizonIconRail';
import { MobileAppWrapper } from './components/MobileAppWrapper';
import { PipelineBlueprint } from './components/PipelineBlueprint';
import { ProfileGate, type UserRole } from './components/ProfileGate';
import { SettingsPage } from './components/SettingsPage';
import { TraceDrawer } from './components/TraceDrawer';
import { BridgeConnectDrawer } from './ki-studio/components/BridgeConnectDrawer';
import { KIStudioWorkspace } from './ki-studio/components/KIStudioWorkspace';
import { consumeBridgeRedirectHandshake, pingBridgeHealth } from './ki-studio/services/bridgeClient';
import {
  listKIDocuments,
  listRedAnt93Sessions,
  syncSessionToRedAnt93,
} from './ki-studio/services/storageAdapter';
import type { BridgeHealth, EngineMode, KIDocumentRecord, RoutePage, StudioTab } from './ki-studio/types';
import { colors, darkTheme } from './theme/tokens.stylex';
import type {
  ChatTurn,
  CytoscapeElement,
  HealthResponse,
  HistorySessionSummary,
  KGEdgeData,
  KGNodeData,
  ModelChoice,
  PaperMetadata,
  PipelineStepState,
  ReferenceItem,
  ResearchRunResponse,
  SettingsPayload,
  ThinkingLevel,
} from './types/research';

const INITIAL_STEPS: PipelineStepState[] = [
  { id: '01_discovery', num: '01', space: 'DISCOVERY', title: 'Academic Crawler', subtitle: 'Open APIs + Seed PDF + Scraper', status: 'idle' },
  { id: '02_kg_builder', num: '02', space: 'SYNTHESIS', title: 'KG & Tracer', subtitle: 'NetworkX graph + immutable traces', status: 'idle' },
  { id: '03_lit_review', num: '03', space: 'SYNTHESIS', title: 'Lit Review', subtitle: 'Consensus + [PaperID] citations', status: 'idle' },
  { id: '04_dataset_training', num: '04', space: 'EXTRACTION', title: 'Data & Training', subtitle: 'Splits, models, hyperparams', status: 'idle' },
  { id: '05_verification', num: '05', space: 'VERIFICATION', title: 'Audit & Pytest', subtitle: 'Checklist + .py / .ipynb suite', status: 'idle' },
];

function parseRouteFromHash(): RoutePage {
  if (typeof window === 'undefined') return 'home';
  const clean = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (clean === 'kg-lab' || clean === 'workspace') return 'kg-lab';
  if (clean === 'ki-studio' || clean === 'studio') return 'ki-studio';
  if (clean === 'code') return 'code';
  if (clean === 'citations') return 'citations';
  if (clean === 'history') return 'history';
  if (clean === 'settings') return 'settings';
  return 'home';
}

const styles = stylex.create({
  shell: {
    minHeight: '100vh',
    color: colors.textPrimary,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    position: 'relative',
    boxSizing: 'border-box',
  },
  workspaceGrid: {
    maxWidth: '1440px',
    marginInline: 'auto',
    paddingInline: '16px',
    display: 'grid',
    gap: '20px',
    alignItems: 'start',
  },
  mainCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    minWidth: 0,
  },
  banner: {
    padding: '10px 16px',
    borderRadius: '14px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardOchre,
    color: colors.textPrimary,
    fontSize: '12.5px',
    fontWeight: 600,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backdropFilter: 'blur(12px)',
  },
});

export default function App() {
  // NEW DEFAULT: Horizon Dark Mode (isDark = true)
  const [isDark, setIsDark] = useState(true);
  const [userRole, setUserRole] = useState<UserRole | null>(() => {
    try {
      const saved = sessionStorage.getItem('sf499p_role');
      return saved === 'admin' || saved === 'guest' ? saved : null;
    } catch {
      return null;
    }
  });
  const isReadOnly = userRole !== 'admin';

  const handleAuthenticated = useCallback((role: UserRole) => {
    setUserRole(role);
    try {
      sessionStorage.setItem('sf499p_role', role);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSignOut = useCallback(() => {
    setUserRole(null);
    try {
      sessionStorage.removeItem('sf499p_role');
    } catch {
      // ignore storage errors
    }
  }, []);
  const [page, setPage] = useState<RoutePage>(() => parseRouteFromHash());
  const [model, setModel] = useState<ModelChoice>('helium');
  const [thinking, setThinking] = useState<ThinkingLevel>('high');
  const [chatOpen, setChatOpen] = useState(true);

  const [query, setQuery] = useState('Knowledge Graph Grounded LLM Reasoning');
  const [deepScrape, setDeepScrape] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const [seedId, setSeedId] = useState<string | null>(null);
  const [seedTitle, setSeedTitle] = useState<string | null>(null);
  const [seedRefs, setSeedRefs] = useState<ReferenceItem[]>([]);
  const [discoveredSurveys, setDiscoveredSurveys] = useState<PaperMetadata[]>([]);

  const [steps, setSteps] = useState<PipelineStepState[]>(INITIAL_STEPS);
  const [liveLogs, setLiveLogs] = useState<string[]>([]);
  const [runData, setRunData] = useState<ResearchRunResponse | null>(null);
  const [liveElements, setLiveElements] = useState<CytoscapeElement[]>([]);

  const [selectedElement, setSelectedElement] = useState<{
    kind: 'node' | 'edge';
    data: KGNodeData | KGEdgeData;
  } | null>(null);

  const [scopedNodeId, setScopedNodeId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatTurn[]>([]);
  const [chatThinkingSteps, setChatThinkingSteps] = useState<string[]>([]);
  const [isChatSending, setIsChatSending] = useState(false);
  const [historySessions, setHistorySessions] = useState<HistorySessionSummary[]>([]);
  const [recentDocs, setRecentDocs] = useState<KIDocumentRecord[]>([]);

  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [oauthToken, setOAuthToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // KI-Studio + Bridge + Command Palette State
  const [bridgeHealth, setBridgeHealth] = useState<BridgeHealth | null>(null);
  const [bridgeDrawerOpen, setBridgeDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [engineMode, setEngineMode] = useState<EngineMode>('deterministic');
  const [zenMode, setZenMode] = useState(false);
  const [kiInitialText, setKiInitialText] = useState('');
  const [kiInitialFile, setKiInitialFile] = useState<File | null>(null);
  const [kiStats, setKiStats] = useState({ integrityPct: 98, humanScore: 0, watermarksPurged: 0 });
  const [forceDesktop, setForceDesktop] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 600px)').matches : false,
  );
  const [hashMobile, setHashMobile] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash.startsWith('#/mobile') : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 600px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync theme attribute to <html> for CSS horizon backdrop & variables
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Hash navigation helper
  const navigate = useCallback((target: RoutePage) => {
    setPage(target);
    setZenMode(false);
    const hash = target === 'home' ? '#/' : `#/${target}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      setPage(parseRouteFromHash());
      setHashMobile(window.location.hash.startsWith('#/mobile'));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl+K palette & Esc exits Zen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zenMode]);

  // Startup health + bridge redirect handshake + RedAnt93 recent activity
  useEffect(() => {
    const paired = consumeBridgeRedirectHandshake();
    if (paired) {
      setNotice('Connected to Local Gemini / agy Bridge via loopback handshake.');
      setEngineMode('gemini_bridge');
    }
    void pingBridgeHealth().then(setBridgeHealth);
    fetchHealth().then(setHealth).catch(() => {});
    fetchSettings()
      .then((s) => {
        setSettings(s);
        setModel(s.default_model);
        setThinking(s.default_thinking_level);
      })
      .catch(() => {});
    void listKIDocuments().then((res) => setRecentDocs(res.items.slice(0, 6)));
    void listRedAnt93Sessions().then((cloud) => {
      if (cloud.length > 0) setHistorySessions(cloud);
    });
  }, []);

  const elements = runData?.kg_cytoscape.elements || liveElements;

  const { nodeCount, edgeCount, edgesList, nodesMap } = useMemo(() => {
    const eList: KGEdgeData[] = [];
    const nMap = new Map<string, KGNodeData>();
    for (const el of elements) {
      const d = el.data as KGNodeData & KGEdgeData;
      if ('source' in d && 'target' in d && d.source && d.target) {
        eList.push(d);
      } else if (d.id) {
        nMap.set(d.id, d);
      }
    }
    return { nodeCount: nMap.size, edgeCount: eList.length, edgesList: eList, nodesMap: nMap };
  }, [elements]);

  const handleRunPipeline = async (overrideQuery?: string) => {
    const targetQuery = (overrideQuery ?? query).trim();
    if (!targetQuery || isRunning) return;
    if (overrideQuery) setQuery(targetQuery);
    setIsRunning(true);
    setNotice(null);
    setLiveLogs([`Starting 5-agent LangGraph pipeline for "${targetQuery}"...`]);
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: 'idle' })));
    setLiveElements([]);

    try {
      await streamResearchPipeline(
        {
          query: targetQuery,
          seed_survey_id: seedId,
          seed_survey_title: seedTitle,
          seed_references: seedRefs,
          deep_scrape: deepScrape,
          citation_depth: settings?.max_citation_depth || 1,
          model_choice: model,
          thinking_level: thinking,
          oauth_token: oauthToken,
        },
        {
          onEvent: (eventName, payload) => {
            if (eventName === 'agent_start') {
              const agentId = String(payload.agent || '');
              setSteps((prev) => prev.map((s) => (s.id === agentId ? { ...s, status: 'running' } : s)));
              setLiveLogs((prev) => [...prev, `Started ${payload.label || agentId}`]);
            } else if (eventName === 'agent_complete') {
              const agentId = String(payload.agent || '');
              setSteps((prev) => prev.map((s) => (s.id === agentId ? { ...s, status: 'done' } : s)));
              setLiveLogs((prev) => [...prev, `Completed ${agentId}`]);
            } else if (eventName === 'kg_partial') {
              const cy = payload.kg_cytoscape as { elements?: CytoscapeElement[] } | undefined;
              if (cy?.elements) setLiveElements(cy.elements);
            } else if (eventName === 'llm_status') {
              if (payload.fallback_triggered) {
                setNotice(`Local Fallback Active (${String(payload.model)}): ${String(payload.reason || '')}`);
              }
            }
          },
          onComplete: (result) => {
            setRunData(result);
            setSteps((prev) => prev.map((s) => ({ ...s, status: 'done' })));
            setLiveLogs((prev) => [...prev, `Pipeline complete (${result.papers.length} papers).`]);
          },
          onError: (msg) => setNotice(`Pipeline error: ${msg}`),
        },
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Pipeline failed');
    } finally {
      setIsRunning(false);
    }
  };

  const handleAutoDiscover = async () => {
    if (!query.trim()) return;
    try {
      const surveys = await discoverSurveys(query);
      setDiscoveredSurveys(surveys);
      if (surveys.length > 0) {
        setSeedId(surveys[0].id);
        setSeedTitle(surveys[0].title);
        setSeedRefs(surveys[0].references || []);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Survey discovery failed');
    }
  };

  const handleUploadSeedPdf = async (file: File) => {
    try {
      const parsed = await uploadSeedSurvey(file);
      setSeedId(parsed.seed_id);
      setSeedTitle(parsed.title);
      setSeedRefs(parsed.extracted_references);
      setNotice(`Loaded seed survey PDF "${parsed.title}" (${parsed.extracted_references.length} refs).`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'PDF upload failed');
    }
  };

  const handleDownloadFormat = (fmt: 'nodes_csv' | 'edges_csv' | 'graph_json' | 'py' | 'ipynb' | 'zip') => {
    if (!runData) return;
    window.open(getBundleDownloadUrl(runData.run_id, fmt), '_blank');
  };

  const handleExportWorkspace = async (target: 'drive' | 'docs' | 'sheets') => {
    if (!runData) return;
    try {
      const res = await exportWorkspaceTarget(target, runData.run_id, query.slice(0, 60), oauthToken);
      const link = res.doc_url || res.sheet_url || res.files?.[0]?.url;
      setNotice(`Exported to Google ${target.toUpperCase()}${link ? `: ${link}` : ''}`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : `Google ${target} export failed`);
    }
  };

  const handleClickCitation = useCallback(
    (paperId: string) => {
      const node = nodesMap.get(paperId);
      if (node) setSelectedElement({ kind: 'node', data: node });
    },
    [nodesMap],
  );

  const handleAskGeminiAboutNode = (nodeId: string) => {
    setScopedNodeId(nodeId);
    setChatOpen(true);
    setSelectedElement(null);
  };

  const handleSendChat = async (message: string) => {
    const nextHistory: ChatTurn[] = [...chatMessages, { role: 'user', content: message }];
    setChatMessages(nextHistory);
    setChatThinkingSteps([]);
    setIsChatSending(true);
    const collectedSteps: string[] = [];
    try {
      await streamChatMessage(
        {
          run_id: runData?.run_id || null,
          message,
          node_id: scopedNodeId,
          history: nextHistory,
          model_choice: model,
          thinking_level: thinking,
          oauth_token: oauthToken,
        },
        {
          onStep: (step) => {
            collectedSteps.push(step);
            setChatThinkingSteps([...collectedSteps]);
          },
          onComplete: (res) => {
            setChatMessages([
              ...nextHistory,
              {
                role: 'assistant',
                content: res.reply,
                cited_node_ids: res.cited_node_ids,
                trace_id: res.trace_id,
                provider: res.llm_status?.model,
                thinking_steps: [...collectedSteps],
              },
            ]);
          },
          onError: (msg) => {
            setChatMessages([...nextHistory, { role: 'assistant', content: `Error: ${msg}` }]);
          },
        },
      );
    } catch (err) {
      setChatMessages([
        ...nextHistory,
        { role: 'assistant', content: `Error: ${err instanceof Error ? err.message : 'Chat endpoint unreachable.'}` },
      ]);
    } finally {
      setIsChatSending(false);
      setChatThinkingSteps([]);
    }
  };

  const refreshHistory = useCallback(() => {
    fetchHistory()
      .then(setHistorySessions)
      .catch(() => {
        void listRedAnt93Sessions().then(setHistorySessions);
      });
  }, []);

  useEffect(() => {
    if (page === 'history') refreshHistory();
  }, [page, refreshHistory]);

  const handleSaveSession = async () => {
    if (isReadOnly) {
      setNotice('Guest mode is read-only. Sign in as Admin to save sessions.');
      return;
    }
    if (!runData) return;
    const stamp = new Date().toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const heading = `${query.trim().slice(0, 56)} · ${stamp}`;
    try {
      const saved = await saveSessionToHistory({
        session_id: runData.run_id,
        title: heading,
        query,
        model_choice: model,
        thinking_level: thinking,
        chat_history: chatMessages,
        run_data: runData,
      });
      void syncSessionToRedAnt93(saved);
      setNotice(`Saved session "${heading}" (SQLite + RedAnt93 sync).`);
      refreshHistory();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to save session');
    }
  };

  const handleContinueSession = async (sessionId: string) => {
    try {
      const detail = await loadHistorySession(sessionId);
      setRunData(detail.run_data);
      setQuery(detail.query);
      setModel(detail.model_choice);
      setThinking(detail.thinking_level);
      setChatMessages(detail.chat_history || []);
      setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: 'done' })));
      navigate('kg-lab');
      setNotice(`Resumed session "${detail.title}".`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to resume session');
    }
  };

  const handleNewSurvey = () => {
    navigate('kg-lab');
    setRunData(null);
    setLiveElements([]);
    setSteps(INITIAL_STEPS);
    setLiveLogs([]);
    setSeedId(null);
    setSeedTitle(null);
    setSeedRefs([]);
    setDiscoveredSurveys([]);
    setSelectedElement(null);
    setScopedNodeId(null);
    setChatMessages([]);
    setNotice(null);
  };

  const handleSaveSettings = async (updated: SettingsPayload) => {
    if (isReadOnly) {
      setNotice('Guest mode is read-only. Sign in as Admin to update settings.');
      return;
    }
    const saved = await saveSettings(updated);
    setSettings(saved);
    setModel(saved.default_model);
    setThinking(saved.default_thinking_level);
  };

  const studioInitialTab: StudioTab =
    page === 'code' ? 'code' : page === 'citations' ? 'citations' : 'document';
  const showKIStudio = page === 'ki-studio' || page === 'code' || page === 'citations';

  const modelLabel = `Gemini 4 ${model.charAt(0).toUpperCase() + model.slice(1)}`;

  const useMobileWrapper =
    (hashMobile || (isMobileViewport && !forceDesktop)) &&
    page !== 'history' &&
    page !== 'settings';

  if (!userRole) {
    return (
      <div
        {...stylex.props(isDark && darkTheme, styles.shell)}
        style={{ colorScheme: isDark ? 'dark' : 'light' }}
      >
        <div className="horizon-backdrop" aria-hidden="true">
          <div className="horizon-stars" />
          <div className="horizon-orb" />
        </div>
        <ProfileGate isDark={isDark} onAuthenticated={handleAuthenticated} />
      </div>
    );
  }

  if (useMobileWrapper) {
    return (
      <div
        {...stylex.props(isDark && darkTheme, styles.shell)}
        style={{ colorScheme: isDark ? 'dark' : 'light' }}
      >
        <div className="horizon-backdrop" aria-hidden="true">
          <div className="horizon-stars" />
          <div className="horizon-orb" />
        </div>
        <MobileAppWrapper
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          userRole={userRole}
          onSignOut={handleSignOut}
          steps={steps}
          runData={runData}
          nodeCount={nodeCount}
          edgeCount={edgeCount}
          paperCount={runData?.papers.length || 0}
          isRunning={isRunning}
          query={query}
          onChangeQuery={setQuery}
          onRunPipeline={(override) => void handleRunPipeline(override)}
          recentSessions={historySessions}
          recentDocs={recentDocs}
          bridgeHealth={bridgeHealth}
          engineMode={engineMode}
          oauthToken={oauthToken}
          onOpenBridgeDrawer={() => setBridgeDrawerOpen(true)}
          onOpenSession={handleContinueSession}
          onExitToDesktop={
            hashMobile || isMobileViewport
              ? () => {
                  setForceDesktop(true);
                  setHashMobile(false);
                  navigate('home');
                }
              : undefined
          }
          activePapers={runData?.papers || []}
          activeRunId={runData?.run_id || null}
          stats={kiStats}
          onMetricsUpdate={setKiStats}
          onNavigateDesktopPage={(target) => {
            setForceDesktop(true);
            setHashMobile(false);
            navigate(target);
          }}
        />
        <BridgeConnectDrawer
          open={bridgeDrawerOpen}
          onClose={() => setBridgeDrawerOpen(false)}
          health={bridgeHealth}
          onHealthUpdate={setBridgeHealth}
          engineMode={engineMode}
          onSelectEngineMode={setEngineMode}
          oauthActive={Boolean(oauthToken)}
        />
      </div>
    );
  }

  return (
    <div
      {...stylex.props(isDark && darkTheme, styles.shell)}
      style={{ colorScheme: isDark ? 'dark' : 'light' }}
    >
      {/* Full-bleed Atmospheric Horizon Gradient Backdrop */}
      <div className="horizon-backdrop" aria-hidden="true">
        <div className="horizon-stars" />
        <div className="horizon-orb" />
      </div>

      {/* Slim Frosted Left Vertical Icon Rail (Desktop) + Bottom Dock (Mobile) */}
      {!zenMode && <HorizonIconRail page={page} onNavigate={navigate} isDark={isDark} />}

      {/* Unified Liquid-Glass Topbar across ALL pages */}
      {!zenMode && (
        <header
          className="liquid-glass ki-studio-topbar"
          style={{
            position: 'fixed',
            top: '14px',
            left: '100px',
            right: '16px',
            maxWidth: '1440px',
            marginInline: 'auto',
            height: '58px',
            borderRadius: '18px',
            paddingInline: '16px',
            zIndex: 58,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span
              style={{
                fontFamily: 'var(--ki-font-display)',
                fontWeight: 700,
                fontSize: '14.5px',
                letterSpacing: '-0.02em',
                color: 'var(--ki-text)',
                whiteSpace: 'nowrap',
              }}
            >
              {page === 'home'
                ? 'Project SF 499p'
                : page === 'kg-lab'
                  ? 'KG Lab'
                  : page === 'citations'
                    ? 'Citation Studio'
                    : page === 'code'
                      ? 'Code Studio'
                      : page === 'history'
                        ? 'History'
                        : page === 'settings'
                          ? 'Settings'
                          : 'KI-Studio'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {page === 'kg-lab' && (
              <>
                <button
                  type="button"
                  className="liquid-glass-subtle toggle-squash"
                  onClick={handleNewSurvey}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    height: '34px',
                    padding: '0 11px',
                    borderRadius: '11px',
                    color: 'var(--ki-text)',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={13} />
                  New Survey
                </button>
                <button
                  type="button"
                  className="liquid-glass-subtle toggle-squash"
                  disabled={!runData}
                  onClick={() => handleDownloadFormat('zip')}
                  title="Download bundle (.zip)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    height: '34px',
                    padding: '0 11px',
                    borderRadius: '11px',
                    color: 'var(--ki-text)',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: runData ? 'pointer' : 'not-allowed',
                    opacity: runData ? 1 : 0.5,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Download size={13} />
                  Export
                </button>
                <button
                  type="button"
                  className="liquid-glass-subtle toggle-squash"
                  onClick={() => setChatOpen((c) => !c)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    height: '34px',
                    padding: '0 11px',
                    borderRadius: '11px',
                    color: 'var(--ki-text)',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    borderColor: chatOpen ? 'var(--ki-warm)' : undefined,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <MessageSquare size={13} />
                  {chatOpen ? 'Hide Chat' : 'Chat'}
                </button>
              </>
            )}
            <button
              type="button"
              className="liquid-glass-subtle toggle-squash"
              onClick={() => setBridgeDrawerOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '34px',
                padding: '0 12px',
                borderRadius: '11px',
                color: 'var(--ki-text)',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'var(--ki-font-mono)',
                whiteSpace: 'nowrap',
              }}
            >
              <PlugZap size={13} style={{ color: bridgeHealth?.ok ? 'var(--ki-ok)' : 'var(--ki-warm)' }} />
              {bridgeHealth?.ok ? 'Bridge ON' : 'Bridge'}
            </button>
            <button
              type="button"
              className="liquid-glass-subtle toggle-squash"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open Command Palette"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                height: '34px',
                padding: '0 11px',
                borderRadius: '11px',
                color: 'var(--ki-text)',
                fontSize: '11.5px',
                cursor: 'pointer',
                fontFamily: 'var(--ki-font-mono)',
                whiteSpace: 'nowrap',
              }}
            >
              <Command size={13} />K
            </button>
            <button
              type="button"
              className="liquid-glass-subtle toggle-squash"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Dark mode active. Switch to Light mode' : 'Light mode active. Switch to Dark mode'}
              title={isDark ? 'Dark mode is ON (click for Light)' : 'Light mode is ON (click for Dark)'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '34px',
                padding: '0 12px',
                borderRadius: '11px',
                color: 'var(--ki-text)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {isDark ? <Moon size={13} /> : <Sun size={13} />}
              {isDark ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              className="liquid-glass-subtle toggle-squash"
              onClick={handleSignOut}
              title={isReadOnly ? 'Guest (Read-Only) — click to switch profile' : 'Admin — click to sign out'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                height: '34px',
                padding: '0 10px',
                borderRadius: '11px',
                color: isReadOnly ? 'var(--ki-muted)' : 'var(--ki-warm)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'var(--ki-font-mono)',
                whiteSpace: 'nowrap',
              }}
            >
              {isReadOnly ? <User size={12} /> : <Shield size={12} />}
              {isReadOnly ? 'Guest' : 'Admin'}
              <LogOut size={11} style={{ opacity: 0.7 }} />
            </button>
          </div>
        </header>
      )}

      {/* Main Content Area offset smoothly from floating left dock */}
      <div
        className="ki-main-with-rail"
        style={{
          position: 'relative',
          zIndex: 10,
          paddingLeft: zenMode ? '0px' : '100px',
          paddingRight: zenMode ? '0px' : '16px',
          paddingTop: zenMode ? '0px' : '84px',
          paddingBottom: page === 'home' ? '14px' : '36px',
          minHeight: '100vh',
        }}
      >
        {notice && !zenMode && (
          <div style={{ maxWidth: '1440px', marginInline: 'auto', marginBottom: '12px' }}>
            <div {...stylex.props(styles.banner)}>
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: 700, color: 'inherit' }}
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {page === 'home' ? (
          <div style={{ maxWidth: '1440px', marginInline: 'auto' }}>
            <HomeCommandView
              isDark={isDark}
              steps={steps}
              nodeCount={nodeCount}
              edgeCount={edgeCount}
              paperCount={runData?.papers.length || 0}
              recentSessions={historySessions}
              recentDocs={recentDocs}
              bridgeHealth={bridgeHealth}
              oauthActive={Boolean(oauthToken)}
              lastIntegrityPct={kiStats.integrityPct}
              lastHumanScore={kiStats.humanScore}
              lastWatermarksPurged={kiStats.watermarksPurged}
              activeModelLabel={modelLabel}
              onNavigate={navigate}
              onQuickResearch={(topic) => {
                navigate('kg-lab');
                void handleRunPipeline(topic);
              }}
              onQuickRefineText={(text) => {
                setKiInitialText(text);
                navigate('ki-studio');
              }}
              onQuickUploadFile={(file) => {
                setKiInitialFile(file);
                navigate('ki-studio');
              }}
              onOpenPalette={() => setPaletteOpen(true)}
              onOpenBridgeDrawer={() => setBridgeDrawerOpen(true)}
              onOpenSession={handleContinueSession}
            />
          </div>
        ) : showKIStudio ? (
          <div style={{ maxWidth: '1440px', marginInline: 'auto', paddingTop: zenMode ? 0 : '6px' }}>
            <KIStudioWorkspace
              initialTab={studioInitialTab}
              initialText={kiInitialText}
              initialFile={kiInitialFile}
              onConsumeInitialFile={() => setKiInitialFile(null)}
              activePapers={runData?.papers || []}
              activeRunId={runData?.run_id || null}
              oauthToken={oauthToken}
              bridgeHealth={bridgeHealth}
              engineMode={engineMode}
              onOpenBridgeDrawer={() => setBridgeDrawerOpen(true)}
              zenMode={zenMode}
              onToggleZen={() => setZenMode((z) => !z)}
              onMetricsUpdate={setKiStats}
              isReadOnly={isReadOnly}
            />
          </div>
        ) : (
          <div
            {...stylex.props(styles.workspaceGrid)}
            style={{
              gridTemplateColumns: page === 'kg-lab' && chatOpen ? 'minmax(0, 1fr) 360px' : 'minmax(0, 1fr)',
            }}
          >
            <main {...stylex.props(styles.mainCol)}>
              {page === 'history' ? (
                <HistoryPage
                  sessions={historySessions}
                  onContinueSession={handleContinueSession}
                  onEditSession={async (id, title) => {
                    if (isReadOnly) {
                      setNotice('Guest mode is read-only. Sign in as Admin to rename sessions.');
                      return;
                    }
                    await updateHistorySession(id, { title });
                    refreshHistory();
                  }}
                  onTogglePause={async (id, nextStatus) => {
                    if (isReadOnly) {
                      setNotice('Guest mode is read-only. Sign in as Admin to modify sessions.');
                      return;
                    }
                    await updateHistorySession(id, { status: nextStatus });
                    refreshHistory();
                  }}
                  onDeleteSession={async (id) => {
                    if (isReadOnly) {
                      setNotice('Guest mode is read-only. Sign in as Admin to delete sessions.');
                      return;
                    }
                    await deleteHistorySession(id);
                    refreshHistory();
                  }}
                  onClearAll={async () => {
                    if (isReadOnly) {
                      setNotice('Guest mode is read-only. Sign in as Admin to clear history.');
                      return;
                    }
                    await clearAllHistory();
                    refreshHistory();
                  }}
                  onBackToWorkspace={() => navigate('kg-lab')}
                />
              ) : page === 'settings' && settings ? (
                <SettingsPage
                  settings={settings}
                  health={health}
                  oauthToken={oauthToken}
                  onSetOAuthToken={setOAuthToken}
                  onSaveSettings={handleSaveSettings}
                  onBackToWorkspace={() => navigate('kg-lab')}
                />
              ) : (
                <>
                  <HeroCommandCard
                    query={query}
                    onChangeQuery={setQuery}
                    deepScrape={deepScrape}
                    onToggleDeepScrape={setDeepScrape}
                    isRunning={isRunning}
                    onRunPipeline={() => void handleRunPipeline()}
                    onAutoDiscoverSurvey={handleAutoDiscover}
                    onUploadSeedPdf={handleUploadSeedPdf}
                    seedTitle={seedTitle}
                    seedRefs={seedRefs}
                    discoveredSurveys={discoveredSurveys}
                    onSelectSurvey={(s) => {
                      setSeedId(s.id);
                      setSeedTitle(s.title);
                      setSeedRefs(s.references || []);
                    }}
                    nodeCount={nodeCount}
                    edgeCount={edgeCount}
                    paperCount={runData?.papers.length || 0}
                    surveyCount={(runData?.papers || []).filter((p) => p.is_survey).length}
                    llmStatus={runData?.llm_status || null}
                  />

                  <PipelineBlueprint steps={steps} />

                  <DualKGViewer
                    elements={elements}
                    runId={runData?.run_id || null}
                    isDark={isDark}
                    onSelectElement={setSelectedElement}
                    onDownloadFormat={handleDownloadFormat}
                  />

                  <AgentBentoGrid
                    runId={runData?.run_id || null}
                    litReview={runData?.lit_review || ''}
                    datasetsTraining={runData?.datasets_training || []}
                    auditChecklist={runData?.audit_checklist || ''}
                    pytestScript={runData?.pytest_script || ''}
                    onClickCitation={handleClickCitation}
                    onExportWorkspace={handleExportWorkspace}
                    onDownloadFormat={handleDownloadFormat}
                  />
                </>
              )}
            </main>

            {page === 'kg-lab' && chatOpen && (
              <ChatSidebar
                messages={chatMessages}
                scopedNodeId={scopedNodeId}
                onClearScope={() => setScopedNodeId(null)}
                liveLogs={liveLogs}
                thinkingSteps={chatThinkingSteps}
                isSending={isChatSending}
                onSend={handleSendChat}
              />
            )}
          </div>
        )}
      </div>

      <TraceDrawer
        selected={selectedElement}
        edges={edgesList}
        onClose={() => setSelectedElement(null)}
        onAskGeminiAboutNode={handleAskGeminiAboutNode}
      />

      <BridgeConnectDrawer
        open={bridgeDrawerOpen}
        onClose={() => setBridgeDrawerOpen(false)}
        health={bridgeHealth}
        onHealthUpdate={setBridgeHealth}
        engineMode={engineMode}
        onSelectEngineMode={setEngineMode}
        oauthActive={Boolean(oauthToken)}
      />

      <CommandPalette
        open={paletteOpen}
        isDark={isDark}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenBridge={() => setBridgeDrawerOpen(true)}
        onToggleZen={showKIStudio ? () => setZenMode((z) => !z) : undefined}
      />
    </div>
  );
}
