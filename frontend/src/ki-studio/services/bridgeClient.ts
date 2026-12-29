import type { BridgeHealth } from '../types';

const STORAGE_URL_KEY = 'ki_studio_bridge_url';
const STORAGE_TOKEN_KEY = 'ki_studio_bridge_token';

export function getBridgeUrl(): string {
  try {
    return localStorage.getItem(STORAGE_URL_KEY) || 'http://127.0.0.1:8787';
  } catch {
    return 'http://127.0.0.1:8787';
  }
}

export function setBridgeUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_URL_KEY, url.replace(/\/+$/, ''));
  } catch {
    // ignore storage limits
  }
}

export function getBridgeToken(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setBridgeToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(STORAGE_TOKEN_KEY, token);
    else sessionStorage.removeItem(STORAGE_TOKEN_KEY);
  } catch {
    // ignore
  }
}

/**
 * Checks URL query/hash parameters on mount for a completed `/connect` redirect handshake
 * from http://127.0.0.1:8787/connect?return=...
 */
export function consumeBridgeRedirectHandshake(): boolean {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParts = window.location.hash.split('?');
  const hashParams = new URLSearchParams(hashParts[1] || '');

  const token = searchParams.get('ki_bridge_token') || hashParams.get('ki_bridge_token');
  const url = searchParams.get('ki_bridge_url') || hashParams.get('ki_bridge_url');

  if (!token) return false;
  if (url) setBridgeUrl(url);
  setBridgeToken(token);

  // Clean token from URL bar immediately
  searchParams.delete('ki_bridge_token');
  searchParams.delete('ki_bridge_url');
  hashParams.delete('ki_bridge_token');
  hashParams.delete('ki_bridge_url');
  const cleanSearch = searchParams.toString();
  const cleanHash = hashParams.toString() ? `${hashParts[0]}?${hashParams.toString()}` : hashParts[0];
  window.history.replaceState({}, '', `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${cleanHash}`);
  return true;
}

export function startBridgeRedirectConnect(bridgeUrl?: string): void {
  const target = (bridgeUrl || getBridgeUrl()).replace(/\/+$/, '');
  const returnUrl = `${window.location.origin}${window.location.pathname}${window.location.hash || '#/ki-studio'}`;
  window.location.href = `${target}/connect?return=${encodeURIComponent(returnUrl)}`;
}

export async function pingBridgeHealth(bridgeUrl?: string): Promise<BridgeHealth> {
  const base = (bridgeUrl || getBridgeUrl()).replace(/\/+$/, '');
  const token = getBridgeToken();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1600);
  try {
    const res = await fetch(`${base}/health`, {
      signal: ctrl.signal,
      headers: token ? { 'X-KI-Bridge-Token': token } : {},
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return (await res.json()) as BridgeHealth;
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      error: err instanceof Error && err.name === 'AbortError' ? 'Timed out (bridge offline)' : 'Bridge offline',
    };
  }
}

export async function pairBridgeDirect(bridgeUrl?: string): Promise<string | null> {
  const base = (bridgeUrl || getBridgeUrl()).replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/pair`, { method: 'POST' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.token) {
      setBridgeToken(String(data.token));
      return String(data.token);
    }
    return null;
  } catch {
    return null;
  }
}
