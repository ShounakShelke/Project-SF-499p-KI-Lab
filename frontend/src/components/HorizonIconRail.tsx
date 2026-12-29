import React from 'react';
import {
  BookMarked,
  Code2,
  History,
  Home,
  Network,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { RoutePage } from '../ki-studio/types';

interface HorizonIconRailProps {
  page: RoutePage;
  onNavigate: (page: RoutePage) => void;
  isDark: boolean;
}

const PRIMARY_ITEMS: Array<{ id: RoutePage; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'kg-lab', label: 'KG Lab', icon: Network },
  { id: 'ki-studio', label: 'Studio', icon: Sparkles },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'citations', label: 'Citations', icon: BookMarked },
];

const UTILITY_ITEMS: Array<{ id: RoutePage; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const HorizonIconRail: React.FC<HorizonIconRailProps> = ({ page, onNavigate, isDark }) => {
  const renderDesktopItem = (item: { id: RoutePage; label: string; icon: React.ComponentType<{ size?: number }> }) => {
    const Icon = item.icon;
    const active = page === item.id;
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => onNavigate(item.id)}
        title={item.label}
        className="toggle-squash"
        style={{
          position: 'relative',
          width: '54px',
          padding: '9px 4px',
          borderRadius: '16px',
          border: active
            ? isDark
              ? '1px solid rgba(210, 228, 244, 0.38)'
              : '1px solid rgba(29, 76, 114, 0.28)'
            : '1px solid transparent',
          background: active
            ? isDark
              ? 'linear-gradient(180deg, rgba(111, 162, 200, 0.34), rgba(24, 56, 84, 0.48))'
              : 'linear-gradient(180deg, rgba(255, 255, 255, 0.88), rgba(220, 234, 245, 0.65))'
            : 'transparent',
          color: active ? (isDark ? '#F6F1EA' : '#0E1A26') : 'var(--ki-muted)',
          boxShadow: active
            ? isDark
              ? '0 8px 20px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.22)'
              : '0 4px 14px rgba(14, 26, 38, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)'
            : 'none',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          fontFamily: 'var(--ki-font-body)',
          fontSize: '10px',
          fontWeight: active ? 700 : 500,
          letterSpacing: '0.01em',
          transition: 'all 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {active && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '-7px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '3px',
              height: '20px',
              borderRadius: '999px',
              background: isDark ? 'var(--ki-warm)' : 'var(--ki-sky)',
              boxShadow: isDark ? '0 0 10px rgba(244, 206, 159, 0.65)' : 'none',
            }}
          />
        )}
        <Icon size={17} />
        <span>{item.label}</span>
      </button>
    );
  };

  return (
    <>
      {/* Desktop Floating Liquid-Glass Dock / Taskbar */}
      <nav
        className="ki-rail-desktop liquid-glass"
        aria-label="Primary navigation"
        style={{
          position: 'fixed',
          top: '14px',
          left: '14px',
          bottom: '14px',
          width: '72px',
          zIndex: 60,
          borderRadius: '24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 6px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          {/* Brand Monogram */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            title="Project SF-499p · KI-Lab & Studio"
            className="toggle-squash"
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              border: isDark ? '1px solid rgba(244, 206, 159, 0.4)' : '1px solid rgba(29, 76, 114, 0.24)',
              background: isDark
                ? 'linear-gradient(145deg, rgba(111,162,200,0.28), rgba(244,206,159,0.24))'
                : 'linear-gradient(145deg, rgba(46,110,158,0.16), rgba(244,206,159,0.38))',
              color: 'var(--ki-text)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--ki-font-display)',
              fontWeight: 800,
              fontSize: '14px',
              letterSpacing: '-0.03em',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
            }}
          >
            KI
          </button>

          <div
            style={{
              width: '28px',
              height: '1px',
              background: 'var(--ki-glass-border)',
            }}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {PRIMARY_ITEMS.map(renderDesktopItem)}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
          <div
            style={{
              width: '28px',
              height: '1px',
              background: 'var(--ki-glass-border)',
              marginBottom: '4px',
            }}
          />
          {UTILITY_ITEMS.map(renderDesktopItem)}
        </div>
      </nav>

      {/* Mobile Floating Liquid-Glass Bottom Dock */}
      <nav
        className="ki-dock-mobile liquid-glass"
        aria-label="Mobile navigation"
        style={{
          display: 'none',
          position: 'fixed',
          left: '10px',
          right: '10px',
          bottom: 'calc(10px + env(safe-area-inset-bottom))',
          zIndex: 65,
          borderRadius: '22px',
          padding: '6px 8px',
          justifyContent: 'space-around',
          alignItems: 'center',
        }}
      >
        {[...PRIMARY_ITEMS, UTILITY_ITEMS[0]].map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              style={{
                border: active ? '1px solid var(--ki-glass-border)' : '1px solid transparent',
                borderRadius: '14px',
                padding: '7px 9px',
                background: active
                  ? isDark
                    ? 'rgba(111,162,200,0.28)'
                    : 'rgba(29,76,114,0.12)'
                  : 'transparent',
                color: active ? 'var(--ki-text)' : 'var(--ki-muted)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                fontSize: '9.5px',
                fontWeight: active ? 700 : 500,
                fontFamily: 'var(--ki-font-body)',
              }}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
