/**
 * CAMPOS TECHNOLOGIES - AUTONOMOUS AI OPERATIONS CENTER
 * Zero-clutter, self-running 4-agent system with real web research & Firestore hooks.
 */

import { showToast, formatINR } from './app.js?v=20261128b';
import {
  getConnectorConfig,
  saveConnectorConfig,
  collectLiveSiteMetrics,
  searchLiveWeb,
  fetchGoaGeoIntelligence,
  fetchWikiHardwareContext,
  fetchConfiguredCustomUrls,
  gatherMultiAgentWebResearch
} from './web-research.js?v=20261204e';
import {
  getSavedGbpClientId,
  saveGbpClientId,
  getGoogleBusinessBoxHtml,
  setupGoogleBusinessHub
} from './google-business.js?v=20261204e';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const STORAGE_KEY_API = 'campos_openrouter_key';
const STORAGE_KEY_MODEL = 'campos_openrouter_model';
const STORAGE_KEY_REPORT = 'campos_ai_team_last_report_v2';
const STORAGE_KEY_AUTOPILOT = 'campos_ai_autopilot_on';
const STORAGE_KEY_LAST_RUN_TS = 'campos_ai_last_run_ts';
const STORAGE_KEY_ENQ_DRAFTS = 'campos_ai_enq_drafts';
const AUTO_CYCLE_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

let autopilotTimerId = null;
let isCycleRunning = false;

const BUSINESS_CONTEXT = {
  name: 'Campos Technologies',
  website: 'https://campostechnologies.com',
  address: 'F-43, 1st Floor, Alfran Plaza, M.G. Road, opposite Don Bosco High School, Near Municipal Market, Panaji, Goa 403001',
  phones: '+91 91455 11772 / +91 86249 70855',
  gscTopQueries: [
    'campos technologies',
    'laptop repair in panjim',
    'laptop repair near me',
    'second hand laptop goa',
    'refurbished laptop in goa',
    'laptop rental',
    'chip level motherboard repair goa'
  ]
};

