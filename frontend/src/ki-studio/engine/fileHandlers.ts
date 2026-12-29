// Format-Safe In-Place Document Processors: .docx (OOXML via jszip), .tex, .md, .txt, and bulk .zip

import JSZip from 'jszip';
import type { DocFileType, PipelineConfig, PipelineResult } from '../types';
import { runDeterministicPipeline } from './deterministicPipeline';
import { scrubDocxMetadataXml } from './unicodeScrubber';

export function detectFileType(filename: string): DocFileType {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.tex') || lower.endsWith('.ltx')) return 'tex';
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  if (lower.endsWith('.zip')) return 'zip';
  if (/\.(py|js|ts|tsx|jsx|c|cpp|h|hpp|java|go|rs|sql|sh)$/.test(lower)) return 'code';
  return 'txt';
}

export interface DocxProcessOutput {
  blob: Blob;
  extractedBefore: string;
  extractedAfter: string;
  result: PipelineResult;
  paragraphCount: number;
  metadataPurged: number;
}

/**
 * In-place DOCX OOXML run-level processor:
 * Parses word/document.xml, transforms ONLY <w:t> prose runs while preserving 100% of
 * <w:rPr>, <w:pPr>, fonts, tables, styles, drawings, equations, headers & footers.
 */
export async function processDocxInPlace(
  fileOrBytes: File | ArrayBuffer | Uint8Array,
  config?: Partial<PipelineConfig>,
): Promise<DocxProcessOutput> {
  const zip = await JSZip.loadAsync(fileOrBytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Invalid .docx archive: missing word/document.xml');
  }

  const xmlStr = await docFile.async('string');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlStr, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error('Failed to parse word/document.xml');
  }

  const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
  const beforeLines: string[] = [];
  const afterLines: string[] = [];
  let totalPurged = 0;
  let totalLocked = 0;
  let totalDropped: string[] = [];
  let totalRollbacks = 0;
  let combinedAudit: PipelineResult['auditLog'] = [];

  const getNearestWParagraph = (el: Element): Element | null => {
    let cur = el.parentElement;
    while (cur) {
      if (cur.tagName === 'w:p') return cur;
      cur = cur.parentElement;
    }
    return null;
  };

  for (const p of paragraphs) {
    // Exclude <w:t> elements owned by nested inner <w:p> nodes (e.g. textboxes / AlternateContent)
    const tNodes = Array.from(p.getElementsByTagName('w:t')).filter(
      (n) => getNearestWParagraph(n) === p,
    );
    if (tNodes.length === 0) continue;

    // Collect full paragraph text for coherent context, preserve single-run spacing
    const rawRuns = tNodes.map((n) => n.textContent || '');
    const joined = rawRuns.join('');
    if (joined.trim().length < 2) continue;

    beforeLines.push(joined);

    // If single run or multi-run: transform per run carefully only when run has >= 24 chars
    // (or whole paragraph when single run) so inline bold/italic runs stay aligned cleanly
    const paraResult = runDeterministicPipeline(joined, 'txt', config);
    if (tNodes.length === 1) {
      tNodes[0].textContent = paraResult.outputText;
      tNodes[0].setAttribute('xml:space', 'preserve');
      afterLines.push(paraResult.outputText);
    } else {
      const rebuilt: string[] = [];
      for (const node of tNodes) {
        const val = node.textContent || '';
        if (val.trim().length >= 18) {
          const r = runDeterministicPipeline(val, 'txt', config);
          node.textContent = r.outputText;
          node.setAttribute('xml:space', 'preserve');
          rebuilt.push(r.outputText);
          totalPurged += r.watermarksPurged;
          totalLocked += r.lockedCount;
          totalDropped = totalDropped.concat(r.droppedLocks);
          totalRollbacks += r.rolledBackSegments;
        } else {
          rebuilt.push(val);
        }
      }
      afterLines.push(rebuilt.join(''));
    }

    if (tNodes.length === 1) {
      totalPurged += paraResult.watermarksPurged;
      totalLocked += paraResult.lockedCount;
      totalDropped = totalDropped.concat(paraResult.droppedLocks);
      totalRollbacks += paraResult.rolledBackSegments;
    }
    if (combinedAudit.length === 0) {
      combinedAudit = paraResult.auditLog;
    }
  }

  const serializer = new XMLSerializer();
  const updatedXml = serializer.serializeToString(doc);
  zip.file('word/document.xml', updatedXml);

  // Stage 02: Scrub generator/C2PA markers inside docProps XML files
  let metadataPurged = 0;
  for (const propPath of ['docProps/core.xml', 'docProps/app.xml', 'docProps/custom.xml']) {
    const f = zip.file(propPath);
    if (f) {
      const raw = await f.async('string');
      const cleaned = scrubDocxMetadataXml(raw);
      if (cleaned.purgedCount > 0) {
        metadataPurged += cleaned.purgedCount;
        zip.file(propPath, cleaned.xml);
      }
    }
  }

  const outBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const extractedBefore = beforeLines.join('\n\n');
  const extractedAfter = afterLines.join('\n\n');

  const summaryResult = runDeterministicPipeline(extractedBefore, 'txt', {
    ...config,
    enabledStages: [15],
  });
  summaryResult.outputText = extractedAfter;
  summaryResult.watermarksPurged = totalPurged + metadataPurged;
  summaryResult.lockedCount = totalLocked;
  summaryResult.droppedLocks = totalDropped;
  summaryResult.rolledBackSegments = totalRollbacks;
  summaryResult.auditLog = combinedAudit;
  summaryResult.afterMetrics.watermarksPurged = totalPurged + metadataPurged;
  summaryResult.afterMetrics.lockedTokensCount = totalLocked;

  return {
    blob: outBlob,
    extractedBefore,
    extractedAfter,
    result: summaryResult,
    paragraphCount: beforeLines.length,
    metadataPurged,
  };
}

