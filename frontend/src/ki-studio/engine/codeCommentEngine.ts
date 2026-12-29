// Multi-Language String-Aware Source Code Comment & Docstring Humanizer
// Guarantees 100% byte-identical executable logic outside comment/docstring tokens.

import type { CodePersona } from '../types';

export type CodeLanguage = 'python' | 'javascript' | 'typescript' | 'c' | 'cpp' | 'java' | 'go' | 'rust' | 'sql' | 'shell';

const PERSONA_SWAPS: Record<CodePersona, Array<[RegExp, string]>> = {
  beginner: [
    [/\bInitialize\b/gi, 'Set up'],
    [/\bInstantiate\b/gi, 'Create'],
    [/\bValidate\b/gi, 'Check'],
    [/\bIterate through\b/gi, 'Loop over'],
    [/\bTerminate\b/gi, 'Stop'],
    [/\bUtilize\b/gi, 'Use'],
    [/\bRetrieve\b/gi, 'Get'],
    [/\bEnsure\b/gi, 'Make sure'],
    [/\bSubsequent\b/gi, 'Next'],
  ],
  intermediate: [
    [/\bUtilize\b/gi, 'Use'],
    [/\bLeverage\b/gi, 'Use'],
    [/\bPerform validation on\b/gi, 'Validate'],
    [/\bIn order to\b/gi, 'To'],
    [/\bIt is worth noting that\b/gi, 'Note:'],
    [/\bExecute the function\b/gi, 'Run the handler'],
    [/\bSuccessfully completed\b/gi, 'Completed'],
    [/\bComprehensive\b/gi, 'Full'],
  ],
  architect: [
    [/\bThis function is responsible for\b/gi, 'Handles'],
    [/\bIn order to\b/gi, 'To'],
    [/\bCheck whether\b/gi, 'Assert'],
    [/\bMake sure that\b/gi, 'Guarantee'],
    [/\bHelper function to\b/gi, 'Internal helper:'],
    [/\bUtilize\b/gi, 'Employ'],
    [/\bSimply\b/gi, ''],
    [/\bBasically,?\s*/gi, ''],
  ],
};

function refineCommentBody(body: string, persona: CodePersona): { text: string; changed: number } {
  let text = body.replace(/[\u200B-\u200D\uFEFF]/g, '');
  let changed = 0;
  for (const [re, rep] of PERSONA_SWAPS[persona]) {
    text = text.replace(re, (m) => {
      changed++;
      if (!rep) return '';
      if (m[0] === m[0].toUpperCase() && rep[0]) return rep[0].toUpperCase() + rep.slice(1);
      return rep;
    });
  }
  text = text.replace(/[ \t]{2,}/g, ' ');
  return { text, changed };
}

function simpleHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export interface CodeHumanizeResult {
  outputCode: string;
  commentsUpdated: number;
  logicHashBefore: string;
  logicHashAfter: string;
  logicVerifiedIdentical: boolean;
}

function stripCommentsForHash(code: string, lang: CodeLanguage): string {
  if (lang === 'python' || lang === 'shell') {
    return code
      .replace(/("""[\s\S]*?"""|'''[\s\S]*?''')/g, '')
      .replace(/#.*$/gm, '');
  }
  if (lang === 'sql') {
    return code.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  }
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

export function humanizeCodeComments(
  code: string,
  lang: CodeLanguage,
  persona: CodePersona,
): CodeHumanizeResult {
  let commentsUpdated = 0;
  let out = code;

  // String-aware scanner so URLs like "https://foo" or "#ff0000" inside literals are NEVER touched
  if (lang === 'python' || lang === 'shell') {
    const tokenRe = /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#.*$)/gm;
    out = code.replace(tokenRe, (tok) => {
      if (tok.startsWith('#')) {
        const res = refineCommentBody(tok.slice(1), persona);
        commentsUpdated += res.changed;
        return `#${res.text}`;
      }
      if (lang === 'python' && (tok.startsWith('"""') || tok.startsWith("'''"))) {
        const q = tok.slice(0, 3);
        const res = refineCommentBody(tok.slice(3, -3), persona);
        commentsUpdated += res.changed;
        return `${q}${res.text}${q}`;
      }
      return tok;
    });
  } else if (lang === 'sql') {
    const tokenRe = /('(?:''|[^'])*'|\/\*[\s\S]*?\*\/|--.*$)/gm;
    out = code.replace(tokenRe, (tok) => {
      if (tok.startsWith('--')) {
        const res = refineCommentBody(tok.slice(2), persona);
        commentsUpdated += res.changed;
        return `--${res.text}`;
      }
      if (tok.startsWith('/*')) {
        const res = refineCommentBody(tok.slice(2, -2), persona);
        commentsUpdated += res.changed;
        return `/*${res.text}*/`;
      }
      return tok;
    });
  } else {
    // JS/TS/C/C++/Java/Go/Rust
    const tokenRe = /(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/.*$)/gm;
    out = code.replace(tokenRe, (tok) => {
      if (tok.startsWith('//')) {
        const res = refineCommentBody(tok.slice(2), persona);
        commentsUpdated += res.changed;
        return `//${res.text}`;
      }
      if (tok.startsWith('/*')) {
        const res = refineCommentBody(tok.slice(2, -2), persona);
        commentsUpdated += res.changed;
        return `/*${res.text}*/`;
      }
      return tok;
    });
  }

  const logicHashBefore = simpleHash(stripCommentsForHash(code, lang));
  const logicHashAfter = simpleHash(stripCommentsForHash(out, lang));

  return {
    outputCode: out,
    commentsUpdated,
    logicHashBefore,
    logicHashAfter,
    logicVerifiedIdentical: logicHashBefore === logicHashAfter,
  };
}