const MODEL_OPTIONS = [
  { id: 'openrouter/free', label: '🆓 OpenRouter Free Auto-Router ($0 Credits OK)' },
  { id: 'google/gemma-4-31b-it:free', label: '🆓 Google Gemma 4 31B (Free)' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: '🆓 NVIDIA Nemotron 3 Ultra (Free)' },
  { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini (Paid)' },
  { id: 'openai/gpt-4o', label: 'OpenAI GPT-4o (Paid)' },
  { id: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (Paid)' },
  { id: 'anthropic/claude-3.5-sonnet', label: 'Anthropic Claude 3.5 Sonnet (Paid)' }
];

function isFreeModel(modelId) {
  return modelId === 'openrouter/free' || modelId.endsWith(':free');
}

export function getSavedApiKey() {
  return (localStorage.getItem(STORAGE_KEY_API) || '').trim();
}

export function getSavedModel() {
  return (localStorage.getItem(STORAGE_KEY_MODEL) || 'openrouter/free').trim();
}

export function isAutoPilotEnabled() {
  const val = localStorage.getItem(STORAGE_KEY_AUTOPILOT);
  return val === null ? true : val === 'true';
}

export function getAutoDraftForEnquiry(enqId) {
  try {
    const map = JSON.parse(localStorage.getItem(STORAGE_KEY_ENQ_DRAFTS) || '{}');
    return map[enqId] || '';
  } catch {
    return '';
  }
}

function saveAutoDraftForEnquiry(enqId, text) {
  try {
    const map = JSON.parse(localStorage.getItem(STORAGE_KEY_ENQ_DRAFTS) || '{}');
    map[enqId] = text;
    localStorage.setItem(STORAGE_KEY_ENQ_DRAFTS, JSON.stringify(map));
  } catch { /* ignore */ }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copyText(text, label = 'Copied to clipboard!') {
  navigator.clipboard.writeText(text).then(
    () => showToast(label),
    () => alert(text)
  );
}

function parseJsonFromModel(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let candidate = fenced ? fenced[1].trim() : text.trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidate = candidate.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(candidate);
}

function appendAutopilotLog(msg) {
  const logEl = document.getElementById('ai-team-progress');
  if (!logEl) return;
  logEl.style.display = 'block';
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  logEl.innerHTML += `<div><span style="color:#64748b; font-size:0.78rem;">[${time}]</span> ${msg}</div>`;
}

/** Call OpenRouter Chat Completions API from owner's authenticated browser session */
export async function callOpenRouter(messages, options = {}) {
  const apiKey = (options.apiKey || getSavedApiKey()).trim();
  if (!apiKey) {
    throw new Error('OpenRouter API key missing.');
  }

  const model = (options.model || getSavedModel()).trim();
  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': BUSINESS_CONTEXT.website,
      'X-Title': 'Campos Technologies Admin',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      temperature: options.temperature ?? 0.35,
      messages
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 402 && !options._retriedFree && !isFreeModel(model)) {
      const freeModel = 'openrouter/free';
      localStorage.setItem(STORAGE_KEY_MODEL, freeModel);
      const selectEl = document.getElementById('ai-openrouter-model');
      if (selectEl) selectEl.value = freeModel;
      showToast('0 paid credits — switched to Free OpenRouter model!', 'info');
      return callOpenRouter(messages, { ...options, model: freeModel, _retriedFree: true });
    }
    throw new Error(data?.error?.message || `OpenRouter HTTP ${res.status}`);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from OpenRouter model.');
  return content.trim();
}

/** Agent 1: Web-Grounded SEO, Competitor & GEO Auditor */
async function runSeoGeoAgent(research) {
  const customSummary = (research.customPages || []).map((p) => ({
    url: p.url,
    title: p.title,
    excerpt: (p.excerpt || p.error || '').slice(0, 900)
  }));

  const prompt = `You are Agent 1 (SEO, Competitor & GEO Strategist) for ${BUSINESS_CONTEXT.name} (${BUSINESS_CONTEXT.website}).
Address: ${BUSINESS_CONTEXT.address}
Top GSC Queries: ${BUSINESS_CONTEXT.gscTopQueries.join(', ')}
Sitemap URLs: ${research.siteData.sitemapUrls}

LIVE SITE AUDIT:
${JSON.stringify(research.siteData.pageReports, null, 2)}

LIVE WEB SERP RESULTS ("${research.seoSearch?.query || ''}"):
${JSON.stringify(research.seoSearch?.results || [], null, 2)}

CUSTOM MONITORED SITES:
${JSON.stringify(customSummary, null, 2)}

Return ONLY valid JSON:
{
  "scoreOutOf100": 85,
  "wins": ["win 1", "win 2"],
  "priorityFixes": ["concrete fix 1", "fix 2", "fix 3"],
  "competitorInsights": ["competitor insight 1", "insight 2"],
  "geoActions": ["GEO/ChatGPT visibility action 1", "action 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  const parsed = parseJsonFromModel(raw);
  parsed._sources = [
    ...((research.seoSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }))),
    ...((research.customPages || []).map((p) => ({ title: p.title, url: p.url })))
  ];
  return parsed;
}

/** Agent 2: Web-Grounded Google Business Profile & Goa Local Manager */
async function runGmbManagerAgent(inventory, enquiries, research) {
  const stockSummary = inventory.slice(0, 10).map((p) =>
    `${p.title} (${p.processor}, ${p.ram}, ${p.storage}) - ${formatINR(p.price)} [${p.status}]`
  ).join('\n');

  const prompt = `You are Agent 2 (Google Business Profile & Goa Local Manager) for ${BUSINESS_CONTEXT.name}.
Exact NAP: ${BUSINESS_CONTEXT.address} | Phone: ${BUSINESS_CONTEXT.phones}
Live Stock:
${stockSummary || 'Refurbished Business Laptops & Chip-Level Repair'}
Enquiries: ${enquiries.length}
Goa Landmarks (OpenStreetMap): ${JSON.stringify((research.geoPlaces || []).map((g) => g.name).slice(0, 6))}
Live Local Web Results: ${JSON.stringify(research.gmbSearch?.results || [], null, 2)}

Return ONLY valid JSON:
{
  "weeklyPostTitle": "catchy short title",
  "weeklyPostBody": "110-140 word GMB update referencing live stock + Panaji Alfran Plaza landmarks + CTA",
  "reviewReply5Star": "warm thank-you reply mentioning Panaji Alfran Plaza",
  "qaItems": [
    {"q": "local customer question 1", "a": "accurate answer with NAP/warranty"},
    {"q": "local customer question 2", "a": "accurate answer"}
  ],
  "reviewInviteMsg": "short WhatsApp review invite message"
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  const parsed = parseJsonFromModel(raw);
  parsed._sources = (research.gmbSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }));
  return parsed;
}

/** Agent 3: Live Market Pricing & Inventory Optimizer */
async function runInventoryAgent(inventory, research) {
  const compact = inventory.map((p) => ({
    title: p.title,
    brand: p.brand,
    processor: p.processor,
    ram: p.ram,
    storage: p.storage,
    price: p.price,
    mrp: p.mrp,
    status: p.status,
    hasDescription: Boolean(p.description && p.description.length > 20)
  }));

  const prompt = `You are Agent 3 (Inventory & India Refurbished Pricing Lead) for ${BUSINESS_CONTEXT.name}, Goa.
LIVE STOCK: ${JSON.stringify(compact, null, 2)}
INDIA MARKET WEB RESULTS: ${JSON.stringify(research.marketPriceSearch?.results || [], null, 2)}
WIKIPEDIA SPECS: ${JSON.stringify(research.wikiSpecs || [], null, 2)}

Return ONLY valid JSON:
{
  "summary": "2-sentence catalog & competitive price positioning summary",
  "gaps": ["specific gap 1", "gap 2"],
  "marketComparison": "1-2 sentence benchmark vs India online prices",
  "upsellIdeas": ["bundle/rental/accessory upsell 1", "idea 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  const parsed = parseJsonFromModel(raw);
  parsed._sources = [
    ...((research.marketPriceSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }))),
    ...((research.wikiSpecs || []).flatMap((w) => w.hits).slice(0, 3).map((h) => ({ title: `Wiki: ${h.title}`, url: h.url })))
  ];
  return parsed;
}

/** Agent 4: Customer Enquiry & Repair Strategist */
async function runEnquiriesAgent(enquiries, inventory, research) {
  const recent = enquiries.slice(0, 8).map((e) => ({
    name: e.customerName,
    model: e.laptopModel,
    issue: e.problemDescription,
    status: e.status
  }));

  const prompt = `You are Agent 4 (Sales & Chip-Level Repair Strategist) for ${BUSINESS_CONTEXT.name}, Panaji.
Recent enquiries (${enquiries.length}): ${JSON.stringify(recent, null, 2)}
Available Stock: ${inventory.filter((p) => p.status === 'available').length}
Live Web Repair Trends: ${JSON.stringify(research.repairSearch?.results || [], null, 2)}

Return ONLY valid JSON:
{
  "insight": "2-sentence lead priority & demand insight",
  "followUpTemplate": "ready WhatsApp template for Panaji walk-in/diagnosis",
  "leadCampaignIdea": "high-converting WhatsApp Status / local offer idea"
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  const parsed = parseJsonFromModel(raw);
  parsed._sources = (research.repairSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }));
  return parsed;
}

