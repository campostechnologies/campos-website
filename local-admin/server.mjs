/**
 * CAMPOS TECHNOLOGIES - LOCAL TERMINAL ADMIN & AUTONOMOUS AI SERVER
 * Runs strictly on localhost (127.0.0.1:4321). Never hosted publicly.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runFullSiteAudit } from './auditor.mjs';

dns.setDefaultResultOrder('ipv4first');

async function fetchWithRetry(url, options = {}, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw lastErr;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ENV_PATH = path.join(__dirname, '.env.local');
const TOKENS_PATH = path.join(__dirname, 'tokens.json');
const STORE_PATH = path.join(__dirname, 'store.json');
const SERVICE_ACCOUNT_PATH = path.join(__dirname, 'firebase-service-account.json');

const HOST = '127.0.0.1';
const PORT = Number(process.env.CAMPOS_ADMIN_PORT || 4321);
const REDIRECT_URI = `http://localhost:${PORT}/api/gbp/callback`;
const GBP_SCOPE = 'https://www.googleapis.com/auth/business.manage';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function loadEnvLocal() {
  const env = {};
  if (!fs.existsSync(ENV_PATH)) return env;
  const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    env[key] = val;
  }
  return env;
}

function writeEnvLocal(updates) {
  const current = loadEnvLocal();
  const merged = { ...current, ...updates };
  const lines = Object.entries(merged)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${String(v).replace(/[\r\n]+/g, ' ')}`);
  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', 'utf8');
  return merged;
}

function loadTokens() {
  try {
    if (!fs.existsSync(TOKENS_PATH)) return null;
    return JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function saveTokens(tokens) {
  fs.writeFileSync(TOKENS_PATH, JSON.stringify(tokens, null, 2), 'utf8');
}

const DEFAULT_SKILLS = [
  {
    id: 'skill-seo',
    title: 'Technical SEO & Schema Discipline',
    rule: 'Always check titles (55-65 chars), meta descriptions (140-160 chars), single H1, canonical URLs, valid JSON-LD (ComputerStore/ComputerRepair/Product/FAQPage), and zero broken local assets.',
    enabled: true
  },
  {
    id: 'skill-geo',
    title: 'GEO-AEO (ChatGPT, Perplexity & Google AI)',
    rule: 'Optimize content for AI citations using clear entity facts, structured specs, Alfran Plaza Panaji landmarks, Q&A clarity, and verifiable pricing/warranty statements.',
    enabled: true
  },
  {
    id: 'skill-warranty',
    title: 'Campos Warranty & Store Policy',
    rule: 'Standard warranty is 6 Months Replacement Warranty / 1 Month Testing Warranty unless specified. Address: F-43, 1st Floor, Alfran Plaza, M.G. Road, opp. Don Bosco High School, Panaji, Goa 403001. Phones: +91 91455 11772 / +91 86249 70855.',
    enabled: true
  },
  {
    id: 'skill-goa',
    title: 'Goa Local Services & Sales Voice',
    rule: 'Warm, trustworthy Goa computer expert tone. Core services: Grade A+ Refurbished Laptops & Tiny PCs, Chip-Level Motherboard Repair, Screen/Battery/Keyboard fixes, CCTV/Networking & Corporate/Student Laptop Rentals.',
    enabled: true
  }
];

function loadStore() {
  try {
    const base = { autopilot: true, lastRunTs: 0, lastReport: null, lastAudit: null, enquiryDrafts: {}, learnedSkills: [...DEFAULT_SKILLS] };
    if (!fs.existsSync(STORE_PATH)) return base;
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return {
      ...base,
      ...parsed,
      learnedSkills: Array.isArray(parsed.learnedSkills) && parsed.learnedSkills.length ? parsed.learnedSkills : [...DEFAULT_SKILLS]
    };
  } catch {
    return { autopilot: true, lastRunTs: 0, lastReport: null, lastAudit: null, enquiryDrafts: {}, learnedSkills: [...DEFAULT_SKILLS] };
  }
}

function buildTrainedSystemContext() {
  const store = loadStore();
  const active = (store.learnedSkills || []).filter((s) => s.enabled !== false);
  if (!active.length) return '';
  return `TRAINED BUSINESS SKILLS & RULES YOU MUST FOLLOW:\n` +
    active.map((s, idx) => `${idx + 1}. [${s.title}]: ${s.rule}`).join('\n');
}

function saveStore(partial) {
  const current = loadStore();
  const next = {
    ...current,
    ...partial,
    enquiryDrafts: { ...(current.enquiryDrafts || {}), ...(partial.enquiryDrafts || {}) }
  };
  fs.writeFileSync(STORE_PATH, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, baseDir, relPath) {
  const normalized = path.normalize(relPath).replace(/^([/\\])+/, '');
  const fullPath = path.resolve(baseDir, normalized);
  if (!fullPath.startsWith(path.resolve(baseDir))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(fullPath).pipe(res);
}

/** Parse DuckDuckGo markdown from Jina Reader */
function parseDdgMarkdown(mdText, maxItems = 5) {
  const results = [];
  const lines = mdText.split('\n');
  const linkRegex = /^##\s+\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/;
  for (let i = 0; i < lines.length && results.length < maxItems; i++) {
    const match = lines[i].match(linkRegex);
    if (!match) continue;
    const title = match[1].trim();
    let url = match[2].trim();
    const uddg = url.match(/[?&]uddg=([^&]+)/);
    if (uddg) {
      try { url = decodeURIComponent(uddg[1]); } catch { /* keep */ }
    }
    const snippetLines = [];
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const nl = lines[j].trim();
      if (!nl || nl.startsWith('## ') || nl.startsWith('[![')) continue;
      if (!nl.startsWith('http') && !nl.startsWith('[')) snippetLines.push(nl);
    }
    results.push({ title, url, snippet: snippetLines.join(' ').slice(0, 260) });
  }
  return results;
}

