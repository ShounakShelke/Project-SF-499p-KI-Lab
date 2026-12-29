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

const ITEMS: Array<{ id: RoutePage; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'kg-lab', label: 'KG Lab', icon: Network },
  { id: 'ki-studio', label: 'KI-Studio', icon: Sparkles },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'citations', label: 'Citations', icon: BookMarked },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const HorizonIconRail: React.FC<HorizonIconRailProps> = ({ page, onNavigate, isDark }) => {
  return (
    <>
      {/* Desktop Slim Frosted Left Icon Rail */}
      <nav
        className="ki-rail-desktop"
        aria-label="Primary navigation"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: '74px',
          zIndex: 55,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: '18px',
          paddingBottom: '18px',
          gap: '8px',
          background: isDark ? 'rgba(5, 10, 16, 0.56)' : 'rgba(246, 245, 241, 0.68)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderRight: isDark
            ? '1px solid rgba(160, 200, 232, 0.14)'
            : '1px solid rgba(20, 37, 54, 0.12)',
        }}
      >
        {/* Brand Monogram */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          title="Project SF-499p · Astryx-KG & KI-Studio"
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '14px',
            border: isDark ? '1px solid rgba(244, 206, 159, 0.35)' : '1px solid rgba(29, 76, 114, 0.25)',
            background: isDark
              ? 'linear-gradient(145deg, rgba(95,143,180,0.28), rgba(244,206,159,0.2))'
              : 'linear-gradient(145deg, rgba(46,110,158,0.18), rgba(244,206,159,0.34))',
            color: 'var(--ki-text)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--ki-font-display)',
            fontWeight: 700,
            fontSize: '14px',
            letterSpacing: '-0.03em',
            marginBottom: '10px',
          }}
        >
          KI
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className="toggle-squash"
                style={{
                  width: '56px',
                  padding: '8px 2px',
                  borderRadius: '16px',
                  border: active
                    ? isDark
                      ? '1px solid rgba(182, 206, 224, 0.5)'
                      : '1px solid rgba(29, 76, 114, 0.38)'
                    : '1px solid transparent',
                  background: active
                    ? isDark
                      ? 'linear-gradient(180deg, rgba(95, 143, 180, 0.42), rgba(20, 50, 74, 0.58))'
                      : 'rgba(29, 76, 114, 0.14)'
                    : 'transparent',
                  color: active ? (isDark ? '#F6F2EB' : '#0E1A26') : 'var(--ki-muted)',
                  boxShadow: active && isDark ? '0 0 24px rgba(111, 162, 200, 0.36)' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  fontFamily: 'var(--ki-font-body)',
                  fontSize: '10px',
                  fontWeight: active ? 700 : 500,
                  transition: 'all 0.2s ease',
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Bottom Dock */}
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
          borderRadius: '20px',
          padding: '6px 8px',
          justifyContent: 'space-around',
          alignItems: 'center',
        }}
      >
        {ITEMS.slice(0, 6).map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              style={{
                border: 'none',
                borderRadius: '12px',
                padding: '7px 8px',
                background: active ? 'rgba(95,143,180,0.32)' : 'transparent',
                color: active ? 'var(--ki-text)' : 'var(--ki-muted)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                fontSize: '9.5px',
                fontWeight: active ? 700 : 500,
              }}
            >
              <Icon size={16} />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
