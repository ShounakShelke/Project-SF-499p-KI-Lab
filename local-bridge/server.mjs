import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { URL } from 'node:url';

/**
 * KI-Studio Local Loopback Bridge (127.0.0.1:8787)
 * Connects the static GitHub Pages frontend safely to your local:
 *   1. SF-499p FastAPI backend (http://127.0.0.1:8000) — OAuth / ADC / Apple FM cascade
 *   2. Antigravity (`agy`) CLI terminal session (optional, explicit opt-in)
 * Zero credentials are ever sent to GitHub or persisted remotely.
 */

const PORT = Number(process.env.KI_BRIDGE_PORT || 8787);
const HOST = '127.0.0.1';
const FASTAPI_BASE = process.env.KI_FASTAPI_BASE || 'http://127.0.0.1:8000';

const ALLOWED_ORIGINS = new Set([
  'https://shounakshelke.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

// Ephemeral in-memory pairing tokens (valid for current bridge process lifetime)
const ACTIVE_TOKENS = new Set();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

function mintToken() {
  const token = crypto.randomBytes(24).toString('base64url');
  ACTIVE_TOKENS.add(token);
  setTimeout(() => ACTIVE_TOKENS.delete(token), TOKEN_TTL_MS).unref();
  return token;
}

function resolveBinary(name, fallbackPaths = []) {
  for (const p of fallbackPaths) {
    if (fs.existsSync(p)) return p;
  }
  try {
    const out = execFileSync('which', [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (out) return out.split('\n')[0];
  } catch {
    // not found on PATH
  }
  return null;
}

const AGY_PATH = resolveBinary('agy', [
  path.join(process.env.HOME || '', '.local', 'bin', 'agy'),
  '/usr/local/bin/agy',
  '/opt/homebrew/bin/agy',
]);

const GEMINI_CLI_PATH = resolveBinary('gemini', [
  path.join(process.env.HOME || '', '.local', 'bin', 'gemini'),
  '/usr/local/bin/gemini',
  '/opt/homebrew/bin/gemini',
]);

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin);
}

function isAllowedReturnUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.origin === 'https://shounakshelke.github.io') return true;
    if (/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(u.origin)) return true;
  } catch {
    return false;
  }
  return false;
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '';
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-KI-Bridge-Token');
  if (req.headers['access-control-request-private-network'] === 'true') {
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function checkFastApi() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1200);
    const resp = await fetch(`${FASTAPI_BASE}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!resp.ok) return { reachable: false };
    const data = await resp.json();
    return { reachable: true, ...data };
  } catch {
    return { reachable: false };
  }
}

function checkToken(req) {
  const tok = req.headers['x-ki-bridge-token'];
  return typeof tok === 'string' && ACTIVE_TOKENS.has(tok);
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && reqUrl.pathname === '/health') {
    const fastApi = await checkFastApi();
    const hasAdc = Boolean(
      (process.env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) ||
        fs.existsSync(path.join(process.env.HOME || '', '.config', 'gcloud', 'application_default_credentials.json')),
    );
    sendJson(res, 200, {
      ok: true,
      port: PORT,
      fastApiReachable: fastApi.reachable,
      geminiAdc: Boolean(fastApi.adc_available || hasAdc),
      appleFm: Boolean(fastApi.apple_fm_available),
      geminiCliAvailable: Boolean(GEMINI_CLI_PATH),
      agyAvailable: Boolean(AGY_PATH),
      agyPath: AGY_PATH ? path.basename(AGY_PATH) : null,
      paired: checkToken(req),
      pairingRequired: true,
    });
    return;
  }

  // Redirect handshake endpoint: GitHub Pages opens this URL, gets a short-lived local token, and redirects back
  if (req.method === 'GET' && reqUrl.pathname === '/connect') {
    const returnUrl = reqUrl.searchParams.get('return') || '';
    if (!isAllowedReturnUrl(returnUrl)) {
      sendJson(res, 400, { error: 'Return URL origin is not allowlisted.' });
      return;
    }
    const token = mintToken();
    const sep = returnUrl.includes('?') ? '&' : '?';
    const destination = `${returnUrl}${sep}ki_bridge_url=${encodeURIComponent(`http://${HOST}:${PORT}`)}&ki_bridge_token=${encodeURIComponent(token)}`;
    res.writeHead(302, { Location: destination });
    res.end();
    return;
  }

  // Direct local pairing token for dev scripts
  if (req.method === 'POST' && reqUrl.pathname === '/pair') {
    const origin = req.headers.origin || '';
    if (!isAllowedOrigin(origin)) {
      sendJson(res, 403, { error: 'Origin not allowlisted.' });
      return;
    }
    sendJson(res, 200, { token: mintToken(), bridgeUrl: `http://${HOST}:${PORT}` });
    return;
  }

  if (req.method === 'POST' && reqUrl.pathname === '/api/gemini') {
    if (!checkToken(req)) {
      sendJson(res, 401, { error: 'Missing or expired KI-Studio pairing token. Click Connect Local Bridge.' });
      return;
    }
    try {
      const body = await readJson(req);
      const text = String(body.text || '').trim();
      if (!text) {
        sendJson(res, 400, { error: 'text is required' });
        return;
      }

      // Route 1: existing SF-499p FastAPI cascade (:8000)
      const fastApi = await checkFastApi();
      if (fastApi.reachable) {
        const headers = { 'Content-Type': 'application/json' };
        if (req.headers.authorization) headers.Authorization = req.headers.authorization;
        const upstream = await fetch(`${FASTAPI_BASE}/api/ki/refine`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
        });
        const data = await upstream.json();
        sendJson(res, upstream.status, data);
        return;
      }

      // Route 2: Direct Gemini CLI fallback if installed
      if (GEMINI_CLI_PATH) {
        const prompt =
          `Refine the following text in ${body.register || 'academic'} register. ` +
          `Keep EVERY ⟦KI_LOCK_...⟧ placeholder, number, date, and citation verbatim. Return ONLY refined text.\n\n${text}`;
        const child = spawn(GEMINI_CLI_PATH, ['-p', prompt], { stdio: ['ignore', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        const killer = setTimeout(() => child.kill('SIGTERM'), 45_000);
        child.stdout.on('data', (d) => (stdout += d.toString()));
        child.stderr.on('data', (d) => (stderr += d.toString()));
        child.on('close', (code) => {
          clearTimeout(killer);
          if (code === 0 && stdout.trim()) {
            sendJson(res, 200, {
              refined_text: stdout.trim(),
              llm_status: { provider: 'local_gemini_cli', model: 'gemini-cli', fallback_triggered: false },
            });
          } else {
            sendJson(res, 502, { error: stderr.trim() || `gemini exited with code ${code}` });
          }
        });
        return;
      }

      sendJson(res, 503, {
        error: 'Start the SF-499p FastAPI backend (python3 run.py) or install Gemini CLI to use /api/gemini.',
      });
    } catch (err) {
      sendJson(res, 500, { error: String(err?.message || err) });
    }
    return;
  }

  if (req.method === 'POST' && reqUrl.pathname === '/api/agy') {
    if (!checkToken(req)) {
      sendJson(res, 401, { error: 'Missing or expired KI-Studio pairing token.' });
      return;
    }
    if (!AGY_PATH) {
      sendJson(res, 503, { error: 'Antigravity (`agy`) CLI was not found on this machine.' });
      return;
    }
    try {
      const body = await readJson(req);
      const text = String(body.text || '').trim();
      if (!text) {
        sendJson(res, 400, { error: 'text is required' });
        return;
      }
      const prompt =
        `You are KI-Studio running via local Antigravity (agy). ` +
        `Refine prose flow and burstiness in ${body.register || 'academic'} register` +
        `${body.persona ? ` (${body.persona} code-comment persona)` : ''}. ` +
        `CRITICAL: preserve EVERY ⟦KI_LOCK_...⟧ placeholder, number, formula, and citation EXACTLY verbatim. ` +
        `Output ONLY the refined text with no explanation or code fences.\n\n${text}`;

      const child = spawn(AGY_PATH, ['--print', prompt], { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      const killer = setTimeout(() => child.kill('SIGTERM'), 60_000);
      child.stdout.on('data', (d) => (stdout += d.toString()));
      child.stderr.on('data', (d) => (stderr += d.toString()));
      child.on('close', (code) => {
        clearTimeout(killer);
        if (code === 0 && stdout.trim()) {
          sendJson(res, 200, {
            refined_text: stdout.trim(),
            llm_status: { provider: 'local_agy_terminal', model: 'antigravity-agy', fallback_triggered: false },
          });
        } else {
          sendJson(res, 502, {
            error: stderr.trim() || `agy exited with code ${code}. Verify \`agy\` works non-interactively in your terminal.`,
          });
        }
      });
    } catch (err) {
      sendJson(res, 500, { error: String(err?.message || err) });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`KI-Studio Local Bridge listening at http://${HOST}:${PORT}`);
  console.log(`  FastAPI target : ${FASTAPI_BASE}`);
  console.log(`  Antigravity agy: ${AGY_PATH || 'not detected'}`);
  console.log(`  Gemini CLI     : ${GEMINI_CLI_PATH || 'not detected'}`);
  console.log(`  Allowlisted    : https://shounakshelke.github.io, localhost`);
});
