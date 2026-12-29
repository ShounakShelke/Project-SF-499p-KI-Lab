// Auto-Citation & Reference Formatter (IEEE, APA 7, MLA 9, Chicago, BibTeX) + KG Node Importer

import type { KICitationRecord } from '../types';
import type { PaperMetadata } from '../../types/research';

export interface RawCitationInput {
  cite_key?: string;
  title: string;
  authors: string;
  year?: number | null;
  venue?: string;
  doi?: string;
  arxiv_id?: string;
  url?: string;
  session_id?: string | null;
}

function makeCiteKey(title: string, authors: string, year?: number | null): string {
  const firstAuthor = (authors.split(/,|and|;/)[0] || 'anon')
    .trim()
    .split(/\s+/)
    .pop()
    ?.replace(/[^A-Za-z]/g, '')
    .toLowerCase() || 'ref';
  const word = (title.match(/[A-Za-z]{4,}/)?.[0] || 'paper').toLowerCase();
  return `${firstAuthor}${year || 'nd'}_${word}`;
}

export function formatAllCitations(input: RawCitationInput): Omit<KICitationRecord, 'id' | 'created_at' | 'updated_at'> {
  const title = input.title.trim() || 'Untitled Work';
  const authors = input.authors.trim() || 'Unknown Author';
  const year = input.year || null;
  const venue = (input.venue || '').trim();
  const doi = (input.doi || '').trim();
  const arxiv_id = (input.arxiv_id || '').trim();
  const url = (input.url || (doi ? `https://doi.org/${doi}` : arxiv_id ? `https://arxiv.org/abs/${arxiv_id}` : '')).trim();
  const cite_key = (input.cite_key || makeCiteKey(title, authors, year)).replace(/[^A-Za-z0-9_:-]/g, '_');

  const yrStr = year ? String(year) : 'n.d.';
  const venuePart = venue ? ` ${venue}` : '';
  const doiPart = doi ? ` https://doi.org/${doi}` : url ? ` ${url}` : '';

  const ieee = `${authors}, "${title},"${venuePart ? ` in${venuePart},` : ''} ${yrStr}.${doi ? ` doi: ${doi}.` : ''}`;
  const apa = `${authors} (${yrStr}). ${title}.${venuePart ? ` *${venue}*.` : ''}${doiPart}`;
  const mla = `${authors}. "${title}."${venuePart ? ` *${venue}*,` : ''} ${yrStr}.${url ? ` ${url}.` : ''}`;
  const chicago = `${authors}. "${title}."${venuePart} (${yrStr}).${doiPart}`;
  const bibtex = [
    `@article{${cite_key},`,
    `  title     = {${title}},`,
    `  author    = {${authors}},`,
    venue ? `  journal   = {${venue}},` : null,
    year ? `  year      = {${year}},` : null,
    doi ? `  doi       = {${doi}},` : null,
    arxiv_id ? `  eprint    = {${arxiv_id}},` : null,
    url ? `  url       = {${url}},` : null,
    `}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    session_id: input.session_id ?? null,
    cite_key,
    title,
    authors,
    year,
    venue,
    doi,
    arxiv_id,
    url,
    bibtex,
    apa,
    ieee,
    mla,
    chicago,
  };
}

export function paperToCitation(paper: PaperMetadata, sessionId?: string | null) {
  return formatAllCitations({
    cite_key: paper.id,
    title: paper.title,
    authors: paper.authors?.length ? paper.authors.join(', ') : 'Unknown Authors',
    year: paper.year,
    venue: paper.venue || '',
    doi: paper.doi || '',
    arxiv_id: paper.arxiv_id || '',
    url: paper.url || paper.pdf_url || '',
    session_id: sessionId || null,
  });
}

export function parseQuickReferenceText(raw: string): RawCitationInput {
  const s = raw.trim();
  const doiMatch = s.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/);
  const arxivMatch = s.match(/(\d{4}\.\d{4,5}(?:v\d+)?)/);
  const yearMatch = s.match(/\b(19|20)\d{2}\b/);
  const urlMatch = s.match(/https?:\/\/\S+/);
  const titleQuoted = s.match(/"([^"]+)"/)?.[1];
  return {
    title: titleQuoted || s.slice(0, 120),
    authors: s.split(/["(]/)[0].replace(/[.,]+$/, '').trim() || 'Unknown Author',
    year: yearMatch ? Number(yearMatch[0]) : null,
    doi: doiMatch?.[0] || '',
    arxiv_id: arxivMatch?.[1] || '',
    url: urlMatch?.[0] || '',
    venue: '',
  };
}
