import React, { useRef } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Compass, Play, Sparkles, Upload } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { LLMStatusInfo, PaperMetadata, ReferenceItem } from '../types/research';

const styles = stylex.create({
  heroCard: {
    position: 'relative',
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '24px',
    overflow: 'hidden',
  },
  triCircles: {
    position: 'absolute',
    top: '18px',
    right: '22px',
    pointerEvents: 'none',
  },
  eyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '11px',
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: '6px',
  },
  title: {
    fontSize: '28px',
    lineHeight: 1.15,
    fontWeight: 700,
    margin: '0 0 8px 0',
    color: colors.textPrimary,
    maxWidth: '780px',
  },
  lead: {
    fontSize: '13.5px',
    lineHeight: 1.5,
    color: colors.textMuted,
    margin: '0 0 18px 0',
    maxWidth: '820px',
  },
  commandRow: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: '12px',
  },
  input: {
    flex: '1 1 320px',
    padding: '11px 14px',
    borderRadius: '12px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgInput,
    color: colors.textPrimary,
    fontSize: '13.5px',
    fontFamily: 'inherit',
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
  controlsRow: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: '18px',
  },
  toggleLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    fontSize: '12.5px',
    fontWeight: 500,
    color: colors.textPrimary,
    cursor: 'pointer',
    padding: '6px 12px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardOchreSoft,
  },
  seedChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '11.5px',
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    padding: '5px 11px',
    borderRadius: '999px',
    backgroundColor: colors.bgCardSage,
    color: colors.textPrimary,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: '12px',
  },
  kpiCard: {
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '14px',
    padding: '13px 15px',
    backgroundColor: colors.bgCard,
  },
  kpiSage: {
    backgroundColor: colors.bgCardSage,
  },
  kpiOchre: {
    backgroundColor: colors.bgCardOchre,
  },
  kpiValue: {
    fontSize: '20px',
    fontWeight: 700,
    margin: '4px 0 3px 0',
    color: colors.textPrimary,
  },
  kpiSub: {
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '10.5px',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
});

interface HeroCommandCardProps {
  query: string;
  onChangeQuery: (q: string) => void;
  deepScrape: boolean;
  onToggleDeepScrape: (val: boolean) => void;
  isRunning: boolean;
  onRunPipeline: () => void;
  onAutoDiscoverSurvey: () => void;
  onUploadSeedPdf: (file: File) => void;
  seedTitle: string | null;
  seedRefs: ReferenceItem[];
  discoveredSurveys: PaperMetadata[];
  onSelectSurvey: (s: PaperMetadata) => void;
  nodeCount: number;
  edgeCount: number;
  paperCount: number;
  surveyCount: number;
  llmStatus: LLMStatusInfo | null;
}