/** Local HTML SEO metrics directly from disk (fast, exact) */
function collectLocalSiteMetrics() {
  const files = [
    { path: '/', file: 'index.html' },
    { path: '/refurbished-laptops-goa', file: 'refurbished-laptops-goa.html' },
    { path: '/second-hand-laptops-panaji', file: 'second-hand-laptops-panaji.html' },
    { path: '/laptop-repair-panaji', file: 'laptop-repair-panaji.html' },
    { path: '/chip-level-repair-goa', file: 'chip-level-repair-goa.html' },
    { path: '/laptop-rental-goa', file: 'laptop-rental-goa.html' }
  ];

  const pageReports = files.map((entry) => {
    const fp = path.join(PUBLIC_DIR, entry.file);
    if (!fs.existsSync(fp)) return { path: entry.path, status: 404 };
    const html = fs.readFileSync(fp, 'utf8');
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim();
    const metaDesc = (html.match(/<meta[^>]+name=(["'])description\1[^>]+content=(["'])(.*?)\2/i)?.[3] || '').trim();
    const canonical = (html.match(/<link[^>]+rel=(["'])canonical\1[^>]+href=(["'])(.*?)\2/i)?.[3] || '').trim();
    const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '').replace(/<[^>]+>/g, '').trim();
    const schemas = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
      try {
        const parsed = JSON.parse(m[1]);
        if (parsed['@type']) return Array.isArray(parsed['@type']) ? parsed['@type'].join('+') : parsed['@type'];
        if (Array.isArray(parsed['@graph'])) return parsed['@graph'].map((g) => g['@type']).filter(Boolean).join('+');
        return 'Schema';
      } catch {
        return 'InvalidJSONLD';
      }
    });
    const textOnly = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ');
    const wordCount = textOnly.trim().split(/\s+/).filter(Boolean).length;
    return { path: entry.path, status: 200, title, titleLen: title.length, metaDescLen: metaDesc.length, canonical, h1, schemas, wordCount };
  });

  let sitemapUrls = 0;
  const smPath = path.join(PUBLIC_DIR, 'sitemap.xml');
  if (fs.existsSync(smPath)) {
    const smText = fs.readFileSync(smPath, 'utf8');
    sitemapUrls = (smText.match(/<loc>/g) || []).length;
  }
  return { pageReports, sitemapUrls };
}

/** Auto-refresh Google OAuth2 access token using locally saved refresh_token */
async function getValidGbpAccessToken() {
  const env = loadEnvLocal();
  const tokens = loadTokens();
  if (!tokens?.access_token && !tokens?.refresh_token) {
    throw new Error('Google Business not connected yet. Click "🔗 Connect Google Business".');
  }
  if (tokens.access_token && tokens.expires_at && Date.now() < tokens.expires_at - 60000) {
    return tokens.access_token;
  }
  if (!tokens.refresh_token) {
    throw new Error('Google token expired. Click "🔗 Connect Google Business" to sign in again.');
  }
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID || '',
    client_secret: env.GOOGLE_CLIENT_SECRET || '',
    refresh_token: tokens.refresh_token,
    grant_type: 'refresh_token'
  });
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error_description || data.error || 'Token refresh failed');
  const next = {
    ...tokens,
    access_token: data.access_token,
    expires_at: Date.now() + (Number(data.expires_in || 3600) * 1000)
  };
  saveTokens(next);
  return next.access_token;
}

async function gbpApiCall(url, options = {}) {
  const token = await getValidGbpAccessToken();
  const r = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data?.error?.message || `Google API HTTP ${r.status}`;
    if (r.status === 403 || r.status === 429) {
      throw new Error(`${msg} — Ensure Google Business Profile APIs are approved & enabled for project ${loadEnvLocal().GOOGLE_PROJECT_ID || 'campostechnologies-30c28'}.`);
    }
    throw new Error(msg);
  }
  return data;
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = reqUrl.pathname;

  try {
    // 1. Config Status & Save (.env.local strictly on disk)
    if (pathname === '/api/config' && req.method === 'GET') {
      const env = loadEnvLocal();
      const tokens = loadTokens();
      const key = env.OPENROUTER_API_KEY || '';
      return sendJson(res, 200, {
        hasOpenRouterKey: Boolean(key),
        openRouterKeyPreview: key ? `${key.slice(0, 10)}...${key.slice(-4)}` : '',
        openRouterModel: env.OPENROUTER_MODEL || 'openrouter/free',
        customUrls: env.CUSTOM_URLS || '',
        hasGoogleOAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        googleClientId: env.GOOGLE_CLIENT_ID || '',
        gbpConnected: Boolean(tokens?.refresh_token || tokens?.access_token),
        gbpLocationPath: tokens?.locationPath || ''
      });
    }

    if (pathname === '/api/config' && req.method === 'POST') {
      const body = await readRequestBody(req);
      const updates = {};
      if (body.openRouterApiKey) updates.OPENROUTER_API_KEY = body.openRouterApiKey.trim();
      if (body.openRouterModel) updates.OPENROUTER_MODEL = body.openRouterModel.trim();
      if (body.customUrls !== undefined) updates.CUSTOM_URLS = String(body.customUrls).trim();
      if (body.googleClientId !== undefined) updates.GOOGLE_CLIENT_ID = String(body.googleClientId).trim();
      if (body.googleClientSecret) updates.GOOGLE_CLIENT_SECRET = String(body.googleClientSecret).trim();
      writeEnvLocal(updates);
      return sendJson(res, 200, { ok: true });
    }

    // 1b. Persistent Disk State (lastReport, autopilot, enquiryDrafts in store.json)
    if (pathname === '/api/state' && req.method === 'GET') {
      return sendJson(res, 200, loadStore());
    }

    if (pathname === '/api/state' && req.method === 'POST') {
      const body = await readRequestBody(req);
      const saved = saveStore(body);
      return sendJson(res, 200, saved);
    }

    // 1c. Full SEO, GEO-AEO, Schema & Asset Auditor
    if (pathname === '/api/audit/full' && req.method === 'GET') {
      const report = runFullSiteAudit(PUBLIC_DIR);
      saveStore({ lastAudit: report });
      return sendJson(res, 200, report);
    }

    // 1d. Teach AI Skills & Knowledge Trainer
    if (pathname === '/api/skills' && req.method === 'GET') {
      return sendJson(res, 200, { skills: loadStore().learnedSkills || [] });
    }

    if (pathname === '/api/skills' && req.method === 'POST') {
      const body = await readRequestBody(req);
      const store = loadStore();
      let skills = [...(store.learnedSkills || [])];

      if (body.action === 'add' && body.title && body.rule) {
        skills.unshift({
          id: `skill-${Date.now()}`,
          title: String(body.title).trim(),
          rule: String(body.rule).trim(),
          enabled: true
        });
      } else if (body.action === 'toggle' && body.id) {
        skills = skills.map((s) => (s.id === body.id ? { ...s, enabled: !s.enabled } : s));
      } else if (body.action === 'delete' && body.id) {
        skills = skills.filter((s) => s.id !== body.id);
      }

      const saved = saveStore({ learnedSkills: skills });
      return sendJson(res, 200, { skills: saved.learnedSkills });
    }

    // 2. OpenRouter Server Proxy (reads OPENROUTER_API_KEY from .env.local + smart JSON fallback)
    if (pathname === '/api/ai/chat' && req.method === 'POST') {
      const env = loadEnvLocal();
      const apiKey = env.OPENROUTER_API_KEY || '';
      if (!apiKey) return sendJson(res, 400, { error: 'OPENROUTER_API_KEY missing in local-admin/.env.local' });

      const body = await readRequestBody(req);
      const requestedModel = (body.model || env.OPENROUTER_MODEL || 'openrouter/free').trim();
      const expectJson = Boolean(body.expectJson);
      const trainedContext = buildTrainedSystemContext();
      const inputMessages = Array.isArray(body.messages) ? body.messages : [];
      const sysParts = [];
      const nonSys = [];
      if (trainedContext) sysParts.push(trainedContext);
      for (const m of inputMessages) {
        if (m && m.role === 'system' && m.content) sysParts.push(String(m.content));
        else if (m) nonSys.push(m);
      }
      const finalMessages = sysParts.length
        ? [{ role: 'system', content: sysParts.join('\n\n') }, ...nonSys]
        : nonSys;

      // Live December 2026 free model cascade (fast failover, no retired slugs)
      const queue = [
        requestedModel,
        'nvidia/nemotron-3.5-lightning:free',
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
        'z-ai/glm-5.3:free',
        'nvidia/nemotron-3-ultra-550b-a55b:free',
        'openrouter/free'
      ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

      const extractValidJson = (rawText) => {
        const cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
        let candidate = fenced ? fenced[1].trim() : cleaned;
        const fb = candidate.indexOf('{');
        const lb = candidate.lastIndexOf('}');
        if (fb !== -1 && lb > fb) candidate = candidate.slice(fb, lb + 1);
        JSON.parse(candidate);
        return cleaned;
      };

      const callOr = async (useModel) => {
        const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'HTTP-Referer': 'https://campostechnologies.com',
            'X-Title': 'Campos Technologies Local Admin',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: useModel,
            temperature: body.temperature ?? 0.35,
            max_tokens: Math.min(4096, Math.max(256, Number(body.max_tokens) || 2400)),
            messages: finalMessages
          }),
          signal: AbortSignal.timeout(22000)
        });
        const data = await r.json().catch(() => ({}));
        return { r, data };
      };

      let lastErr = 'OpenRouter returned empty response.';
      for (const candidateModel of queue) {
        try {
          const { r, data } = await callOr(candidateModel);
          if (!r.ok) {
            lastErr = data?.error?.message || `OpenRouter HTTP ${r.status}`;
            // On 402 credits issue, save openrouter/free as default and continue cascade
            if (r.status === 402 && requestedModel === candidateModel) {
              writeEnvLocal({ OPENROUTER_MODEL: 'openrouter/free' });
            }
            if (r.status === 401 || r.status === 403) {
              return sendJson(res, r.status, { error: lastErr });
            }
            continue;
          }

          let content = (data?.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
          if (!content) {
            lastErr = `Model ${candidateModel} returned empty content.`;
            continue;
          }
          if (expectJson) {
            try {
              content = extractValidJson(content);
            } catch {
              lastErr = `Model ${candidateModel} returned incomplete JSON.`;
              continue;
            }
          }
          return sendJson(res, 200, { content, modelUsed: candidateModel });
        } catch (err) {
          lastErr = err.message;
        }
      }
      return sendJson(res, 502, { error: lastErr });
    }

    // 3. Live Web & Local Research Endpoints (Zero CORS limits)
    if (pathname === '/api/research/site' && req.method === 'GET') {
      return sendJson(res, 200, collectLocalSiteMetrics());
    }

    if (pathname === '/api/research/web' && req.method === 'GET') {
      const q = reqUrl.searchParams.get('q') || '';
      const limit = Number(reqUrl.searchParams.get('limit') || 5);
      if (!q) return sendJson(res, 200, { results: [] });
      try {
        const target = `https://duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
        const r = await fetchWithRetry(`https://r.jina.ai/${target}`, { signal: AbortSignal.timeout(15000) });
        const md = await r.text();
        return sendJson(res, 200, { source: 'Live Web (DuckDuckGo + Jina)', query: q, results: parseDdgMarkdown(md, limit) });
      } catch (e) {
        return sendJson(res, 200, { source: 'Live Web (Fallback)', query: q, results: [], error: e.message });
      }
    }

    if (pathname === '/api/research/url' && req.method === 'GET') {
      const u = reqUrl.searchParams.get('u') || '';
      if (!/^https?:\/\//i.test(u)) return sendJson(res, 400, { error: 'Invalid URL' });
      const r = await fetchWithRetry(`https://r.jina.ai/${u}`, { signal: AbortSignal.timeout(15000) });
      const text = await r.text();
      const titleMatch = text.match(/^Title:\s*(.+)$/m);
      return sendJson(res, 200, { url: u, title: titleMatch ? titleMatch[1].trim() : u, excerpt: text.slice(0, 2200) });
    }

    if (pathname === '/api/research/geo' && req.method === 'GET') {
      try {
        const r = await fetchWithRetry('https://nominatim.openstreetmap.org/search?format=json&q=Panaji+Goa&limit=6', {
          headers: { 'User-Agent': 'CamposTechnologiesLocalAdmin/1.0 (https://campostechnologies.com)' },
          signal: AbortSignal.timeout(12000)
        });
        const data = await r.json();
        const places = (Array.isArray(data) ? data : []).map((d) => ({
          name: d.display_name,
          type: d.type,
          lat: d.lat,
          lon: d.lon
        }));
        return sendJson(res, 200, { places });
      } catch {
        return sendJson(res, 200, { places: [] });
      }
    }

    if (pathname === '/api/research/wiki' && req.method === 'GET') {
      const rawTerms = (reqUrl.searchParams.get('terms') || '').split('|').map((t) => t.trim()).filter(Boolean).slice(0, 3);
      const out = [];
      for (const term of rawTerms) {
        try {
          const r = await fetch(
            `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=2&format=json`,
            { headers: { 'User-Agent': 'CamposTechnologiesLocalAdmin/1.0' }, signal: AbortSignal.timeout(8000) }
          );
          const data = await r.json();
          const hits = (data?.query?.search || []).map((s) => ({
            title: s.title,
            snippet: String(s.snippet || '').replace(/<[^>]+>/g, ''),
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}`
          }));
          if (hits.length) out.push({ term, hits });
        } catch { /* skip */ }
      }
      return sendJson(res, 200, { specs: out });
    }

    // 4. Google Business Profile OAuth2 Authorization Code Flow (Persistent Refresh Token)
    if (pathname === '/api/gbp/auth' && req.method === 'GET') {
      const env = loadEnvLocal();
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in local-admin/.env.local');
        return;
      }
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
      authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', GBP_SCOPE);
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      res.writeHead(302, { Location: authUrl.toString() });
      res.end();
      return;
    }

    if (pathname === '/api/gbp/callback' && req.method === 'GET') {
      const code = reqUrl.searchParams.get('code');
      const err = reqUrl.searchParams.get('error');
      if (err || !code) {
        res.writeHead(302, { Location: `http://localhost:${PORT}/?gbp_error=${encodeURIComponent(err || 'cancelled')}` });
        res.end();
        return;
      }
      const env = loadEnvLocal();
      const body = new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code'
      });
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString()
      });
      const tokenData = await r.json();
      if (!r.ok) {
        res.writeHead(302, { Location: `http://localhost:${PORT}/?gbp_error=${encodeURIComponent(tokenData.error_description || tokenData.error)}` });
        res.end();
        return;
      }
      const prev = loadTokens() || {};
      saveTokens({
        ...prev,
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token || prev.refresh_token,
        expires_at: Date.now() + (Number(tokenData.expires_in || 3600) * 1000)
      });
      res.writeHead(302, { Location: `http://localhost:${PORT}/?gbp=connected` });
      res.end();
      return;
    }

    if (pathname === '/api/gbp/reviews' && req.method === 'GET') {
      const accData = await gbpApiCall('https://mybusinessaccountmanagement.googleapis.com/v1/accounts');
      const accounts = accData.accounts || [];
      if (!accounts.length) throw new Error('No Google Business accounts found on this login.');
      const accountName = accounts[0].name;
      const locData = await gbpApiCall(`https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title`);
      const locations = locData.locations || [];
      if (!locations.length) throw new Error('No locations found on this Google Business account.');

      const locationPath = `${accountName}/${locations[0].name}`;
      const tokens = loadTokens() || {};
      saveTokens({ ...tokens, locationPath, locationTitle: locations[0].title || 'Campos Technologies' });

      const revData = await gbpApiCall(`https://mybusiness.googleapis.com/v4/${locationPath}/reviews?pageSize=25`);
      const realReviews = Array.isArray(revData.reviews) ? revData.reviews : [];
      try {
        const starMap = { FIVE: 5, FOUR: 4, THREE: 3, TWO: 2, ONE: 1 };
        const cleanExport = {
          locationTitle: locations[0].title || 'Campos Technologies',
          averageRating: Number(revData.averageRating) || 4.7,
          totalReviewCount: Number(revData.totalReviewCount) || realReviews.length || 63,
          updatedAt: new Date().toISOString(),
          reviews: realReviews.slice(0, 9).map((r) => ({
            author: r.reviewer?.displayName || 'Google Customer',
            rating: starMap[r.starRating] || 5,
            comment: r.comment || '',
            date: r.createTime ? String(r.createTime).slice(0, 10) : '',
            reply: r.reviewReply?.comment || ''
          })).filter((r) => r.comment.trim().length > 0)
        };
        const dataDir = path.join(PUBLIC_DIR, 'data');
        fs.mkdirSync(dataDir, { recursive: true });
        fs.writeFileSync(path.join(dataDir, 'google-reviews.json'), JSON.stringify(cleanExport, null, 2), 'utf8');
      } catch (err) {
        console.warn('Could not cache google-reviews.json:', err.message);
      }
      return sendJson(res, 200, {
        locationPath,
        locationTitle: locations[0].title || 'Campos Technologies',
        averageRating: revData.averageRating || null,
        totalReviewCount: revData.totalReviewCount || null,
        reviews: realReviews
      });
    }

    if (pathname === '/api/gbp/reply' && req.method === 'POST') {
      const body = await readRequestBody(req);
      if (!body.reviewName || !body.comment) return sendJson(res, 400, { error: 'reviewName and comment required' });
      const data = await gbpApiCall(`https://mybusiness.googleapis.com/v4/${body.reviewName}/reply`, {
        method: 'PUT',
        body: JSON.stringify({ comment: body.comment })
      });
      return sendJson(res, 200, { ok: true, data });
    }

    if (pathname === '/api/gbp/post' && req.method === 'POST') {
      const body = await readRequestBody(req);
      const tokens = loadTokens();
      const locPath = body.locationPath || tokens?.locationPath;
      if (!locPath || !body.summary) return sendJson(res, 400, { error: 'Connect Google Business & generate post first.' });
      const data = await gbpApiCall(`https://mybusiness.googleapis.com/v4/${locPath}/localPosts`, {
        method: 'POST',
        body: JSON.stringify({
          languageCode: 'en-IN',
          summary: String(body.summary).slice(0, 1450),
          topicType: 'STANDARD',
          callToAction: { actionType: 'CALL' }
        })
      });
      return sendJson(res, 200, { ok: true, data });
    }

    if (pathname === '/api/gbp/disconnect' && req.method === 'POST') {
      if (fs.existsSync(TOKENS_PATH)) fs.unlinkSync(TOKENS_PATH);
      return sendJson(res, 200, { ok: true });
    }

    // 4b. Optional Spark-Plan FCM Data-Only Relay to Android Admin Devices
    if (pathname === '/api/fcm/notify-enquiry' && req.method === 'POST') {
      if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
        return sendJson(res, 200, {
          ok: false,
          skipped: true,
          reason: 'No local-admin/firebase-service-account.json configured (Spark Android listener active).'
        });
      }
      const body = await readRequestBody(req);
      const enquiry = body.enquiry || {};
      const enquiryId = String(body.enquiryId || enquiry.id || '').trim();
      if (!enquiryId) return sendJson(res, 400, { error: 'enquiryId required' });

      const sa = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf8'));
      const projectId = sa.project_id || 'campostechnologies-30c28';
      const nowSec = Math.floor(Date.now() / 1000);
      const b64Url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
      const header = b64Url({ alg: 'RS256', typ: 'JWT' });
      const claim = b64Url({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600
      });
      const sign = crypto.createSign('RSA-SHA256');
      sign.update(`${header}.${claim}`);
      const assertion = `${header}.${claim}.${sign.sign(sa.private_key, 'base64url')}`;

      const tokRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion
        }).toString()
      });
      const tokData = await tokRes.json();
      if (!tokRes.ok || !tokData.access_token) {
        return sendJson(res, 502, { error: tokData.error_description || 'Service account OAuth failed' });
      }

      const queryRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokData.access_token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'adminDevices' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'active' },
                  op: 'EQUAL',
                  value: { booleanValue: true }
                }
              }
            }
          })
        }
      );
      const rows = await queryRes.json().catch(() => []);
      const tokens = (Array.isArray(rows) ? rows : [])
        .map((r) => r?.document?.fields?.fcmToken?.stringValue)
        .filter((t) => typeof t === 'string' && t.length > 0);

      if (!tokens.length) {
        return sendJson(res, 200, { ok: true, sent: 0, reason: 'No active adminDevices tokens found.' });
      }

      const results = await Promise.all(tokens.map((token) =>
        fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokData.access_token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: {
              token,
              android: { priority: 'HIGH', ttl: '60s' },
              data: {
                enquiryId,
                type: String(enquiry.type || 'Repair Booking'),
                customerName: String(enquiry.customerName || 'Website Customer'),
                phone: String(enquiry.phone || ''),
                laptopModel: String(enquiry.laptopModel || ''),
                problemDescription: String(enquiry.problemDescription || '')
              }
            }
          })
        }).then((r) => r.ok)
      ));

      return sendJson(res, 200, { ok: true, sent: results.filter(Boolean).length, total: tokens.length });
    }

    // 5. Static Files (Local Admin + Shared CSS/Images/App JS from public/)
    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(res, __dirname, 'index.html');
    }
    if (pathname.startsWith('/js/')) {
      return serveStaticFile(res, __dirname, pathname.slice(1));
    }
    if (pathname.startsWith('/public-js/')) {
      return serveStaticFile(res, PUBLIC_DIR, `js/${pathname.slice('/public-js/'.length)}`);
    }
    if (pathname.startsWith('/css/') || pathname.startsWith('/images/')) {
      return serveStaticFile(res, PUBLIC_DIR, pathname.slice(1));
    }

    res.writeHead(404);
    res.end('Not Found');
  } catch (err) {
    console.error(`[LocalAdmin Error ${pathname}]`, err.cause?.code || err.message);
    if (!res.headersSent) sendJson(res, 500, { error: err.cause?.code ? `${err.message} (${err.cause.code})` : err.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n=======================================================`);
  console.log(` CAMPOS TECHNOLOGIES - LOCAL ADMIN & AI SERVER ACTIVE`);
  console.log(`=======================================================`);
  console.log(` URL : http://localhost:${PORT}`);
  console.log(` Env : ${ENV_PATH}`);
  console.log(` Press Ctrl+C to stop server\n`);
});
