// Stage 15: Multi-Metric Telemetry, Honest AI Signal Detection & Word Diff Engine

import { diffWords } from 'diff';
import type { TextMetrics } from '../types';

const AI_PHRASE_PATTERNS: Array<{ label: string; re: RegExp; weight: number }> = [
  { label: 'formulaic opener', re: /\b(?:it is worth noting that|it is important to note that|in today's fast-paced world|in the realm of|in conclusion|overall,|taken together,)\b/gi, weight: 4.5 },
  { label: 'AI buzzword', re: /\b(?:delv(?:e|es|ed|ing)|tapestry|testament to|game[- ]changer|plethora of|seamlessly|meticulously|undeniably|pivotal|holistic|intricate|nuanced|multifaceted|multi-faceted|cutting[- ]edge|state[- ]of[- ]the[- ]art|groundbreaking|revolutioniz(?:e|es|ed|ing)|paradigm shift|synergy|foster(?:s|ed|ing)?|underscor(?:e|es|ed|ing))\b/gi, weight: 4.0 },
  { label: 'overused verb', re: /\b(?:leverag(?:e|es|ed|ing)|utiliz(?:e|es|ed|ing)|facilitat(?:e|es|ed|ing)|enhanc(?:e|es|ed|ing)|mitigat(?:e|es|ed|ing)|demonstrat(?:e|es|ed|ing)|streamlin(?:e|es|ed|ing)|employ(?:s|ed|ing)?|illustrat(?:e|es|ed|ing))\b/gi, weight: 1.8 },
  { label: 'stock adjective', re: /\b(?:crucial|vital|robust|comprehensive|novel|significant|notable|substantial|optimal|seamless|transformative|paramount|essential)\b/gi, weight: 1.4 },
  { label: 'transition filler', re: /\b(?:furthermore|moreover|additionally|consequently|subsequently|nevertheless|nonetheless|therefore|specifically|accordingly|thereby|thus|hence|notably|importantly),/gi, weight: 1.7 },
  { label: 'wordy connector', re: /\b(?:in order to|due to the fact that|with respect to|on the other hand|a wide range of|plays a (?:crucial|vital|pivotal) role in|serves as|aims to|seeks to|is designed to|is intended to)\b/gi, weight: 2.2 },
];

const PASSIVE_REGEX = /\b(?:is|are|was|were|been|being)\s+[a-z]+(?:ed|en|wn|nt)\b/gi;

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
    .replace(/\b(?:e\.g|i\.e|et al|Fig|Figs|Eq|Sec|Table|Dr|Mr|Mrs|Prof|vs|No|Vol|pp)\./gi, (m) => m.replace(/\./g, '·'))
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return [];
  return stripped
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/)
    .map((s) => s.replace(/·/g, '.').trim())
    .filter((s) => s.length > 6);
}

function tokenizeWords(text: string): string[] {
  const cleaned = text.replace(/⟦KI_LOCK_\d{4}⟧/g, ' ');
  return cleaned.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
}

function computeMATTR(words: string[], windowSize = 80): number {
  if (words.length === 0) return 0;
  const lower = words.map((w) => w.toLowerCase());
  if (lower.length <= windowSize) {
    return new Set(lower).size / lower.length;
  }
  let total = 0;
  let windows = 0;
  const stride = Math.max(1, Math.floor(windowSize / 4));
  for (let i = 0; i <= lower.length - windowSize; i += stride) {
    total += new Set(lower.slice(i, i + windowSize)).size / windowSize;
    windows++;
  }
  return windows > 0 ? total / windows : 0;
}