export const HeroCommandCard: React.FC<HeroCommandCardProps> = ({
  query,
  onChangeQuery,
  deepScrape,
  onToggleDeepScrape,
  isRunning,
  onRunPipeline,
  onAutoDiscoverSurvey,
  onUploadSeedPdf,
  seedTitle,
  seedRefs,
  discoveredSurveys,
  onSelectSurvey,
  nodeCount,
  edgeCount,
  paperCount,
  surveyCount,
  llmStatus,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section {...stylex.props(styles.heroCard)}>
      <svg {...stylex.props(styles.triCircles)} width="82" height="46" viewBox="0 0 82 46" aria-hidden="true">
        <circle cx="22" cy="23" r="18" fill="#D3E1DC" fillOpacity="0.88" />
        <circle cx="42" cy="23" r="18" fill="#E5CE9A" fillOpacity="0.82" />
        <circle cx="60" cy="23" r="16" fill="#1E463A" fillOpacity="0.72" />
      </svg>

      <div {...stylex.props(styles.eyebrow)}>
        MULTI-AGENT LITERATURE &amp; KNOWLEDGE GRAPH ENGINE · GEMINI 4 + APPLE SILICON
      </div>
      <h1 {...stylex.props(styles.title)}>Research Synthesis &amp; Verification Studio</h1>
      <p {...stylex.props(styles.lead)}>
        Anchor a research topic or seed survey PDF, map citation graphs across open academic APIs, trace every LLM claim
        back to NetworkX nodes, and export executable Pytest + Jupyter verification suites or Google Workspace dossiers.
      </p>

      <div {...stylex.props(styles.commandRow)}>
        <input
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim() && !isRunning) onRunPipeline();
          }}
          placeholder="Enter research topic, seed survey DOI / arXiv ID, or NeurIPS / ACL query..."
          {...stylex.props(styles.input)}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadSeedPdf(f);
          }}
        />
        <button
          type="button"
          {...stylex.props(styles.pillBtn)}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} /> Seed Survey PDF
        </button>

        <button type="button" {...stylex.props(styles.pillBtn)} onClick={onAutoDiscoverSurvey}>
          <Compass size={14} /> Auto-Find Top Survey
        </button>

        <button
          type="button"
          disabled={isRunning || !query.trim()}
          {...stylex.props(styles.pillBtn, styles.pillActive)}
          onClick={onRunPipeline}
        >
          <Play size={14} /> {isRunning ? 'Running Agents...' : 'Run LangGraph Pipeline'}
        </button>
      </div>

      <div {...stylex.props(styles.controlsRow)}>
        <label {...stylex.props(styles.toggleLabel)}>
          <input
            type="checkbox"
            checked={deepScrape}
            onChange={(e) => onToggleDeepScrape(e.target.checked)}
          />
          Deep Scrape Closed Sources (Scholar / ResearchGate / JSTOR / Consensus)
        </label>

        {seedTitle && (
          <span {...stylex.props(styles.seedChip)}>
            <Sparkles size={12} /> Seed: {seedTitle.slice(0, 48)} ({seedRefs.length} refs)
          </span>
        )}
      </div>

      {discoveredSurveys.length > 0 && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
          {discoveredSurveys.slice(0, 3).map((s) => (
            <button
              key={s.id}
              type="button"
              {...stylex.props(styles.pillBtn)}
              onClick={() => onSelectSurvey(s)}
            >
              Use Survey: {s.title.slice(0, 44)} ({s.citation_count} cites)
            </button>
          ))}
        </div>
      )}

      <div {...stylex.props(styles.kpiGrid)}>
        <div {...stylex.props(styles.kpiCard, styles.kpiSage)}>
          <div {...stylex.props(styles.eyebrow)}>KNOWLEDGE GRAPH</div>
          <div {...stylex.props(styles.kpiValue)}>
            {nodeCount} Nodes · {edgeCount} Edges
          </div>
          <div {...stylex.props(styles.kpiSub)}>PROVENANCE-TRACED DIGRAPH</div>
        </div>

        <div {...stylex.props(styles.kpiCard, styles.kpiOchre)}>
          <div {...stylex.props(styles.eyebrow)}>CORPUS COVERAGE</div>
          <div {...stylex.props(styles.kpiValue)}>
            {paperCount} Papers · {surveyCount} Surveys
          </div>
          <div {...stylex.props(styles.kpiSub)}>OPEN APIS + CITATION TREE</div>
        </div>

        <div {...stylex.props(styles.kpiCard)}>
          <div {...stylex.props(styles.eyebrow)}>VERIFICATION SUITE</div>
          <div {...stylex.props(styles.kpiValue)}>5 Pytest Checks</div>
          <div {...stylex.props(styles.kpiSub)}>LEAKAGE + SHAPE + .IPYNB</div>
        </div>

        <div {...stylex.props(styles.kpiCard)}>
          <div {...stylex.props(styles.eyebrow)}>ACTIVE REASONING</div>
          <div {...stylex.props(styles.kpiValue)}>
            {llmStatus ? llmStatus.model.split(' ')[0] : 'Ready'}
          </div>
          <div {...stylex.props(styles.kpiSub)}>
            {llmStatus ? llmStatus.provider.toUpperCase() : 'OAUTH / ADC / APPLE ON-DEVICE'}
          </div>
        </div>
      </div>
    </section>
  );
};
