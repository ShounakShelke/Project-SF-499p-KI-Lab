import React from 'react';
import * as stylex from '@stylexjs/stylex';
import { colors } from '../theme/tokens.stylex';
import type { PipelineStepState } from '../types/research';

const styles = stylex.create({
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '20px 22px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    marginBottom: '14px',
  },
  title: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 700,
    color: colors.textPrimary,
  },
  spacePill: {
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '10.5px',
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    padding: '4px 10px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    color: colors.textPrimary,
  },
  loopCaption: {
    textAlign: 'center',
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '10.5px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: '10px',
    paddingBottom: '6px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'dashed',
    borderBottomColor: colors.borderCrisp,
  },
  flowRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '12px',
  },
  stepNode: {
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '12px',
    padding: '12px 13px',
    backgroundColor: colors.bgCard,
    transition: 'transform 0.15s ease',
  },
  stepOchre: {
    backgroundColor: colors.bgCardOchre,
  },
  stepSage: {
    backgroundColor: colors.bgCardSage,
  },
  stepRunning: {
    boxShadow: '0 0 0 2px #1E463A',
    transform: 'translateY(-2px)',
  },
  stepEyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: '10px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: '4px',
    display: 'flex',
    justifyContent: 'space-between',
  },
  stepTitle: {
    fontSize: '14px',
    fontWeight: 700,
    color: colors.textPrimary,
    marginBottom: '3px',
  },
  stepSub: {
    fontSize: '11.5px',
    color: colors.textMuted,
    lineHeight: 1.35,
  },
});

interface PipelineBlueprintProps {
  steps: PipelineStepState[];
}

export const PipelineBlueprint: React.FC<PipelineBlueprintProps> = ({ steps }) => {
  return (
    <section {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.header)}>
        <h2 {...stylex.props(styles.title)}>
          Process Blueprint: 5-Agent LangGraph Research &amp; Provenance Loop
        </h2>
        <span {...stylex.props(styles.spacePill)}>
          THREE PHASES: DISCOVERY · SYNTHESIS · VERIFICATION
        </span>
      </div>

      <div {...stylex.props(styles.loopCaption)}>
        PROVENANCE LOOP: EVERY AGENT CLAIM STAMPS IMMUTABLE TRACE IDS BACK INTO THE NETWORKX GRAPH
      </div>

      <div {...stylex.props(styles.flowRow)}>
        {steps.map((step, idx) => {
          const isEven = idx % 2 === 0;
          return (
            <div
              key={step.id}
              {...stylex.props(
                styles.stepNode,
                isEven ? styles.stepOchre : styles.stepSage,
                step.status === 'running' && styles.stepRunning,
              )}
            >
              <div {...stylex.props(styles.stepEyebrow)}>
                <span>
                  {step.num} · {step.space}
                </span>
                <span>
                  {step.status === 'done'
                    ? '✓ DONE'
                    : step.status === 'running'
                      ? '● LIVE'
                      : 'READY'}
                </span>
              </div>
              <div {...stylex.props(styles.stepTitle)}>{step.title}</div>
              <div {...stylex.props(styles.stepSub)}>{step.subtitle}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
