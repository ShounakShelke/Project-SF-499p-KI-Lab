import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  Check,
  Code2,
  Copy,
  Download,
  FolderArchive,
  History,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  CodePersona,
  DocStatus,
  KICitationRecord,
  KIDocumentRecord,
  KIPresetRecord,
  KIRevisionRecord,
  PipelineConfig,
  StageAuditEntry,
} from '../types';
import { humanizeCodeComments, type CodeLanguage } from '../engine/codeCommentEngine';
import { PIPELINE_STAGES } from '../engine/deterministicPipeline';
import { formatAllCitations, paperToCitation, parseQuickReferenceText } from '../engine/citationEngine';
import { processBulkZipArchive, triggerBlobDownload, type BulkZipEntry } from '../engine/fileHandlers';
import {
  clearAllKIDocuments,
  createKIRevision,
  deleteKICitation,
  deleteKIDocument,
  deleteKIPreset,
  listKICitations,
  listKIDocuments,
  listKIPresets,
  listKIRevisions,
  patchKIDocument,
  saveKICitation,
  saveKIPreset,
  type StorageBackendLabel,
} from '../services/storageAdapter';
import type { PaperMetadata } from '../../types/research';

const boxStyle: React.CSSProperties = {
  borderRadius: '18px',
  padding: '18px',
  border: '1px solid var(--ki-glass-border)',
  background: 'var(--ki-card)',
  backdropFilter: 'blur(22px) saturate(150%)',
  WebkitBackdropFilter: 'blur(22px) saturate(150%)',
  boxShadow: 'inset 0 1px 0 0 var(--ki-glass-highlight), 0 14px 36px rgba(2, 6, 14, 0.18)',
};

const pillStyle = (active = false): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '7px 13px',
  borderRadius: '999px',
  border: active ? '1px solid var(--ki-warm)' : '1px solid var(--ki-glass-border)',
  background: active ? 'rgba(244, 206, 159, 0.22)' : 'rgba(142, 184, 216, 0.08)',
  color: 'var(--ki-text)',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'var(--ki-font-body)',
});

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '10px',
  border: '1px solid var(--ki-glass-border)',
  background: 'rgba(5, 11, 18, 0.34)',
  color: 'var(--ki-text)',
  fontSize: '12.5px',
  fontFamily: 'var(--ki-font-mono)',
};

// ---------------- Code Comment Humanizer Tab ----------------
export const CodeHumanizerTab: React.FC = () => {
  const [lang, setLang] = useState<CodeLanguage>('python');
  const [persona, setPersona] = useState<CodePersona>('architect');
  const [inputCode, setInputCode] = useState(
    `# Initialize the evaluation pipeline in order to validate model metrics.\ndef run_eval(records):\n    """\n    This function is responsible for computing baseline scores.\n    It is worth noting that we utilize deterministic hashing.\n    """\n    endpoint = "https://example.org/api#keep"\n    # Simply loop through records and ensure non-empty values.\n    return [r for r in records if r]\n`,
  );
  const [copied, setCopied] = useState(false);

  const result = humanizeCodeComments(inputCode, lang, persona);

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(result.outputCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ ...boxStyle, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <Code2 size={16} style={{ color: 'var(--ki-sky-soft)' }} />
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as CodeLanguage)}
            aria-label="Code language"
            style={{ ...inputStyle, width: 'auto', padding: '6px 10px' }}
          >
            {(['python', 'typescript', 'javascript', 'c', 'cpp', 'java', 'go', 'rust', 'sql', 'shell'] as CodeLanguage[]).map((l) => (
              <option key={l} value={l}>{l.toUpperCase()}</option>
            ))}
          </select>
          {(['beginner', 'intermediate', 'architect'] as CodePersona[]).map((p) => (
            <button key={p} type="button" style={pillStyle(persona === p)} onClick={() => setPersona(p)}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              ...pillStyle(false),
              borderColor: result.logicVerifiedIdentical ? 'rgba(52,211,153,0.5)' : 'rgba(248,113,113,0.6)',
              color: result.logicVerifiedIdentical ? 'var(--ki-ok)' : 'var(--ki-danger)',
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '11px',
            }}
          >
            <ShieldCheck size={13} />
            Logic Hash {result.logicHashAfter} · {result.logicVerifiedIdentical ? '100% IDENTICAL' : 'CHANGED'}
          </span>
          <button type="button" style={pillStyle(false)} onClick={handleCopy}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy Code'}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
        <div style={boxStyle}>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)', marginBottom: '8px' }}>
            SOURCE INPUT (EXECUTABLE CODE LOCKED)
          </div>
          <textarea
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            style={{ ...inputStyle, minHeight: '340px', resize: 'vertical', lineHeight: 1.55 }}
          />
        </div>
        <div style={boxStyle}>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)', marginBottom: '8px' }}>
            KI-STUDIO OUTPUT ({result.commentsUpdated} COMMENT EDITS)
          </div>
          <textarea
            readOnly
            value={result.outputCode}
            style={{ ...inputStyle, minHeight: '340px', resize: 'vertical', lineHeight: 1.55 }}
          />
        </div>
      </div>
    </div>
  );
};