function computeNGramEntropy(words: string[]): { entropy: number; repeatPct: number } {
  if (words.length < 8) return { entropy: 50, repeatPct: 0 };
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

function detectAISignals(
  text: string,
  sentences: string[],
  words: string[],
  burstiness: number,
  mattr: number,
  repeatPct: number,
): { aiRiskScore: number; aiSignalCount: number; detectedSignals: string[] } {
  const wc = Math.max(1, words.length);
  const per100 = 100 / wc;
  let weightedHits = 0;
  let totalHits = 0;
  const detectedSignals: string[] = [];

  for (const pat of AI_PHRASE_PATTERNS) {
    const matches = text.match(pat.re);
    if (matches && matches.length > 0) {
      totalHits += matches.length;
      weightedHits += matches.length * pat.weight;
      if (matches.length >= 2 || pat.weight >= 3.5) {
        detectedSignals.push(`${pat.label} (${matches.length})`);
      }
    }
  }

  // Repeated sentence openers
  const openers = new Map<string, number>();
  let consecutiveDupes = 0;
  let prevOpener = '';
  for (const s of sentences) {
    const first = (s.match(/^[A-Za-z]+/)?.[0] || '').toLowerCase();
    if (!first) continue;
    openers.set(first, (openers.get(first) || 0) + 1);
    if (first === prevOpener) consecutiveDupes++;
    prevOpener = first;
  }
  if (consecutiveDupes > 0) {
    detectedSignals.push(`Repeated openers (${consecutiveDupes})`);
  }

  // Passive voice density
  const passiveMatches = text.match(PASSIVE_REGEX) || [];
  const passiveRate = (passiveMatches.length / Math.max(1, sentences.length));
  if (passiveRate > 0.45 && sentences.length >= 4) {
    detectedSignals.push(`High passive rate (${Math.round(passiveRate * 100)}%)`);
  }

  // Em-dash density
  const emDashes = (text.match(/—/g) || []).length;
  if (emDashes >= 3 && emDashes * per100 > 0.5) {
    detectedSignals.push(`Em-dash overuse (${emDashes})`);
  }

  // Uniformity penalty (AI text tends to have low burstiness / uniform sentence lengths)
  let uniformityPenalty = 0;
  if (sentences.length >= 3) {
    if (burstiness < 0.28) {
      uniformityPenalty = 24;
      detectedSignals.push(`Very uniform cadence (CV ${burstiness})`);
    } else if (burstiness < 0.42) {
      uniformityPenalty = 14;
      detectedSignals.push(`Low burstiness (CV ${burstiness})`);
    } else if (burstiness < 0.52) {
      uniformityPenalty = 6;
    }
  }

  // Phrase density normalized per 100 words, gently capped
  const densityScore = Math.min(48, weightedHits * per100 * 6.5);
  const openerPenalty = Math.min(12, consecutiveDupes * 4);
  const passivePenalty = passiveRate > 0.45 ? Math.min(10, (passiveRate - 0.4) * 18) : 0;
  const repeatPenalty = Math.min(14, repeatPct * 1.4);
  const ttrPenalty = mattr < 0.62 && wc >= 40 ? Math.min(10, (0.62 - mattr) * 40) : 0;

  if (repeatPct >= 3.0) {
    detectedSignals.push(`4-gram repeat (${repeatPct}%)`);
  }

  const aiRiskScore = Math.max(
    4,
    Math.min(98, Math.round(densityScore + uniformityPenalty + openerPenalty + passivePenalty + repeatPenalty + ttrPenalty)),
  );

  return {
    aiRiskScore,
    aiSignalCount: totalHits,
    detectedSignals: detectedSignals.slice(0, 6),
  };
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

  const mattr = computeMATTR(words, 80);
  const ttr = wordCount > 0 ? Math.round(mattr * 1000) / 1000 : 0;

  const { entropy, repeatPct } = computeNGramEntropy(words);
  const syllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const fkGrade =
    wordCount > 0
      ? Math.max(0, Math.round((0.39 * (wordCount / sentenceCount) + 11.8 * (syllables / wordCount) - 15.59) * 10) / 10)
      : 0;

  const { aiRiskScore, aiSignalCount, detectedSignals } = detectAISignals(
    text,
    sentences,
    words,
    burstiness,
    mattr,
    repeatPct,
  );

  // Honest verdict based on AI/formulaic risk score — NEVER blindly 100% PASS
  const aiVerdict: 'PASS' | 'REVIEW' | 'FLAGGED' =
    aiRiskScore >= 52 ? 'FLAGGED' : aiRiskScore >= 28 ? 'REVIEW' : 'PASS';

  // Composite Human-Likeness Index (0..100), directly consistent with aiRiskScore
  const humanScore = Math.max(0, Math.min(100, 100 - aiRiskScore));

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
    aiRiskScore,
    aiVerdict,
    aiSignalCount,
    detectedSignals,
  };
}

export interface WordDiffChunk {
  value: string;
  added?: boolean;
  removed?: boolean;
}

export function computeWordDiff(before: string, after: string): WordDiffChunk[] {
  const maxSample = 24_000;
  const b = before.length > maxSample ? before.slice(0, maxSample) : before;
  const a = after.length > maxSample ? after.slice(0, maxSample) : after;
  return diffWords(b, a).map((part) => ({
    value: part.value,
    added: part.added,
    removed: part.removed,
  }));
}