/** Build WhatsApp reply draft text cleanly */
async function generateWhatsAppReply(enquiry, inventory) {
  const stockList = inventory
    .filter((p) => p.status === 'available')
    .slice(0, 6)
    .map((p) => `${p.title} (${formatINR(p.price)})`)
    .join(', ');

  return callOpenRouter([
    {
      role: 'system',
      content: `You are Cliffton from Campos Technologies (${BUSINESS_CONTEXT.address}, Phone: ${BUSINESS_CONTEXT.phones}). Write warm, concise WhatsApp replies. Never invent fake prices.`
    },
    {
      role: 'user',
      content: `Customer: ${enquiry.customerName || 'Customer'}
Model/Subject: ${enquiry.laptopModel || 'Laptop / Repair'}
Message: ${enquiry.problemDescription || 'General enquiry'}
Available Stock: ${stockList || 'Refurbished laptops available'}

Write a 3-4 line WhatsApp reply inviting them to F-43, Alfran Plaza, Panaji (opp. Don Bosco High School) or offering instant call/WhatsApp help.`
    }
  ]);
}

/** Autonomous hook called by admin.js when a new incoming enquiry arrives */
export async function autoProcessNewEnquiry(enquiry, inventory, onReady = () => {}) {
  if (!isAutoPilotEnabled() || !getSavedApiKey() || !enquiry?.id) return;
  if (getAutoDraftForEnquiry(enquiry.id)) return;

  try {
    const draft = await generateWhatsAppReply(enquiry, inventory);
    saveAutoDraftForEnquiry(enquiry.id, draft);
    appendAutopilotLog(`🤖 <strong>Auto-Drafted</strong> WhatsApp reply for new lead <strong>${escapeHtml(enquiry.customerName || 'Customer')}</strong>.`);
    onReady(enquiry.id, draft);
  } catch (err) {
    console.warn('Auto enquiry draft skipped:', err.message);
  }
}