// ---------------- Bulk ZIP Archive Tab ----------------
export const BulkZipTab: React.FC<{ config: PipelineConfig }> = ({ config }) => {
  const [entries, setEntries] = useState<BulkZipEntry[]>([]);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [zipName, setZipName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleZipUpload = async (file: File) => {
    setBusy(true);
    setErr('');
    setZipName(file.name);
    try {
      const res = await processBulkZipArchive(file, config);
      setEntries(res.entries);
      setOutBlob(res.outputBlob);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ZIP processing failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ ...boxStyle, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
            IN-MEMORY RECURSIVE ARCHIVE ENGINE
          </div>
          <h3 style={{ margin: '4px 0 0', fontFamily: 'var(--ki-font-display)' }}>Bulk `.zip` Folder Processor</h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <label style={pillStyle(true)}>
            <FolderArchive size={14} /> {busy ? 'Processing...' : 'Select .zip Archive'}
            <input
              type="file"
              accept=".zip"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleZipUpload(f);
                e.target.value = '';
              }}
            />
          </label>
          {outBlob && (
            <button
              type="button"
              style={pillStyle(false)}
              onClick={() => triggerBlobDownload(outBlob, `ki_studio_${zipName || 'bundle.zip'}`)}
            >
              <Download size={14} /> Download Clean .zip
            </button>
          )}
        </div>
      </div>

      {err && <div style={{ ...boxStyle, color: 'var(--ki-danger)' }}>{err}</div>}

      {entries.length > 0 && (
        <div style={{ ...boxStyle, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ textAlign: 'left', fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
                <th style={{ padding: '8px' }}>Path</th>
                <th style={{ padding: '8px' }}>Type</th>
                <th style={{ padding: '8px' }}>Status</th>
                <th style={{ padding: '8px' }}>Locked</th>
                <th style={{ padding: '8px' }}>Purged</th>
                <th style={{ padding: '8px' }}>Burstiness</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((en) => (
                <tr key={en.path} style={{ borderTop: '1px solid var(--ki-glass-border)' }}>
                  <td style={{ padding: '8px', fontFamily: 'var(--ki-font-mono)', fontSize: '11.5px' }}>{en.path}</td>
                  <td style={{ padding: '8px' }}>{en.fileType.toUpperCase()}</td>
                  <td style={{ padding: '8px', color: en.status === 'processed' ? 'var(--ki-ok)' : en.status === 'error' ? 'var(--ki-danger)' : 'var(--ki-muted)' }}>
                    {en.status}
                  </td>
                  <td style={{ padding: '8px' }}>{en.lockedTokens}</td>
                  <td style={{ padding: '8px' }}>{en.watermarksPurged}</td>
                  <td style={{ padding: '8px', fontFamily: 'var(--ki-font-mono)' }}>
                    {en.status === 'processed' ? `${en.burstinessBefore} → ${en.burstinessAfter}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ---------------- Auto-Citation & Reference Studio Tab (Full CRUD) ----------------
export const CitationStudioTab: React.FC<{
  activePapers: PaperMetadata[];
  activeRunId: string | null;
  isReadOnly?: boolean;
}> = ({ activePapers, activeRunId, isReadOnly = false }) => {
  const [items, setItems] = useState<KICitationRecord[]>([]);
  const [search, setSearch] = useState('');
  const [quickInput, setQuickInput] = useState('');
  const [styleFmt, setStyleFmt] = useState<'ieee' | 'apa' | 'mla' | 'chicago' | 'bibtex'>('ieee');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const load = async (q = search) => {
    const data = await listKICitations(q);
    setItems(data);
  };

  useEffect(() => {
    void load('');
  }, []);

  const handleAddQuick = async () => {
    if (isReadOnly) {
      setMsg('Guest mode is read-only. Sign in as Admin to add citations.');
      return;
    }
    if (!quickInput.trim()) return;
    const parsed = parseQuickReferenceText(quickInput);
    const formatted = formatAllCitations({ ...parsed, session_id: activeRunId });
    await saveKICitation(formatted);
    setQuickInput('');
    setMsg(`Saved citation "${formatted.cite_key}".`);
    await load();
    setTimeout(() => setMsg(''), 2500);
  };

  const handleImportKG = async () => {
    if (isReadOnly) {
      setMsg('Guest mode is read-only. Sign in as Admin to import citations.');
      return;
    }
    if (activePapers.length === 0) {
      setMsg('Run a KG Lab survey first to import paper citations.');
      return;
    }
    for (const p of activePapers.slice(0, 8)) {
      await saveKICitation(paperToCitation(p, activeRunId));
    }
    setMsg(`Imported ${Math.min(8, activePapers.length)} citation(s) from active Knowledge Graph.`);
    await load();
    setTimeout(() => setMsg(''), 3000);
  };

  const handleCopy = async (c: KICitationRecord) => {
    await navigator.clipboard?.writeText(c[styleFmt] || c.bibtex);
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ ...boxStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookMarked size={16} style={{ color: 'var(--ki-warm)' }} />
            <strong style={{ fontFamily: 'var(--ki-font-display)', fontSize: '16px' }}>
              Auto-Citation &amp; BibTeX Library ({items.length})
            </strong>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" style={pillStyle(true)} onClick={() => void handleImportKG()}>
              <Plus size={13} /> Pull from Active KG ({activePapers.length})
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder='Paste raw note, DOI (10.xxxx/...), arXiv ID, or "Title" (2025)...'
            style={{ ...inputStyle, flex: '1 1 320px' }}
          />
          <button type="button" style={pillStyle(false)} onClick={() => void handleAddQuick()}>
            <Save size={13} /> Format &amp; Save
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(['ieee', 'apa', 'mla', 'chicago', 'bibtex'] as const).map((fmt) => (
              <button key={fmt} type="button" style={pillStyle(styleFmt === fmt)} onClick={() => setStyleFmt(fmt)}>
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Search size={13} style={{ color: 'var(--ki-muted)' }} />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                void load(e.target.value);
              }}
              placeholder="Search citations..."
              style={{ ...inputStyle, width: '200px', padding: '6px 10px' }}
            />
          </div>
        </div>
        {msg && <span style={{ fontSize: '12px', color: 'var(--ki-ok)' }}>{msg}</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
        {items.map((c) => (
          <div key={c.id} style={{ ...boxStyle, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
              <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-warm)' }}>
                \cite&#123;{c.cite_key}&#125;
              </span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" style={{ ...pillStyle(false), padding: '4px 9px' }} onClick={() => void handleCopy(c)}>
                  {copiedId === c.id ? <Check size={12} /> : <Copy size={12} />}
                </button>
                {!isReadOnly && (
                  <button
                    type="button"
                    aria-label="Delete citation"
                    style={{ ...pillStyle(false), padding: '4px 9px' }}
                    onClick={async () => {
                      await deleteKICitation(c.id);
                      await load();
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
            <pre
              style={{
                margin: 0,
                whiteSpace: 'pre-wrap',
                fontFamily: styleFmt === 'bibtex' ? 'var(--ki-font-mono)' : 'var(--ki-font-body)',
                fontSize: '12px',
                lineHeight: 1.5,
                color: 'var(--ki-text)',
              }}
            >
              {c[styleFmt] || c.ieee}
            </pre>
          </div>
        ))}
        {items.length === 0 && (
          <div style={{ ...boxStyle, color: 'var(--ki-muted)', fontSize: '13px' }}>
            No saved citations yet. Pull papers directly from your active KG run or paste a DOI/reference above.
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------- Pipeline Inspector & Presets CRUD Tab ----------------
export const PipelineInspectorTab: React.FC<{
  config: PipelineConfig;
  onChangeConfig: (cfg: PipelineConfig) => void;
  auditLog: StageAuditEntry[];
  isReadOnly?: boolean;
}> = ({ config, onChangeConfig, auditLog, isReadOnly = false }) => {
  const [presets, setPresets] = useState<KIPresetRecord[]>([]);
  const [presetName, setPresetName] = useState('');
  const [lockedDraft, setLockedDraft] = useState(config.lockedTerms.join(', '));
  const [msg, setMsg] = useState('');

  const loadPresets = async () => setPresets(await listKIPresets());
  useEffect(() => {
    void loadPresets();
  }, []);

  const toggleStage = (num: number) => {
    const set = new Set(config.enabledStages);
    if (set.has(num)) set.delete(num);
    else set.add(num);
    onChangeConfig({ ...config, enabledStages: Array.from(set).sort((a, b) => a - b) });
  };

  const handleSavePreset = async () => {
    if (isReadOnly) {
      setMsg('Guest mode is read-only. Sign in as Admin to save presets.');
      return;
    }
    if (!presetName.trim()) return;
    await saveKIPreset({
      id: `preset_${Date.now().toString(36)}`,
      name: presetName.trim(),
      description: `${config.register} · ${config.enabledStages.length} stages active`,
      enabled_stages_json: config.enabledStages,
      voice_target: config.voiceTarget,
      intensity: config.intensity,
      register_name: config.register,
      locked_terms_json: config.lockedTerms,
      custom_synonyms_json: config.customSynonyms,
      is_default: false,
    });
    setPresetName('');
    setMsg('Preset saved to RedAnt93 / local store.');
    await loadPresets();
    setTimeout(() => setMsg(''), 2500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Locked Glossary & Presets CRUD */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
        <div style={{ ...boxStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
            LOCKED GLOSSARY (NEVER REWRITTEN)
          </div>
          <textarea
            value={lockedDraft}
            onChange={(e) => setLockedDraft(e.target.value)}
            placeholder="MedLMP, Astryx-KG, DeBERTa-v3-Large, IEEE..."
            style={{ ...inputStyle, minHeight: '72px' }}
          />
          <button
            type="button"
            style={pillStyle(true)}
            onClick={() => {
              const terms = lockedDraft.split(',').map((s) => s.trim()).filter(Boolean);
              onChangeConfig({ ...config, lockedTerms: terms });
              setMsg(`Locked ${terms.length} custom term(s).`);
              setTimeout(() => setMsg(''), 2000);
            }}
          >
            <ShieldCheck size={13} /> Apply Locked Terms
          </button>
        </div>

        <div style={{ ...boxStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
            PRESETS LIBRARY (CRUD)
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="New preset name..."
              style={{ ...inputStyle, flex: 1 }}
            />
            <button type="button" style={pillStyle(true)} onClick={() => void handleSavePreset()}>
              <Save size={13} /> Save
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
            {presets.map((pr) => (
              <div key={pr.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      enabledStages: pr.enabled_stages_json,
                      voiceTarget: Number(pr.voice_target),
                      intensity: Number(pr.intensity),
                      register: pr.register_name,
                      lockedTerms: pr.locked_terms_json || [],
                      customSynonyms: pr.custom_synonyms_json || {},
                    })
                  }
                  style={{ border: 'none', background: 'transparent', color: 'var(--ki-text)', cursor: 'pointer', textAlign: 'left', fontWeight: 600 }}
                >
                  {pr.name}
                </button>
                {!pr.is_default && !isReadOnly && (
                  <button
                    type="button"
                    aria-label="Delete preset"
                    style={{ border: 'none', background: 'transparent', color: 'var(--ki-muted)', cursor: 'pointer' }}
                    onClick={async () => {
                      await deleteKIPreset(pr.id);
                      await loadPresets();
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {msg && <span style={{ fontSize: '11.5px', color: 'var(--ki-ok)' }}>{msg}</span>}
        </div>
      </div>

      {/* 15-Stage Toggle & Audit Matrix */}
      <div style={boxStyle}>
        <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)', marginBottom: '10px' }}>
          15-STAGE DETERMINISTIC PIPELINE INSPECTOR
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '8px' }}>
          {PIPELINE_STAGES.map((st) => {
            const on = config.enabledStages.includes(st.stage);
            const log = auditLog.find((a) => a.stage === st.stage);
            return (
              <label
                key={st.stage}
                style={{
                  display: 'flex',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  border: '1px solid var(--ki-glass-border)',
                  background: on ? 'rgba(111, 162, 200, 0.12)' : 'transparent',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                <input type="checkbox" checked={on} onChange={() => toggleStage(st.stage)} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>
                    {String(st.stage).padStart(2, '0')} · {st.name}
                  </div>
                  <div style={{ color: 'var(--ki-muted)', fontSize: '11px', marginTop: '2px' }}>
                    {log ? `${log.detail} (${log.durationMs}ms)` : st.desc}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---------------- Saved Drafts & Revisions CRUD Tab ----------------
export const SavedDraftsTab: React.FC<{
  onLoadDraft: (doc: KIDocumentRecord) => void;
  isReadOnly?: boolean;
}> = ({ onLoadDraft, isReadOnly = false }) => {
  const [docs, setDocs] = useState<KIDocumentRecord[]>([]);
  const [backend, setBackend] = useState<StorageBackendLabel>('supabase_redant93');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [revs, setRevs] = useState<KIRevisionRecord[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const load = async (s = search, st = statusFilter) => {
    const res = await listKIDocuments(s, st);
    setDocs(res.items);
    setBackend(res.backend);
  };

  useEffect(() => {
    void load('', '');
  }, []);

  const openRevisions = async (docId: string) => {
    setSelectedDocId(docId);
    setRevs(await listKIRevisions(docId));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ ...boxStyle, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <div>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
            STORAGE: {backend.toUpperCase()}
          </div>
          <h3 style={{ margin: '4px 0 0', fontFamily: 'var(--ki-font-display)' }}>
            Saved KI-Studio Drafts ({docs.length})
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              void load(e.target.value, statusFilter);
            }}
            placeholder="Search drafts..."
            style={{ ...inputStyle, width: '190px', padding: '6px 10px' }}
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void load(search, e.target.value);
            }}
            style={{ ...inputStyle, width: 'auto', padding: '6px 10px' }}
          >
            <option value="">All Status</option>
            <option value="draft">Draft</option>
            <option value="reviewed">Reviewed</option>
            <option value="final">Final</option>
            <option value="archived">Archived</option>
          </select>
          {!isReadOnly && (
            <button
              type="button"
              style={pillStyle(false)}
              onClick={async () => {
                await clearAllKIDocuments();
                await load();
              }}
            >
              <RotateCcw size={13} /> Clear All
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {docs.map((d) => (
          <div key={d.id} style={{ ...boxStyle, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <div style={{ flex: '1 1 280px' }}>
              {editingId === d.id ? (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} style={{ ...inputStyle, maxWidth: '300px' }} />
                  <button
                    type="button"
                    style={pillStyle(true)}
                    onClick={async () => {
                      await patchKIDocument(d.id, { title: editTitle });
                      setEditingId(null);
                      await load();
                    }}
                  >
                    <Check size={12} /> Save
                  </button>
                </div>
              ) : (
                <div style={{ fontWeight: 700, fontSize: '14px' }}>{d.title}</div>
              )}
              <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)', marginTop: '3px' }}>
                {d.filename} · {d.file_type.toUpperCase()} · {d.mode} · {d.status.toUpperCase()} · Score {d.metrics_json?.after?.humanScore ?? '—'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button type="button" style={pillStyle(true)} onClick={() => onLoadDraft(d)}>Open</button>
              {!isReadOnly && (
                <>
                  <button
                    type="button"
                    style={pillStyle(false)}
                    onClick={() => {
                      setEditingId(d.id);
                      setEditTitle(d.title);
                    }}
                  >
                    Rename
                  </button>
                  <select
                    value={d.status}
                    onChange={async (e) => {
                      await patchKIDocument(d.id, { status: e.target.value as DocStatus });
                      await load();
                    }}
                    style={{ ...inputStyle, width: 'auto', padding: '5px 8px', fontSize: '11px' }}
                  >
                    <option value="draft">draft</option>
                    <option value="reviewed">reviewed</option>
                    <option value="final">final</option>
                    <option value="archived">archived</option>
                  </select>
                  <button
                    type="button"
                    style={pillStyle(false)}
                    onClick={async () => {
                      await createKIRevision(d.id, `Snap ${new Date().toLocaleTimeString()}`, d.output_text, d.metrics_json);
                      await openRevisions(d.id);
                    }}
                  >
                    <History size={12} /> Snapshot
                  </button>
                  <button
                    type="button"
                    aria-label="Delete draft"
                    style={pillStyle(false)}
                    onClick={async () => {
                      await deleteKIDocument(d.id);
                      await load();
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {docs.length === 0 && (
          <div style={{ ...boxStyle, color: 'var(--ki-muted)', fontSize: '13px' }}>
            Zero-retention mode is active by default. Process a document and click <strong>Save Draft</strong> to persist it in RedAnt93.
          </div>
        )}
      </div>

      {selectedDocId && revs.length > 0 && (
        <div style={boxStyle}>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)', marginBottom: '8px' }}>
            REVISION SNAPSHOTS ({revs.length})
          </div>
          {revs.map((r) => (
            <div key={r.id} style={{ padding: '6px 0', borderTop: '1px solid var(--ki-glass-border)', fontSize: '12px', display: 'flex', justifyContent: 'space-between' }}>
              <span>v{r.version_num} · {r.label}</span>
              <span style={{ fontFamily: 'var(--ki-font-mono)', color: 'var(--ki-muted)' }}>
                {new Date(r.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