export interface BulkZipEntry {
  path: string;
  fileType: DocFileType;
  status: 'processed' | 'skipped' | 'error';
  watermarksPurged: number;
  lockedTokens: number;
  burstinessBefore: number;
  burstinessAfter: number;
  beforePreview: string;
  afterPreview: string;
  error?: string;
}

export async function processBulkZipArchive(
  zipFile: File | ArrayBuffer,
  config?: Partial<PipelineConfig>,
): Promise<{ outputBlob: Blob; entries: BulkZipEntry[] }> {
  const inZip = await JSZip.loadAsync(zipFile);
  const outZip = new JSZip();
  const entries: BulkZipEntry[] = [];

  const fileNames = Object.keys(inZip.files).sort();
  for (const relPath of fileNames) {
    const f = inZip.files[relPath];
    if (f.dir) {
      outZip.folder(relPath);
      continue;
    }
    if (relPath.startsWith('__MACOSX/') || relPath.endsWith('.DS_Store')) continue;
    const ftype = detectFileType(relPath);

    try {
      if (ftype === 'docx') {
        const bytes = await f.async('arraybuffer');
        const processed = await processDocxInPlace(bytes, config);
        outZip.file(relPath, processed.blob);
        entries.push({
          path: relPath,
          fileType: ftype,
          status: 'processed',
          watermarksPurged: processed.result.watermarksPurged,
          lockedTokens: processed.result.lockedCount,
          burstinessBefore: processed.result.beforeMetrics.burstiness,
          burstinessAfter: processed.result.afterMetrics.burstiness,
          beforePreview: processed.extractedBefore.slice(0, 320),
          afterPreview: processed.extractedAfter.slice(0, 320),
        });
      } else if (ftype === 'tex' || ftype === 'md' || ftype === 'txt') {
        const content = await f.async('string');
        const res = runDeterministicPipeline(content, ftype, config);
        outZip.file(relPath, res.outputText);
        entries.push({
          path: relPath,
          fileType: ftype,
          status: 'processed',
          watermarksPurged: res.watermarksPurged,
          lockedTokens: res.lockedCount,
          burstinessBefore: res.beforeMetrics.burstiness,
          burstinessAfter: res.afterMetrics.burstiness,
          beforePreview: content.slice(0, 320),
          afterPreview: res.outputText.slice(0, 320),
        });
      } else {
        // Preserve binary/code assets untouched in archive
        const raw = await f.async('uint8array');
        outZip.file(relPath, raw);
        entries.push({
          path: relPath,
          fileType: ftype,
          status: 'skipped',
          watermarksPurged: 0,
          lockedTokens: 0,
          burstinessBefore: 0,
          burstinessAfter: 0,
          beforePreview: '',
          afterPreview: '',
        });
      }
    } catch (err) {
      const raw = await f.async('uint8array');
      outZip.file(relPath, raw);
      entries.push({
        path: relPath,
        fileType: ftype,
        status: 'error',
        watermarksPurged: 0,
        lockedTokens: 0,
        burstinessBefore: 0,
        burstinessAfter: 0,
        beforePreview: '',
        afterPreview: '',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const outputBlob = await outZip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { outputBlob, entries };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
