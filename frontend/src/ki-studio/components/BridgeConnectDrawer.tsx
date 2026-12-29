import React, { useState } from 'react';
import { Check, Copy, ExternalLink, KeyRound, PlugZap, RefreshCw, Terminal, X } from 'lucide-react';
import type { BridgeHealth, EngineMode } from '../types';
import {
  getBridgeUrl,
  pingBridgeHealth,
  setBridgeUrl,
  startBridgeRedirectConnect,
} from '../services/bridgeClient';
import { getSavedDirectApiKey, saveDirectApiKey } from '../services/aiRouter';

interface BridgeConnectDrawerProps {
  open: boolean;
  onClose: () => void;
  health: BridgeHealth | null;
  onHealthUpdate: (h: BridgeHealth) => void;
  engineMode: EngineMode;
  onSelectEngineMode: (m: EngineMode) => void;
  oauthActive: boolean;
}

export const BridgeConnectDrawer: React.FC<BridgeConnectDrawerProps> = ({
  open,
  onClose,
  health,
  onHealthUpdate,
  engineMode,
  onSelectEngineMode,
  oauthActive,
}) => {
  const [portUrl, setPortUrl] = useState(getBridgeUrl());
  const [apiKeyDraft, setApiKeyDraft] = useState(getSavedDirectApiKey());
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedKeyMsg, setSavedKeyMsg] = useState('');

  if (!open) return null;

  const cmd = 'node local-bridge/server.mjs';

  const handleCheck = async () => {
    setChecking(true);
    setBridgeUrl(portUrl);
    const res = await pingBridgeHealth(portUrl);
    onHealthUpdate(res);
    setChecking(false);
  };

  const handleCopyCmd = async () => {
    await navigator.clipboard?.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveKey = () => {
    saveDirectApiKey(apiKeyDraft);
    setSavedKeyMsg(apiKeyDraft.trim() ? 'Saved to browser localStorage only (never synced to GitHub/DB).' : 'Cleared local API key.');
    setTimeout(() => setSavedKeyMsg(''), 3000);
  };

  const modes: Array<{ id: EngineMode; label: string; desc: string }> = [
    { id: 'deterministic', label: 'Pure Deterministic', desc: '100% browser RAM · Zero AI · Zero retention' },
    { id: 'gemini_bridge', label: 'Local Gemini Bridge', desc: 'Loopback 127.0.0.1:8787 → FastAPI ADC / CLI' },
    { id: 'agy', label: 'Antigravity (agy)', desc: 'Runs local `agy` terminal CLI via bridge' },
    { id: 'gemini_oauth', label: 'Google OAuth 2.0', desc: oauthActive ? 'Active browser OAuth token' : 'Configure in Settings → Tab 1' },
    { id: 'gemini_key', label: 'Direct API Key', desc: 'Browser-only localStorage Gemini key' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Local Gemini and agy Bridge Connection"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 130,
        background: 'rgba(3, 6, 12, 0.56)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        className="liquid-glass"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(440px, 95vw)',
          height: '100%',
          padding: '22px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)', letterSpacing: '0.08em' }}>
              HYBRID EXECUTION ROUTER
            </div>
            <h2 style={{ margin: '4px 0 0', fontFamily: 'var(--ki-font-display)', fontSize: '20px' }}>
              Connect Local Gemini / agy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            style={{ border: '1px solid var(--ki-glass-border)', background: 'transparent', color: 'var(--ki-text)', borderRadius: '10px', padding: '7px', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Live Status Box */}
        <div
          style={{
            padding: '14px',
            borderRadius: '16px',
            border: '1px solid var(--ki-glass-border)',
            background: health?.ok ? 'rgba(52, 211, 153, 0.12)' : 'rgba(244, 206, 159, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            fontSize: '12.5px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                className="status-dot-pulse"
                style={{ width: '8px', height: '8px', borderRadius: '999px', background: health?.ok ? '#34D399' : '#F4CE9F', display: 'inline-block' }}
              />
              {health?.ok ? 'Local Bridge Connected' : 'Bridge Offline (Deterministic Ready)'}
            </span>
            <button
              type="button"
              onClick={handleCheck}
              disabled={checking}
              style={{ border: '1px solid var(--ki-glass-border)', background: 'transparent', color: 'var(--ki-text)', borderRadius: '999px', padding: '4px 9px', fontSize: '11px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <RefreshCw size={11} /> {checking ? 'Pinging...' : 'Ping'}
            </button>
          </div>
          {health?.ok ? (
            <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
              FastAPI :8000: {health.fastApiReachable ? 'ON' : 'OFF'} · ADC: {health.geminiAdc ? 'YES' : 'NO'} · agy: {health.agyAvailable ? `YES (${health.agyPath})` : 'NO'} · Paired: {health.paired ? 'YES' : 'NO'}
            </div>
          ) : (
            <div style={{ fontSize: '11.5px', color: 'var(--ki-muted)' }}>
              Start the loopback bridge locally to link GitHub Pages with your local Gemini / Antigravity account.
            </div>
          )}
        </div>

        {/* One-Click Redirect Connect */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
            BRIDGE LOOPBACK URL
          </label>
          <input
            value={portUrl}
            onChange={(e) => setPortUrl(e.target.value)}
            style={{
              padding: '9px 12px',
              borderRadius: '10px',
              border: '1px solid var(--ki-glass-border)',
              background: 'rgba(6, 12, 20, 0.35)',
              color: 'var(--ki-text)',
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '12.5px',
            }}
          />
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => startBridgeRedirectConnect(portUrl)}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: '999px',
                border: 'none',
                background: 'var(--ki-sky-soft)',
                color: '#061019',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <ExternalLink size={14} /> Redirect &amp; Pair Local Bridge
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '9px 12px',
              borderRadius: '10px',
              border: '1px solid var(--ki-glass-border)',
              background: 'rgba(4, 8, 14, 0.45)',
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '11.5px',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Terminal size={13} /> {cmd}
            </span>
            <button
              type="button"
              onClick={handleCopyCmd}
              style={{ border: 'none', background: 'transparent', color: 'var(--ki-warm)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Engine Mode Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)' }}>
            ACTIVE KI-STUDIO ENGINE
          </div>
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectEngineMode(m.id)}
              style={{
                padding: '10px 12px',
                borderRadius: '12px',
                border: engineMode === m.id ? '1.5px solid var(--ki-warm)' : '1px solid var(--ki-glass-border)',
                background: engineMode === m.id ? 'rgba(244, 206, 159, 0.14)' : 'rgba(142, 184, 216, 0.06)',
                color: 'var(--ki-text)',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <PlugZap size={13} /> {m.label}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--ki-muted)', marginTop: '2px' }}>{m.desc}</div>
            </button>
          ))}
        </div>

        {/* Optional Browser-Only Gemini API Key */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '10.5px', color: 'var(--ki-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <KeyRound size={11} /> OPTIONAL DIRECT GEMINI API KEY (LOCALSTORAGE ONLY)
          </label>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIza... (never uploaded to GitHub or DB)"
              style={{
                flex: 1,
                padding: '8px 10px',
                borderRadius: '10px',
                border: '1px solid var(--ki-glass-border)',
                background: 'rgba(6, 12, 20, 0.35)',
                color: 'var(--ki-text)',
                fontSize: '12px',
              }}
            />
            <button
              type="button"
              onClick={handleSaveKey}
              style={{
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--ki-glass-border)',
                background: 'rgba(142,184,216,0.16)',
                color: 'var(--ki-text)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Save
            </button>
          </div>
          {savedKeyMsg && <span style={{ fontSize: '11px', color: 'var(--ki-ok)' }}>{savedKeyMsg}</span>}
        </div>
      </div>
    </div>
  );
};
