import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Code2,
  History,
  Home,
  Maximize2,
  Moon,
  Network,
  PlugZap,
  Search,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { RoutePage } from '../ki-studio/types';

interface CommandPaletteProps {
  open: boolean;
  isDark: boolean;
  onClose: () => void;
  onNavigate: (page: RoutePage) => void;
  onToggleTheme: () => void;
  onOpenBridge: () => void;
  onToggleZen?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  isDark,
  onClose,
  onNavigate,
  onToggleTheme,
  onOpenBridge,
  onToggleZen,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const commands = useMemo(
    () => [
      { id: 'home', label: 'Go to Horizon Command Home', kbd: 'H', icon: Home, run: () => onNavigate('home') },
      { id: 'ki', label: 'Open KI-Studio (15-Stage Processor)', kbd: 'K', icon: Sparkles, run: () => onNavigate('ki-studio') },
      { id: 'kg', label: 'Open KI-Lab KG Research Workspace', kbd: 'G', icon: Network, run: () => onNavigate('kg-lab') },
      { id: 'code', label: 'Open Source Code Comment Humanizer', kbd: 'C', icon: Code2, run: () => onNavigate('code') },
      { id: 'cites', label: 'Open Auto-Citation & BibTeX Studio', kbd: 'B', icon: BookMarked, run: () => onNavigate('citations') },
      { id: 'hist', label: 'Open Research Session History', kbd: 'R', icon: History, run: () => onNavigate('history') },
      { id: 'set', label: 'Open Settings & Google OAuth', kbd: 'S', icon: Settings, run: () => onNavigate('settings') },
      { id: 'bridge', label: 'Connect Local Gemini / agy Bridge', kbd: 'L', icon: PlugZap, run: onOpenBridge },
      { id: 'theme', label: isDark ? 'Switch to Horizon Daylight Light' : 'Switch to Horizon Dark Mode', kbd: 'T', icon: isDark ? Sun : Moon, run: onToggleTheme },
      ...(onToggleZen
        ? [{ id: 'zen', label: 'Toggle KI-Studio Zen / Maximize Mode', kbd: 'Z', icon: Maximize2, run: onToggleZen }]
        : []),
    ],
    [isDark, onNavigate, onOpenBridge, onToggleTheme, onToggleZen],
  );

  const filtered = commands.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 140,
        background: 'rgba(3, 6, 12, 0.58)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '14vh',
        paddingInline: '16px',
      }}
    >
      <div
        className="liquid-glass"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(540px, 100%)',
          borderRadius: '20px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '14px 16px',
            borderBottom: '1px solid var(--ki-glass-border)',
          }}
        >
          <Search size={16} style={{ color: 'var(--ki-muted)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, tool, or action..."
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'var(--ki-text)',
              fontSize: '14px',
              outline: 'none',
              fontFamily: 'var(--ki-font-body)',
            }}
          />
          <kbd
            style={{
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '10.5px',
              padding: '3px 7px',
              borderRadius: '6px',
              border: '1px solid var(--ki-glass-border)',
              color: 'var(--ki-muted)',
            }}
          >
            ESC
          </kbd>
        </div>

        <div style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}>
          {filtered.map((cmd) => {
            const Icon = cmd.icon;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ki-text)',
                  fontSize: '13px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'var(--ki-font-body)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(142,184,216,0.14)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                  <Icon size={15} style={{ color: 'var(--ki-sky-soft)' }} />
                  {cmd.label}
                </span>
                <kbd
                  style={{
                    fontFamily: 'var(--ki-font-mono)',
                    fontSize: '10px',
                    padding: '2px 6px',
                    borderRadius: '5px',
                    border: '1px solid var(--ki-glass-border)',
                    color: 'var(--ki-muted)',
                  }}
                >
                  {cmd.kbd}
                </kbd>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ padding: '18px', textAlign: 'center', color: 'var(--ki-muted)', fontSize: '13px' }}>
              No matching commands.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
