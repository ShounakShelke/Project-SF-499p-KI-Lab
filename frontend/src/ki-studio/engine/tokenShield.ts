// Stage 03 (Lossless Structural Token Shield) & Stage 13 (Fact/Citation/Lock Integrity Gate)

import type { DocFileType } from '../types';

export interface TokenVault {
  shieldedText: string;
  tokens: Map<string, string>;
  topLevelKeys: string[];
  numbersSnapshot: string[];
  lockPrefix: string;
}

const TOKEN_PREFIX = '⟦KI_LOCK_';
const TOKEN_SUFFIX = '⟧';

function makeLock(index: number): string {
  return `${TOKEN_PREFIX}${String(index).padStart(4, '0')}${TOKEN_SUFFIX}`;
}

export function shieldStructuredContent(
  input: string,
  fileType: DocFileType,
  customLockedTerms: string[] = [],
): TokenVault {
  const tokens = new Map<string, string>();
  let idx = 0;

  const lock = (raw: string): string => {
    if (!raw) return raw;
    const key = makeLock(++idx);
    tokens.set(key, raw);
    return key;
  };

  let text = input;

  // Custom glossary terms locked first (longest first to avoid partial shadowing)
  const cleanedTerms = customLockedTerms
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const term of cleanedTerms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`\\b${escaped}\\b`, 'g'), (m) => lock(m));
  }

  // Always protect URLs, DOIs, emails, arXiv IDs
  text = text.replace(/https?:\/\/[^\s<>"{}|\\^`[\]]+/g, (m) => lock(m));
  text = text.replace(/\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/g, (m) => lock(m));
  text = text.replace(/\barXiv:\d{4}\.\d{4,5}(?:v\d+)?\b/gi, (m) => lock(m));
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) => lock(m));

  if (fileType === 'tex') {
    // 1. Protect LaTeX comments (unescaped % to end of line)
    text = text.replace(/(?<!\\)%.*$/gm, (m) => lock(m));

    // 2. Protect verbatim / lstlisting / minted / equation / align / figure / table / tikzpicture / bibitem blocks
    const protectedEnvs = [
      'verbatim', 'Verbatim', 'lstlisting', 'minted', 'equation', 'equation\\*',
      'align', 'align\\*', 'gather', 'gather\\*', 'multline', 'multline\\*',
      'eqnarray', 'eqnarray\\*', 'math', 'displaymath', 'tikzpicture',
      'tabular', 'tabularx', 'tabular\\*', 'algorithm', 'algorithmic',
      'thebibliography', 'IEEEbiography', 'filecontents', 'filecontents\\*',
    ];
    for (const env of protectedEnvs) {
      const re = new RegExp(`\\\\begin\\{${env}\\}[\\s\\S]*?\\\\end\\{${env}\\}`, 'g');
      text = text.replace(re, (m) => lock(m));
    }

    // 3. Protect display math $$...$$ and \[...\]
    text = text.replace(/\$\$[\s\S]*?\$\$/g, (m) => lock(m));
    text = text.replace(/\\\[[\s\S]*?\\\]/g, (m) => lock(m));

    // 4. Protect inline math \(...\) and $...$ (single-line safe)
    text = text.replace(/\\\([\s\S]*?\\\)/g, (m) => lock(m));
    text = text.replace(/(?<!\\)\$(?!\$)(?:\\.|[^$\\])+(?<!\\)\$/g, (m) => lock(m));

    // 5. Protect preamble before \begin{document}
    const beginDocIdx = text.indexOf('\\begin{document}');
    if (beginDocIdx >= 0) {
      const headEnd = beginDocIdx + '\\begin{document}'.length;
      text = lock(text.slice(0, headEnd)) + text.slice(headEnd);
    }

    // 6. Protect \end{document} and bibliography/metadata commands
    text = text.replace(/\\end\{document\}/g, (m) => lock(m));
    text = text.replace(
      /\\(?:cite[a-zA-Z*]*|ref|eqref|pageref|autoref|cref|Cref|label|url|href|includegraphics|bibliography|bibliographystyle|input|include|newcommand|renewcommand|def|title|author|thanks|IEEEkeywords|maketitle|section\*?|subsection\*?|subsubsection\*?|paragraph\*?|chapter\*?)(?:\[[^\]]*\])?(?:\{[^{}]*\})+/g,
      (m) => lock(m),
    );
    // 7. Protect remaining standalone LaTeX commands (e.g., \textbf{...} wrapper tags, \LaTeX, \noindent, etc.)
    text = text.replace(/\\(?:begin|end)\{[^}]+\}(?:\[[^\]]*\])?/g, (m) => lock(m));
    text = text.replace(/\\[a-zA-Z@]+\*?/g, (m) => lock(m));
  } else if (fileType === 'md') {
    // Frontmatter
    text = text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, (m) => lock(m));
    // Fenced code blocks
    text = text.replace(/```[\s\S]*?```/g, (m) => lock(m));
    // Inline code
    text = text.replace(/`[^`\n]+`/g, (m) => lock(m));
    // Display/inline math
    text = text.replace(/\$\$[\s\S]*?\$\$/g, (m) => lock(m));
    text = text.replace(/(?<!\\)\$(?!\$)(?:\\.|[^$\\])+(?<!\\)\$/g, (m) => lock(m));
    // Markdown headings markers & link targets
    text = text.replace(/^(#{1,6}\s+)/gm, (m) => lock(m));
    text = text.replace(/\]\([^)]+\)/g, (m) => lock(m));
  }

  // Protect bracketed academic citations like [1], [2, 3], [PaperID]
  text = text.replace(/\[(?:[A-Za-z0-9_.:-]+\s*(?:,\s*[A-Za-z0-9_.:-]+)*)\]/g, (m) => lock(m));

  // Protect numeric literals / percentages / units to guarantee zero fact drift
  const numbersSnapshot: string[] = [];
  text = text.replace(/\b\d+(?:\.\d+)?%?(?:x|×|ms|s|GB|MB|KB|Hz|kHz|MHz|GHz|px|pt|nm|mm|cm|m|km)?\b/g, (m) => {
    numbersSnapshot.push(m);
    return lock(m);
  });

  // Record only top-level keys actually present in shieldedText (nested locks inside preamble/envs are restored automatically)
  const topLevelKeys = Array.from(tokens.keys()).filter((k) => text.includes(k));

  return {
    shieldedText: text,
    tokens,
    topLevelKeys,
    numbersSnapshot,
    lockPrefix: TOKEN_PREFIX,
  };
}

export function verifyIntegrity(candidateText: string, vault: TokenVault): {
  pass: boolean;
  droppedLocks: string[];
  note: string;
} {
  const droppedLocks: string[] = [];
  for (const key of vault.topLevelKeys) {
    if (!candidateText.includes(key)) {
      droppedLocks.push(key);
    }
  }
  const pass = droppedLocks.length === 0;
  return {
    pass,
    droppedLocks,
    note: pass
      ? `All ${vault.tokens.size} locked tokens (${vault.topLevelKeys.length} top-level spans: math, citations, tags, numbers) preserved 100%.`
      : `${droppedLocks.length} locked token(s) missing — safe rollback applied.`,
  };
}

export function restoreStructuredContent(shieldedText: string, vault: TokenVault): string {
  // Restore in reverse order in case nested tokens exist (e.g., locked preamble containing URL)
  const entries = Array.from(vault.tokens.entries()).reverse();
  let restored = shieldedText;
  for (const [key, value] of entries) {
    if (restored.includes(key)) {
      restored = restored.split(key).join(value);
    }
  }
  return restored;
}
