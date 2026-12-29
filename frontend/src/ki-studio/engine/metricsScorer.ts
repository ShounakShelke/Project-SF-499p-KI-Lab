// Stage 15: Multi-Metric Telemetry & Word Diff Engine (Zero-AI)

import { diffWords } from 'diff';
import type { TextMetrics } from '../types';

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

function splitSentences(text: string): string[] {
  const stripped = text
    .replace(/⟦KI_LOCK_\d{4}⟧/g, 'TOKEN')
    .replace(/\\[a-zA-Z]+\{[^}]*\}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return [];
  return stripped
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
}

function tokenizeWords(text: string): string[] {
  const cleaned = text.replace(/⟦KI_LOCK_\d{4}⟧/g, ' ');
  return cleaned.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
}

function computeNGramEntropy(words: string[]): { entropy: number; repeatPct: number } {
  if (words.length < 6) return { entropy: 0, repeatPct: 0 };
  const lower = words.map((w) => w.toLowerCase());
  const counts = new Map<string, number>();
  const n = 4;
  const total = lower.length - n + 1;
  for (let i = 0; i < total; i++) {
    const gram = lower.slice(i, i + n).join(' ');
    counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  let repeated = 0;
  let H = 0;
  for (const c of counts.values()) {
    const p = c / total;
    H -= p * Math.log2(p);
    if (c > 1) repeated += c;
  }
  const maxH = Math.log2(Math.max(2, total));
  const normEntropy = Math.min(100, Math.round((H / maxH) * 100));
  const repeatPct = Math.round((repeated / total) * 1000) / 10;
  return { entropy: normEntropy, repeatPct };
}

export function computeTextMetrics(
  text: string,
  extra?: {
    watermarksPurged?: number;
    lockedTokensCount?: number;
    integrityPass?: boolean;
    integrityNote?: string;
  },
): TextMetrics {
  const words = tokenizeWords(text);
  const sentences = splitSentences(text);
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const lengths = sentences.map((s) => tokenizeWords(s).length).filter((n) => n > 0);
  const avgLen = lengths.length > 0 ? lengths.reduce((a, b) => a + b, 0) / lengths.length : wordCount;
  const variance =
    lengths.length > 1
      ? lengths.reduce((acc, l) => acc + Math.pow(l - avgLen, 2), 0) / lengths.length
      : 0;
  const std = Math.sqrt(variance);
  const burstiness = avgLen > 0 ? Math.round((std / avgLen) * 100) / 100 : 0;

  const uniqueWords = new Set(words.map((w) => w.toLowerCase())).size;
  const ttr = wordCount > 0 ? Math.round((uniqueWords / wordCount) * 1000) / 1000 : 0;

  const { entropy, repeatPct } = computeNGramEntropy(words);
  const syllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const fkGrade =
    wordCount > 0
      ? Math.max(0, Math.round((0.39 * (wordCount / sentenceCount) + 11.8 * (syllables / wordCount) - 15.59) * 10) / 10)
      : 0;

  // Composite Human-Likeness Index (0..100)
  const burstScore = Math.min(40, burstiness * 52);
  const ttrScore = Math.min(30, ttr * 42);
  const entScore = Math.min(30, entropy * 0.3);
  const penalty = Math.min(20, repeatPct * 0.8);
  const humanScore = Math.max(0, Math.min(100, Math.round(burstScore + ttrScore + entScore - penalty)));

  return {
    wordCount,
    charCount: text.length,
    sentenceCount: sentences.length,
    avgSentenceLength: Math.round(avgLen * 10) / 10,
    sentenceLengthStd: Math.round(std * 10) / 10,
    burstiness,
    lexicalDiversityTTR: ttr,
    perplexityProxy: entropy,
    maxNGramRepeatPct: repeatPct,
    fleschKincaidGrade: fkGrade,
    watermarksPurged: extra?.watermarksPurged ?? 0,
    lockedTokensCount: extra?.lockedTokensCount ?? 0,
    integrityPass: extra?.integrityPass ?? true,
    integrityNote: extra?.integrityNote ?? 'Verified clean.',
    humanScore,
  };
}

export interface WordDiffChunk {
  value: string;
  added?: boolean;
  removed?: boolean;
}

export function computeWordDiff(before: string, after: string): WordDiffChunk[] {
  const maxSample = 18_000;
  const b = before.length > maxSample ? before.slice(0, maxSample) : before;
  const a = after.length > maxSample ? after.slice(0, maxSample) : after;
  return diffWords(b, a).map((part) => ({
    value: part.value,
    added: part.added,
    removed: part.removed,
  }));
}