/** Manual or quick draft helper for Enquiries Table */
export async function aiDraftEnquiryReply(enquiry, inventory) {
  if (!getSavedApiKey()) {
    showToast('Open ⚙️ Setup in AI Team tab to add your OpenRouter key.', 'info');
    return;
  }

  try {
    let draft = getAutoDraftForEnquiry(enquiry.id);
    if (!draft) {
      showToast('🤖 Drafting personalized WhatsApp reply...', 'info');
      draft = await generateWhatsAppReply(enquiry, inventory);
      saveAutoDraftForEnquiry(enquiry.id, draft);
    }

    const modal = document.getElementById('ai-reply-preview-box');
    const textarea = document.getElementById('ai-reply-textarea');
    const waLink = document.getElementById('ai-reply-send-wa');
    if (modal && textarea && waLink) {
      modal.style.display = 'block';
      textarea.value = draft;
      const cleanPhone = (enquiry.phone || '').replace(/[^0-9]/g, '');
      const updateWaHref = () => {
        waLink.href = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(textarea.value)}`;
      };
      updateWaHref();
      textarea.oninput = updateWaHref;
      modal.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      copyText(draft, 'AI Reply copied!');
    }
  } catch (err) {
    alert('AI Reply error: ' + err.message);
  }
}

/** Web-Grounded AI Auto-Fill for Add/Edit Laptop Form */
export async function aiAutoFillLaptopForm() {
  const titleEl = document.getElementById('add-title');
  const brandEl = document.getElementById('add-brand');
  const title = titleEl?.value?.trim();
  if (!title) {
    showToast('Type a Laptop Model Name first (e.g. Dell Latitude 5430)', 'info');
    titleEl?.focus();
    return;
  }
  if (!getSavedApiKey()) {
    showToast('Open ⚙️ Setup in AI Team tab to add your OpenRouter key.', 'info');
    return;
  }

  const btn = document.getElementById('btn-ai-autofill');
  const origText = btn ? btn.innerText : '';
  if (btn) {
    btn.disabled = true;
    btn.innerText = '🌐 Auto-Filling...';
  }

  try {
    const brand = brandEl?.value || 'Laptop';
    const [webSearch, wikiSpecs] = await Promise.all([
      searchLiveWeb(`${brand} ${title} specifications refurbished price india`, 4),
      fetchWikiHardwareContext([title, brand])
    ]);

    const raw = await callOpenRouter([
      { role: 'system', content: 'You fill Indian refurbished laptop listings using live web research. Return valid JSON only.' },
      {
        role: 'user',
        content: `Model: "${title}" (Brand: ${brand}) for Campos Technologies, Panaji Goa.
LIVE WEB RESEARCH: ${JSON.stringify(webSearch.results || [], null, 2)}
WIKIPEDIA SPECS: ${JSON.stringify(wikiSpecs, null, 2)}

Return JSON with keys: "processor", "ram", "storage", "display", "price" (integer INR), "mrp" (integer INR), "description" (2-sentence persuasive listing mentioning Grade-A condition, warranty & Panaji store pickup).`
      }
    ]);

    const parsed = parseJsonFromModel(raw);
    const setIf = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null && val !== '') el.value = val;
    };
    setIf('add-processor', parsed.processor);
    setIf('add-ram', parsed.ram);
    setIf('add-storage', parsed.storage);
    setIf('add-display', parsed.display);
    setIf('add-price', parsed.price);
    setIf('add-mrp', parsed.mrp);
    setIf('add-description', parsed.description);
    showToast('✨ Web-grounded specs & SEO description filled!');
  } catch (err) {
    alert('AI Auto-Fill error: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = origText;
    }
  }
}

/** Render ultra-clean, clutter-free Autonomous AI Operations HTML */
export function getAiTeamSectionHtml() {
  const savedKey = getSavedApiKey();
  const savedModel = getSavedModel();
  const savedGbpClientId = getSavedGbpClientId();
  const cfg = getConnectorConfig();
  const autoOn = isAutoPilotEnabled();
  const needsSetup = !savedKey;

  const modelOptsHtml = MODEL_OPTIONS.map((m) =>
    `<option value="${m.id}" ${m.id === savedModel ? 'selected' : ''}>${m.label}</option>`
  ).join('');

  return `
    <div id="section-ai-team" style="display: none;">
      <!-- Clean Autonomous Header -->
      <div style="background: linear-gradient(135deg, #0c2548 0%, #0e3a6d 100%); color: #fff; border-radius: var(--radius-md); padding: 22px 24px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div>
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 4px;">
              <h3 style="font-size: 1.32rem; margin: 0; color: #fff;">🤖 Autonomous AI Operations Center</h3>
              <span id="ai-autopilot-badge" style="font-size: 0.76rem; font-weight: 700; padding: 3px 10px; border-radius: 99px; background: ${autoOn ? 'rgba(34,197,94,0.22)' : 'rgba(148,163,184,0.25)'}; color: ${autoOn ? '#86efac' : '#cbd5e1'};">
                ${autoOn ? '🟢 Auto-Pilot ON (6h + Live Events)' : '⏸️ Auto-Pilot Paused'}
              </span>
            </div>
            <p style="font-size: 0.86rem; color: #cbd5e1; margin: 0;">
              Automatically researches live web &amp; Goa local data, optimizes Firestore stock specs, drafts incoming WhatsApp replies &amp; prepares Google Business updates.
            </p>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
            <button type="button" id="btn-toggle-autopilot" class="btn" style="background: rgba(255,255,255,0.14); color: #fff; border: 1px solid rgba(255,255,255,0.28); padding: 9px 14px; font-size: 0.82rem;">
              ${autoOn ? '⏸️ Pause Auto' : '▶️ Enable Auto'}
            </button>
            <button type="button" id="btn-toggle-ai-settings" class="btn" style="background: rgba(255,255,255,0.14); color: #fff; border: 1px solid rgba(255,255,255,0.28); padding: 9px 14px; font-size: 0.82rem;">
              ⚙️ Setup
            </button>
            <button type="button" id="btn-run-ai-team" class="btn" style="background: #f39200; color: #fff; font-weight: 700; padding: 10px 18px; border: none; font-size: 0.86rem;">
              ⚡ Run Cycle Now
            </button>
            <button type="button" id="btn-header-ai-post" class="btn" style="background: #10b981; color: #fff; font-weight: 700; padding: 10px 18px; border: none; font-size: 0.86rem;">
              📢 AI Post
            </button>
          </div>
        </div>
      </div>

      <!-- Compact Collapsible Setup Drawer (Hidden automatically once API Key is set) -->
      <div id="ai-settings-drawer" style="display: ${needsSetup ? 'block' : 'none'}; background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px; margin-bottom: 18px;">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; align-items: end;">
          <div>
            <label class="form-label" for="ai-openrouter-key">OpenRouter API Key (Saved locally)</label>
            <input type="password" id="ai-openrouter-key" class="form-control" value="${escapeHtml(savedKey)}" placeholder="sk-or-v1-..." autocomplete="off">
          </div>
          <div>
            <label class="form-label" for="ai-openrouter-model">AI Model</label>
            <select id="ai-openrouter-model" class="form-control">${modelOptsHtml}</select>
          </div>
          <div>
            <label class="form-label" for="conn-custom-urls-text">Competitor URLs (Optional)</label>
            <input type="text" id="conn-custom-urls-text" class="form-control" value="${escapeHtml(cfg.customUrls)}" placeholder="https://www.justdial.com/... (optional)">
          </div>
          <div>
            <label class="form-label" for="gbp-oauth-client-id">Google OAuth Client ID (Optional Direct Sync)</label>
            <input type="text" id="gbp-oauth-client-id" class="form-control" value="${escapeHtml(savedGbpClientId)}" placeholder="xxxx.apps.googleusercontent.com">
          </div>
        </div>
        <div style="display: flex; gap: 10px; margin-top: 12px; align-items: center; flex-wrap: wrap;">
          <button type="button" id="btn-save-ai-settings" class="btn btn-primary" style="padding: 8px 16px; font-size: 0.82rem;">💾 Save &amp; Activate</button>
          <button type="button" id="btn-clear-ai-key" class="btn btn-outline" style="padding: 8px 14px; font-size: 0.82rem; color: #b91c1c;">🗑️ Clear Key</button>
          <span id="ai-key-status-badge" style="font-size: 0.8rem; color: ${savedKey ? '#15803d' : '#b45309'}; font-weight: 600;">
            ${savedKey ? `✅ Connected (${escapeHtml(savedKey.slice(0, 10))}...${escapeHtml(savedKey.slice(-4))})` : '⚠️ Paste key to activate Auto-Pilot'}
          </span>
        </div>
      </div>

      <!-- Dedicated Google Business Live Desk (AI Post + Real Review Auto-Reply) -->
      ${getGoogleBusinessBoxHtml()}

      <!-- Live Autonomous Activity Log -->
      <div id="ai-team-progress" style="display: none; background: #f8fafc; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 12px 16px; margin-bottom: 18px; font-size: 0.84rem; line-height: 1.55; max-height: 170px; overflow-y: auto;"></div>

      <!-- Balanced 2x2 Autonomous Agent Output Cards -->
      <div id="ai-team-results" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 18px;"></div>
    </div>
  `;
}

function renderSourceChips(sources = []) {
  if (!Array.isArray(sources) || sources.length === 0) return '';
  return `
    <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--border);">
      <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
        <span style="font-size: 0.72rem; font-weight: 700; color: var(--text-sub);">🌐 Sources:</span>
        ${sources.slice(0, 4).map((s) => `
          <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" style="font-size: 0.72rem; background: #f1f5f9; color: #0369a1; border: 1px solid #cbd5e1; border-radius: 99px; padding: 2px 9px; text-decoration: none; max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            🔗 ${escapeHtml(s.title || s.url)}
          </a>
        `).join('')}
      </div>
    </div>
  `;
}

function renderTeamReport(report, callbacks = {}) {
  const container = document.getElementById('ai-team-results');
  if (!container || !report) return;

  const { seo, gmb, inventoryAudit, enquiryAudit, timestamp } = report;

  container.innerHTML = `
    <!-- Agent 1 -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap;">
          <h4 style="margin: 0; color: var(--primary);">🔎 Agent 1: SEO, Competitor &amp; GEO</h4>
          <div style="display: flex; gap: 6px; align-items: center;">
            <span style="background: #e0f2fe; color: #0369a1; font-weight: 700; padding: 3px 10px; border-radius: 99px; font-size: 0.8rem;">Score: ${escapeHtml(seo?.scoreOutOf100 ?? '-')}/100</span>
            <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="seo" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
          </div>
        </div>
        <p style="font-size: 0.73rem; color: var(--text-sub); margin-bottom: 10px;">Auto-synced: ${escapeHtml(timestamp)}</p>
        <strong style="font-size: 0.82rem;">✅ Wins:</strong>
        <ul style="margin: 4px 0 10px 18px; font-size: 0.82rem; color: var(--text-muted);">
          ${(seo?.wins || []).map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
        </ul>
        <strong style="font-size: 0.82rem;">⚡ Priority Fixes:</strong>
        <ul style="margin: 4px 0 10px 18px; font-size: 0.82rem; color: var(--text-muted);">
          ${(seo?.priorityFixes || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
        </ul>
        <strong style="font-size: 0.82rem;">🤖 GEO / Competitor Insights:</strong>
        <ul style="margin: 4px 0 0 18px; font-size: 0.82rem; color: var(--text-muted);">
          ${[...(seo?.competitorInsights || []), ...(seo?.geoActions || [])].slice(0, 3).map((g) => `<li>${escapeHtml(g)}</li>`).join('')}
        </ul>
      </div>
      ${renderSourceChips(seo?._sources)}
    </div>

    <!-- Agent 2 -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">📍 Agent 2: Google Business Ready Pack</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="gmb" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">Weekly Google Post:</strong>
            <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-post" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy Post</button>
          </div>
          <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 10px; margin-top: 6px; font-size: 0.81rem; white-space: pre-wrap;"><strong>${escapeHtml(gmb?.weeklyPostTitle || '')}</strong>\n${escapeHtml(gmb?.weeklyPostBody || '')}</div>
        </div>
        <div style="margin-bottom: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">Review Reply &amp; Invite:</strong>
            <div style="display: flex; gap: 6px;">
              <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-review" style="padding: 3px 9px; font-size: 0.74rem;">📋 Reply</button>
              <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-invite" style="padding: 3px 9px; font-size: 0.74rem;">📋 Invite</button>
            </div>
          </div>
          <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 8px; margin-top: 6px; font-size: 0.8rem;">${escapeHtml(gmb?.reviewReply5Star || '')}</div>
        </div>
        <ul style="margin: 6px 0 0 18px; font-size: 0.8rem; color: var(--text-muted);">
          ${(gmb?.qaItems || []).map((q) => `<li><strong>Q:</strong> ${escapeHtml(q.q)}<br><strong>A:</strong> ${escapeHtml(q.a)}</li>`).join('')}
        </ul>
      </div>
      ${renderSourceChips(gmb?._sources)}
    </div>

    <!-- Agent 3 -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">📦 Agent 3: Smart Stock &amp; Pricing</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="inventory" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        <p style="font-size: 0.83rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(inventoryAudit?.summary || '')}</p>
        ${inventoryAudit?.marketComparison ? `
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 10px; font-size: 0.8rem; color: #166534; margin-bottom: 10px;">
            <strong>📊 Market Benchmark:</strong> ${escapeHtml(inventoryAudit.marketComparison)}
          </div>
        ` : ''}
        <strong style="font-size: 0.82rem;">⚠️ Gaps &amp; Upsell Ideas:</strong>
        <ul style="margin: 5px 0 0 18px; font-size: 0.81rem; color: var(--text-muted);">
          ${[...(inventoryAudit?.gaps || []), ...(inventoryAudit?.upsellIdeas || [])].slice(0, 4).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}
        </ul>
      </div>
      ${renderSourceChips(inventoryAudit?._sources)}
    </div>

    <!-- Agent 4 -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">💬 Agent 4: Sales &amp; Enquiry Desk</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="enquiries" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        <p style="font-size: 0.83rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(enquiryAudit?.insight || '')}</p>
        <div style="margin-bottom: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">WhatsApp Script:</strong>
            <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="enq-template" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy</button>
          </div>
          <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 10px; margin-top: 6px; font-size: 0.81rem; white-space: pre-wrap;">${escapeHtml(enquiryAudit?.followUpTemplate || '')}</div>
        </div>
        ${enquiryAudit?.leadCampaignIdea ? `
          <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 8px 10px; font-size: 0.8rem; color: #92400e;">
            <strong>📣 Campaign:</strong> ${escapeHtml(enquiryAudit.leadCampaignIdea)}
          </div>
        ` : ''}
      </div>
      ${renderSourceChips(enquiryAudit?._sources)}
    </div>
  `;

  container.querySelectorAll('.ai-copy-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-copy-target');
      if (target === 'gmb-post') copyText(`${gmb?.weeklyPostTitle || ''}\n\n${gmb?.weeklyPostBody || ''}`, 'Google Post copied!');
      if (target === 'gmb-review') copyText(gmb?.reviewReply5Star || '', 'Review reply copied!');
      if (target === 'gmb-invite') copyText(gmb?.reviewInviteMsg || '', 'Review invite copied!');
      if (target === 'enq-template') copyText(enquiryAudit?.followUpTemplate || '', 'Follow-up template copied!');
    });
  });

  container.querySelectorAll('.btn-rerun-agent').forEach((btn) => {
    btn.addEventListener('click', () => {
      const agentKey = btn.getAttribute('data-agent');
      if (callbacks.onRerunAgent) callbacks.onRerunAgent(agentKey, btn);
    });
  });
}

/** Run full autonomous cycle (Silent auto-fix Firestore specs + Live Web Research + 4 Agents) */
async function executeAutonomousCycle(getStateFn, actions, triggerLabel = 'Manual') {
  if (isCycleRunning || !getSavedApiKey()) return;
  isCycleRunning = true;

  const runBtn = document.getElementById('btn-run-ai-team');
  const logEl = document.getElementById('ai-team-progress');
  if (logEl) logEl.innerHTML = '';
  if (runBtn) {
    runBtn.disabled = true;
    runBtn.innerText = '⏳ Running Auto-Cycle...';
  }

  try {
    appendAutopilotLog(`🚀 Autonomous cycle started (${escapeHtml(triggerLabel)})...`);

    // 1. Silent Firestore spec normalization (e.g. "8" -> "8 GB", "128" -> "128 GB SSD")
    if (actions.onAutoStandardizeInventory) {
      const fixedCount = await actions.onAutoStandardizeInventory(true);
      if (fixedCount > 0) {
        appendAutopilotLog(`✨ <strong>Auto-Fixed ${fixedCount}</strong> product RAM/SSD labels live in Firestore.`);
      }
    }

    // 2. Gather real multi-source web research
    const { inventory, enquiries } = getStateFn();
    const research = await gatherMultiAgentWebResearch(inventory, (msg) => appendAutopilotLog(msg));
    appendAutopilotLog(`📡 Synced <strong>${research.citedUrls.length}</strong> live web sources + <strong>${research.geoPlaces.length}</strong> Goa hubs + <strong>${research.siteData.pageReports.length}</strong> site pages.`);

    // 3. Execute all 4 AI agents
    const activeModel = getSavedModel();
    let seo;
    let gmb;
    let inventoryAudit;
    let enquiryAudit;

    if (isFreeModel(activeModel)) {
      appendAutopilotLog(`🤖 Running 4 specialist agents on <code>${escapeHtml(activeModel)}</code>...`);
      seo = await runSeoGeoAgent(research);
      gmb = await runGmbManagerAgent(inventory, enquiries, research);
      inventoryAudit = await runInventoryAgent(inventory, research);
      enquiryAudit = await runEnquiriesAgent(enquiries, inventory, research);
    } else {
      [seo, gmb, inventoryAudit, enquiryAudit] = await Promise.all([
        runSeoGeoAgent(research),
        runGmbManagerAgent(inventory, enquiries, research),
        runInventoryAgent(inventory, research),
        runEnquiriesAgent(enquiries, inventory, research)
      ]);
    }

    const report = {
      seo,
      gmb,
      inventoryAudit,
      enquiryAudit,
      timestamp: new Date().toLocaleString()
    };
    localStorage.setItem(STORAGE_KEY_REPORT, JSON.stringify(report));
    localStorage.setItem(STORAGE_KEY_LAST_RUN_TS, String(Date.now()));

    renderTeamReport(report, { onRerunAgent: actions._rerunSingle });
    appendAutopilotLog('✅ <strong>Autonomous cycle completed!</strong> Next auto-check scheduled in 6 hours.');
    if (triggerLabel === 'Manual') showToast('🤖 Autonomous cycle complete!');
  } catch (err) {
    appendAutopilotLog(`❌ Cycle error: ${escapeHtml(err.message)}`);
  } finally {
    isCycleRunning = false;
    if (runBtn) {
      runBtn.disabled = false;
      runBtn.innerText = '⚡ Run Cycle Now';
    }
  }
}

/** Start background Auto-Pilot timers on dashboard unlock */
export function startAutonomousLoop(getStateFn, actions = {}) {
  stopAutonomousLoop();
  if (!isAutoPilotEnabled() || !getSavedApiKey()) return;

  const lastTs = Number(localStorage.getItem(STORAGE_KEY_LAST_RUN_TS) || '0');
  const isStale = !lastTs || (Date.now() - lastTs > AUTO_CYCLE_INTERVAL_MS);

  if (isStale) {
    setTimeout(() => {
      if (isAutoPilotEnabled() && getSavedApiKey()) {
        executeAutonomousCycle(getStateFn, actions, 'Auto-Pilot');
      }
    }, 2500);
  }

  autopilotTimerId = setInterval(() => {
    if (isAutoPilotEnabled() && getSavedApiKey()) {
      executeAutonomousCycle(getStateFn, actions, 'Scheduled 6h Auto-Pilot');
    }
  }, AUTO_CYCLE_INTERVAL_MS);
}

export function stopAutonomousLoop() {
  if (autopilotTimerId) {
    clearInterval(autopilotTimerId);
    autopilotTimerId = null;
  }
}

/** Wire clean controls inside AI Team tab */
export function setupAiTeamPanel(getStateFn, actions = {}) {
  const drawer = document.getElementById('ai-settings-drawer');
  const keyInput = document.getElementById('ai-openrouter-key');
  const modelSelect = document.getElementById('ai-openrouter-model');
  const urlsInput = document.getElementById('conn-custom-urls-text');
  const badge = document.getElementById('ai-key-status-badge');
  const autoBadge = document.getElementById('ai-autopilot-badge');
  const autoToggleBtn = document.getElementById('btn-toggle-autopilot');

  let currentReport = null;
  try {
    const cached = localStorage.getItem(STORAGE_KEY_REPORT);
    if (cached) currentReport = JSON.parse(cached);
  } catch { /* ignore */ }

  const handleRerunSingle = async (agentKey, btnEl) => {
    if (!getSavedApiKey()) {
      if (drawer) drawer.style.display = 'block';
      showToast('Add your OpenRouter key first.', 'info');
      return;
    }
    const orig = btnEl.innerText;
    btnEl.disabled = true;
    btnEl.innerText = '⏳...';

    try {
      const { inventory, enquiries } = getStateFn();
      appendAutopilotLog(`🔄 Refreshing <strong>${escapeHtml(agentKey.toUpperCase())}</strong> agent with live web data...`);

      if (agentKey === 'seo') {
        const [siteData, seoSearch, customPages] = await Promise.all([
          collectLiveSiteMetrics(),
          searchLiveWeb('laptop repair in panjim goa second hand laptop', 5),
          fetchConfiguredCustomUrls()
        ]);
        const updated = await runSeoGeoAgent({ siteData, seoSearch, customPages });
        currentReport = { ...(currentReport || {}), seo: updated, timestamp: new Date().toLocaleString() };
      } else if (agentKey === 'gmb') {
        const [gmbSearch, geoPlaces] = await Promise.all([
          searchLiveWeb('computer shop refurbished laptop panaji goa reviews', 4),
          fetchGoaGeoIntelligence()
        ]);
        const updated = await runGmbManagerAgent(inventory, enquiries, { gmbSearch, geoPlaces });
        currentReport = { ...(currentReport || {}), gmb: updated, timestamp: new Date().toLocaleString() };
      } else if (agentKey === 'inventory') {
        const leadModel = inventory[0]?.title || 'Dell Latitude refurbished laptop';
        const [marketPriceSearch, wikiSpecs] = await Promise.all([
          searchLiveWeb(`${leadModel} refurbished price india`, 4),
          fetchWikiHardwareContext([leadModel, inventory[1]?.processor || 'Apple M2'])
        ]);
        const updated = await runInventoryAgent(inventory, { marketPriceSearch, wikiSpecs });
        currentReport = { ...(currentReport || {}), inventoryAudit: updated, timestamp: new Date().toLocaleString() };
      } else if (agentKey === 'enquiries') {
        const repairSearch = await searchLiveWeb('laptop motherboard chip level repair common faults warranty india', 4);
        const updated = await runEnquiriesAgent(enquiries, inventory, { repairSearch });
        currentReport = { ...(currentReport || {}), enquiryAudit: updated, timestamp: new Date().toLocaleString() };
      }

      localStorage.setItem(STORAGE_KEY_REPORT, JSON.stringify(currentReport));
      renderTeamReport(currentReport, { onRerunAgent: handleRerunSingle });
      appendAutopilotLog(`✅ <strong>${escapeHtml(agentKey.toUpperCase())}</strong> updated.`);
      showToast('✅ Agent refreshed!');
    } catch (err) {
      alert('Agent refresh error: ' + err.message);
    } finally {
      btnEl.disabled = false;
      btnEl.innerText = orig;
    }
  };

  actions._rerunSingle = handleRerunSingle;

  document.getElementById('btn-toggle-ai-settings')?.addEventListener('click', () => {
    if (!drawer) return;
    drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
  });

  autoToggleBtn?.addEventListener('click', () => {
    const next = !isAutoPilotEnabled();
    localStorage.setItem(STORAGE_KEY_AUTOPILOT, String(next));
    if (autoBadge) {
      autoBadge.innerText = next ? '🟢 Auto-Pilot ON (6h + Live Events)' : '⏸️ Auto-Pilot Paused';
      autoBadge.style.background = next ? 'rgba(34,197,94,0.22)' : 'rgba(148,163,184,0.25)';
      autoBadge.style.color = next ? '#86efac' : '#cbd5e1';
    }
    autoToggleBtn.innerText = next ? '⏸️ Pause Auto' : '▶️ Enable Auto';
    if (next) {
      startAutonomousLoop(getStateFn, actions);
      showToast('🟢 Auto-Pilot Enabled!');
    } else {
      stopAutonomousLoop();
      showToast('⏸️ Auto-Pilot Paused.', 'info');
    }
  });

  document.getElementById('btn-save-ai-settings')?.addEventListener('click', () => {
    const val = (keyInput?.value || '').trim();
    const modelVal = (modelSelect?.value || 'openrouter/free').trim();
    if (!val) {
      showToast('Paste your OpenRouter key first.', 'info');
      return;
    }
    localStorage.setItem(STORAGE_KEY_API, val);
    localStorage.setItem(STORAGE_KEY_MODEL, modelVal);
    saveConnectorConfig({ customUrls: urlsInput?.value || '' });
    saveGbpClientId(document.getElementById('gbp-oauth-client-id')?.value || '');
    if (badge) {
      badge.style.color = '#15803d';
      badge.innerText = `✅ Connected (${val.slice(0, 10)}...${val.slice(-4)})`;
    }
    if (drawer) drawer.style.display = 'none';
    showToast('✅ Settings saved & Auto-Pilot activated!');
    startAutonomousLoop(getStateFn, actions);
  });

  document.getElementById('btn-clear-ai-key')?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY_API);
    stopAutonomousLoop();
    if (keyInput) keyInput.value = '';
    if (badge) {
      badge.style.color = '#b45309';
      badge.innerText = '⚠️ Key Required';
    }
    showToast('API key cleared.', 'info');
  });

  document.getElementById('btn-run-ai-team')?.addEventListener('click', () => {
    if (!getSavedApiKey()) {
      if (drawer) drawer.style.display = 'block';
      keyInput?.focus();
      showToast('Paste your OpenRouter key in Setup first!', 'info');
      return;
    }
    executeAutonomousCycle(getStateFn, actions, 'Manual');
  });

  setupGoogleBusinessHub({
    callOpenRouterFn: callOpenRouter,
    getInventoryFn: () => (getStateFn()?.inventory || []),
    hasApiKeyFn: () => Boolean(getSavedApiKey()),
    openSetupFn: () => { if (drawer) drawer.style.display = 'block'; }
  });

  if (currentReport) {
    renderTeamReport(currentReport, { onRerunAgent: handleRerunSingle });
  }
}
