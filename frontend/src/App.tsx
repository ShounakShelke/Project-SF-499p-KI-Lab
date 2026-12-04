import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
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
import { DualKGViewer } from './components/DualKGViewer';
import { FloatingTopBar } from './components/FloatingTopBar';
import { HeroCommandCard } from './components/HeroCommandCard';
import { HistoryPage } from './components/HistoryPage';
import { PipelineBlueprint } from './components/PipelineBlueprint';
import { SettingsPage } from './components/SettingsPage';
import { TraceDrawer } from './components/TraceDrawer';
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

const styles = stylex.create({
  shell: {
    minHeight: '100vh',
    backgroundColor: colors.bgCanvas,
    color: colors.textPrimary,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    paddingTop: '88px',
    paddingBottom: '48px',
    boxSizing: 'border-box',
  },
  workspaceGrid: {
    maxWidth: '1440px',
    marginInline: 'auto',
    paddingInline: '20px',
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
    borderRadius: '12px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardOchre,
    color: colors.textPrimary,
    fontSize: '12.5px',
    fontWeight: 600,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

export default function App() {
  const [isDark, setIsDark] = useState(false);
  const [page, setPage] = useState<'workspace' | 'history' | 'settings'>('workspace');
  const [model, setModel] = useState<ModelChoice>('hydrogen');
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

  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [oauthToken, setOAuthToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => {});
    fetchSettings()
      .then((s) => {
        setSettings(s);
        setModel(s.default_model);
        setThinking(s.default_thinking_level);
      })
      .catch(() => {});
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

  const handleRunPipeline = async () => {
    if (!query.trim() || isRunning) return;
    setIsRunning(true);
    setNotice(null);
    setLiveLogs([`Starting 5-agent LangGraph pipeline for "${query}"...`]);
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: 'idle' })));
    setLiveElements([]);

    try {
      await streamResearchPipeline(
        {
          query,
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
              setSteps((prev) =>
                prev.map((s) => (s.id === agentId ? { ...s, status: 'running' } : s)),
              );
              setLiveLogs((prev) => [...prev, `Started ${payload.label || agentId}`]);
            } else if (eventName === 'agent_complete') {
              const agentId = String(payload.agent || '');
              setSteps((prev) =>
                prev.map((s) => (s.id === agentId ? { ...s, status: 'done' } : s)),
              );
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
            if (result.llm_status.fallback_triggered) {
              setNotice(`Inference via ${result.llm_status.model} (${result.llm_status.reason || 'local fallback'})`);
            }
          },
          onError: (msg) => {
            setNotice(`Pipeline error: ${msg}`);
          },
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
      setNotice(`Loaded seed survey PDF "${parsed.title}" with ${parsed.extracted_references.length} extracted references.`);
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
      if (node) {
        setSelectedElement({ kind: 'node', data: node });
      }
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
            setChatMessages([
              ...nextHistory,
              { role: 'assistant', content: `Error: ${msg}` },
            ]);
          },
        },
      );
    } catch (err) {
      setChatMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: `Error: ${err instanceof Error ? err.message : 'Failed to reach chat endpoint.'}`,
        },
      ]);
    } finally {
      setIsChatSending(false);
      setChatThinkingSteps([]);
    }
  };

  const refreshHistory = useCallback(() => {
    fetchHistory().then(setHistorySessions).catch(() => {});
  }, []);

  useEffect(() => {
    if (page === 'history') refreshHistory();
  }, [page, refreshHistory]);

  const handleSaveSession = async () => {
    if (!runData) return;
    const stamp = new Date().toLocaleString([], {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const heading = `${query.trim().slice(0, 56)} · ${stamp}`;
    try {
      await saveSessionToHistory({
        session_id: runData.run_id,
        title: heading,
        query,
        model_choice: model,
        thinking_level: thinking,
        chat_history: chatMessages,
        run_data: runData,
      });
      setNotice(`Saved session "${heading}" to SQLite History.`);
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
      setPage('workspace');
      setNotice(`Resumed session "${detail.title}" from SQLite.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to resume session');
    }
  };

  const handleNewSurvey = () => {
    setPage('workspace');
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
    const saved = await saveSettings(updated);
    setSettings(saved);
    setModel(saved.default_model);
    setThinking(saved.default_thinking_level);
  };

  return (
    <div
      {...stylex.props(isDark && darkTheme, styles.shell)}
      style={{ colorScheme: isDark ? 'dark' : 'light' }}
    >
      <FloatingTopBar
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        page={page}
        onSetPage={setPage}
        model={model}
        onChangeModel={setModel}
        thinking={thinking}
        onChangeThinking={setThinking}
        chatOpen={chatOpen}
        onToggleChat={() => setChatOpen((c) => !c)}
        onNewSurvey={handleNewSurvey}
        runId={runData?.run_id || null}
        oauthToken={oauthToken}
        llmStatus={runData?.llm_status || null}
        onDownloadFormat={handleDownloadFormat}
        onExportWorkspace={handleExportWorkspace}
        onSaveSession={handleSaveSession}
      />

      <div
        {...stylex.props(styles.workspaceGrid)}
        style={{
          gridTemplateColumns: page === 'workspace' && chatOpen ? 'minmax(0, 1fr) 360px' : 'minmax(0, 1fr)',
        }}
      >
        <main {...stylex.props(styles.mainCol)}>
          {notice && (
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
          )}

          {page === 'history' ? (
            <HistoryPage
              sessions={historySessions}
              onContinueSession={handleContinueSession}
              onEditSession={async (id, title) => {
                await updateHistorySession(id, { title });
                refreshHistory();
              }}
              onTogglePause={async (id, nextStatus) => {
                await updateHistorySession(id, { status: nextStatus });
                refreshHistory();
              }}
              onDeleteSession={async (id) => {
                await deleteHistorySession(id);
                refreshHistory();
              }}
              onClearAll={async () => {
                await clearAllHistory();
                refreshHistory();
              }}
              onBackToWorkspace={() => setPage('workspace')}
            />
          ) : page === 'settings' && settings ? (
            <SettingsPage
              settings={settings}
              health={health}
              oauthToken={oauthToken}
              onSetOAuthToken={setOAuthToken}
              onSaveSettings={handleSaveSettings}
              onBackToWorkspace={() => setPage('workspace')}
            />
          ) : (
            <>
              <HeroCommandCard
                query={query}
                onChangeQuery={setQuery}
                deepScrape={deepScrape}
                onToggleDeepScrape={setDeepScrape}
                isRunning={isRunning}
                onRunPipeline={handleRunPipeline}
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

        {page === 'workspace' && chatOpen && (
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

      <TraceDrawer
        selected={selectedElement}
        edges={edgesList}
        onClose={() => setSelectedElement(null)}
        onAskGeminiAboutNode={handleAskGeminiAboutNode}
      />
    </div>
  );
}
