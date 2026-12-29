import React, { useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Database,
  Eye,
  EyeOff,
  Lock,
  Network,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';

export type UserRole = 'admin' | 'guest';

export const ADMIN_EMAIL = 'shelkeshounak1@gmail.com';
const ADMIN_PASS = 'bankai';

interface ProfileGateProps {
  isDark: boolean;
  onAuthenticated: (role: UserRole) => void;
}

export const ProfileGate: React.FC<ProfileGateProps> = ({ isDark, onAuthenticated }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [email, setEmail] = useState(ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedRole === 'guest') {
      onAuthenticated('guest');
      return;
    }
    if (email.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      setError('Invalid admin email.');
      return;
    }
    if (password !== ADMIN_PASS) {
      setError('Incorrect password. Please try again.');
      return;
    }
    onAuthenticated('admin');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 18px',
        position: 'relative',
        zIndex: 10,
        backgroundImage: isDark
          ? 'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)'
          : 'linear-gradient(rgba(14,26,38,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(14,26,38,0.045) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
    >
      {/* Hero Heading */}
      <div style={{ textAlign: 'center', maxWidth: '640px', marginBottom: '26px' }}>
        <h1
          style={{
            margin: 0,
            fontFamily: 'var(--ki-font-display)',
            fontSize: 'clamp(34px, 5vw, 52px)',
            fontWeight: 800,
            letterSpacing: '-0.035em',
            lineHeight: 1.08,
            color: isDark ? '#F5F0E8' : '#0E1A26',
          }}
        >
          Project SF 499p
        </h1>
        <p
          style={{
            margin: '12px auto 0',
            fontSize: '14px',
            lineHeight: 1.55,
            color: 'var(--ki-muted)',
            maxWidth: '520px',
            fontFamily: 'var(--ki-font-body)',
          }}
        >
          Unified research workspace, Knowledge-Graph synthesis, and 15-stage KI-Studio.
          Guest access is strictly read-only; admin holds full CRUD rights over the shared database.
        </p>
      </div>

      {/* macOS-Style Profile Gate Window */}
      <div
        className="liquid-glass"
        style={{
          width: 'min(760px, 100%)',
          borderRadius: '20px',
          overflow: 'hidden',
        }}
      >
        {/* Window Titlebar */}
        <div
          style={{
            height: '44px',
            paddingInline: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--ki-glass-border)',
            background: isDark ? 'rgba(6, 10, 16, 0.42)' : 'rgba(255, 255, 255, 0.46)',
          }}
        >
          <div style={{ display: 'flex', gap: '7px', alignItems: 'center' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '999px', background: '#FF5F56' }} />
            <span style={{ width: '10px', height: '10px', borderRadius: '999px', background: '#FFBD2E' }} />
            <span style={{ width: '10px', height: '10px', borderRadius: '999px', background: '#27C93F' }} />
          </div>
          <span
            style={{
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '11px',
              color: 'var(--ki-muted)',
              letterSpacing: '0.03em',
            }}
          >
            Project SF 499p · Profile Gate
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'var(--ki-font-mono)',
              fontSize: '10px',
              fontWeight: 600,
              padding: '3px 9px',
              borderRadius: '999px',
              border: '1px solid var(--ki-glass-border)',
              color: 'var(--ki-text)',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '999px',
                background: '#34D399',
              }}
            />
            Live
          </span>
        </div>

        {/* Gate Body */}
        <form onSubmit={handleSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Role Picker Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            {/* Admin Card */}
            <button
              type="button"
              onClick={() => {
                setSelectedRole('admin');
                setError('');
              }}
              style={{
                textAlign: 'left',
                padding: '16px',
                borderRadius: '14px',
                border: selectedRole === 'admin'
                  ? '1.5px solid var(--ki-sky-soft)'
                  : '1px solid var(--ki-glass-border)',
                background: selectedRole === 'admin'
                  ? isDark
                    ? 'rgba(111, 162, 200, 0.14)'
                    : 'rgba(29, 76, 114, 0.08)'
                  : isDark
                    ? 'rgba(14, 22, 34, 0.36)'
                    : 'rgba(255, 255, 255, 0.45)',
                color: 'var(--ki-text)',
                cursor: 'pointer',
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '11px',
                  background: isDark ? '#F0EAE0' : '#0E1A26',
                  color: isDark ? '#0B0E14' : '#F6F5F1',
                  fontFamily: 'var(--ki-font-display)',
                  fontWeight: 800,
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                SS
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', fontFamily: 'var(--ki-font-display)' }}>
                    Shounak Shelke
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '10px',
                      fontFamily: 'var(--ki-font-mono)',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      border: '1px solid var(--ki-glass-border)',
                      color: 'var(--ki-warm)',
                    }}
                  >
                    <Shield size={10} /> Admin
                  </span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '12px', lineHeight: 1.45, color: 'var(--ki-muted)' }}>
                  Full read &amp; write CRUD access to KG Lab, KI-Studio, Citations, Drafts, History &amp; Settings.
                </p>
              </div>
            </button>

            {/* Guest Card */}
            <button
              type="button"
              onClick={() => {
                setSelectedRole('guest');
                setError('');
              }}
              style={{
                textAlign: 'left',
                padding: '16px',
                borderRadius: '14px',
                border: selectedRole === 'guest'
                  ? '1.5px solid var(--ki-sky-soft)'
                  : '1px solid var(--ki-glass-border)',
                background: selectedRole === 'guest'
                  ? isDark
                    ? 'rgba(111, 162, 200, 0.14)'
                    : 'rgba(29, 76, 114, 0.08)'
                  : isDark
                    ? 'rgba(14, 22, 34, 0.36)'
                    : 'rgba(255, 255, 255, 0.45)',
                color: 'var(--ki-text)',
                cursor: 'pointer',
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '11px',
                  border: '1px solid var(--ki-glass-border)',
                  background: 'rgba(142, 184, 216, 0.1)',
                  color: 'var(--ki-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <User size={18} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', fontFamily: 'var(--ki-font-display)' }}>
                    Guest
                  </span>
                  <span
                    style={{
                      fontSize: '10px',
                      fontFamily: 'var(--ki-font-mono)',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      border: '1px solid var(--ki-glass-border)',
                      color: 'var(--ki-muted)',
                    }}
                  >
                    Read-Only
                  </span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '12px', lineHeight: 1.45, color: 'var(--ki-muted)' }}>
                  Browse live synced knowledge graphs, citations, KI-Studio telemetry &amp; drafts in view-only mode.
                </p>
              </div>
            </button>
          </div>

          {/* Auth Panel */}
          <div
            className="liquid-glass-subtle"
            style={{
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {selectedRole === 'admin' ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontFamily: 'var(--ki-font-mono)',
                    fontSize: '10.5px',
                    letterSpacing: '0.06em',
                    color: 'var(--ki-muted)',
                  }}
                >
                  <Lock size={12} />
                  ADMIN SIGN-IN — SHOUNAK SHELKE
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--ki-muted)' }}>Admin Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="ki-glass-input"
                      autoComplete="username"
                      style={{
                        height: '40px',
                        paddingInline: '12px',
                        borderRadius: '10px',
                        fontFamily: 'var(--ki-font-mono)',
                        fontSize: '12.5px',
                        outline: 'none',
                      }}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--ki-muted)' }}>Password</span>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Enter password"
                        className="ki-glass-input"
                        autoFocus
                        autoComplete="current-password"
                        style={{
                          width: '100%',
                          height: '40px',
                          paddingLeft: '12px',
                          paddingRight: '38px',
                          borderRadius: '10px',
                          fontFamily: 'var(--ki-font-mono)',
                          fontSize: '12.5px',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        style={{
                          position: 'absolute',
                          right: '8px',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--ki-muted)',
                          cursor: 'pointer',
                          padding: '4px',
                          display: 'flex',
                        }}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </label>
                </div>

                {error && (
                  <div style={{ fontSize: '12px', color: 'var(--ki-danger)', fontWeight: 600 }}>
                    {error}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '11px', color: 'var(--ki-muted)' }}>
                    Press Enter ↵ to authenticate
                  </span>
                  <button
                    type="submit"
                    className="toggle-squash"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      height: '40px',
                      paddingInline: '20px',
                      borderRadius: '999px',
                      border: 'none',
                      background: isDark ? '#F5F0E8' : '#0E1A26',
                      color: isDark ? '#070A0F' : '#F6F5F1',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      fontFamily: 'var(--ki-font-body)',
                    }}
                  >
                    Sign In as Shounak Shelke <ArrowRight size={14} />
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ fontSize: '12.5px', color: 'var(--ki-muted)' }}>
                  Guest mode provides strictly <strong>view-only</strong> access. Create, edit, and delete operations are locked.
                </div>
                <button
                  type="submit"
                  className="toggle-squash"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    height: '40px',
                    paddingInline: '20px',
                    borderRadius: '999px',
                    border: 'none',
                    background: isDark ? '#F5F0E8' : '#0E1A26',
                    color: isDark ? '#070A0F' : '#F6F5F1',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    fontFamily: 'var(--ki-font-body)',
                  }}
                >
                  Continue as Guest <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </form>
      </div>

      {/* 4 Preview Module Cards matching screenshot */}
      <div
        style={{
          width: 'min(760px, 100%)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(168px, 1fr))',
          gap: '12px',
          marginTop: '18px',
        }}
      >
        {[
          { eyebrow: 'RESEARCH', title: 'KG Lab', sub: 'Papers, graph synthesis & traces', icon: Network },
          { eyebrow: 'STUDIO', title: 'KI-Studio', sub: '15-stage editor & AI risk gate', icon: Sparkles },
          { eyebrow: 'ARCHIVE', title: 'Citations', sub: 'IEEE, APA, MLA & BibTeX', icon: BookMarked },
          { eyebrow: 'STORAGE', title: 'Unified DB', sub: 'Synced across web & mobile', icon: Database },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="liquid-glass"
              style={{
                borderRadius: '14px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--ki-font-mono)', fontSize: '9.5px', letterSpacing: '0.08em', color: 'var(--ki-muted)' }}>
                  {card.eyebrow}
                </span>
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '999px',
                    border: '1px solid var(--ki-glass-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--ki-muted)',
                  }}
                >
                  <Icon size={13} />
                </span>
              </div>
              <div style={{ fontFamily: 'var(--ki-font-display)', fontWeight: 700, fontSize: '15px' }}>
                {card.title}
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--ki-muted)', lineHeight: 1.35 }}>
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Attribution */}
      <footer
        style={{
          marginTop: '24px',
          fontFamily: 'var(--ki-font-mono)',
          fontSize: '11.5px',
          color: 'var(--ki-muted)',
          textAlign: 'center',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <span>Project SF 499p</span>
        <span>·</span>
        <span>
          Made with <span style={{ color: '#EF1A2D' }} aria-label="love">♥</span> by Shounak Shelke
        </span>
      </footer>
    </div>
  );
};
