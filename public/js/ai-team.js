/**
 * CAMPOS TECHNOLOGIES - AUTONOMOUS AI GROWTH TEAM (OpenRouter + Live Web Connectors)
 * Owner API keys & web connector preferences stay strictly inside browser localStorage.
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
} from './web-research.js?v=20261204c';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const STORAGE_KEY_API = 'campos_openrouter_key';
const STORAGE_KEY_MODEL = 'campos_openrouter_model';
const STORAGE_KEY_REPORT = 'campos_ai_team_last_report_v2';

const BUSINESS_CONTEXT = {
  name: 'Campos Technologies',
  website: 'https://campostechnologies.com',
  address: 'F-43, 1st Floor, Alfran Plaza, M.G. Road, opposite Don Bosco High School, Near Municipal Market, Panaji, Goa 403001',
  phones: '+91 91455 11772 / +91 86249 70855',
  services: 'Refurbished Laptops & Tiny PCs, Chip-Level Motherboard Repair, Screen/Battery/Keyboard Replacement, Corporate Laptop Rentals across Goa',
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
  { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini (Paid / Low Cost)' },
  { id: 'openai/gpt-4o', label: 'OpenAI GPT-4o (Paid / High Quality)' },
  { id: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (Paid)' },
  { id: 'anthropic/claude-3.5-sonnet', label: 'Anthropic Claude 3.5 Sonnet (Paid)' },
  { id: 'deepseek/deepseek-chat', label: 'DeepSeek Chat (Paid)' }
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

/** Call OpenRouter Chat Completions API from owner's authenticated browser session */
export async function callOpenRouter(messages, options = {}) {
  const apiKey = (options.apiKey || getSavedApiKey()).trim();
  if (!apiKey) {
    throw new Error('OpenRouter API key missing. Please paste your key in the AI Team tab first.');
  }

  const model = (options.model || getSavedModel()).trim();
  const cfg = getConnectorConfig();
  const payload = {
    model,
    temperature: options.temperature ?? 0.35,
    messages
  };

  // Optional OpenRouter web plugin ONLY if explicitly enabled by owner (billed feature)
  if (cfg.enableOpenRouterOnline && !options.disableOnlinePlugin) {
    payload.plugins = [{ id: 'web', max_results: 4 }];
  }

  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': BUSINESS_CONTEXT.website,
      'X-Title': 'Campos Technologies Admin',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 402 && !options._retriedFree) {
      const freeModel = 'openrouter/free';
      localStorage.setItem(STORAGE_KEY_MODEL, freeModel);
      const selectEl = document.getElementById('ai-openrouter-model');
      if (selectEl) selectEl.value = freeModel;
      if (cfg.enableOpenRouterOnline) {
        saveConnectorConfig({ enableOpenRouterOnline: false });
        const chk = document.getElementById('conn-openrouter-online');
        if (chk) chk.checked = false;
      }
      showToast('0 paid credits — switched to Free OpenRouter model!', 'info');
      return callOpenRouter(messages, {
        ...options,
        model: freeModel,
        disableOnlinePlugin: true,
        _retriedFree: true
      });
    }
    const errMsg = data?.error?.message || `OpenRouter HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response from OpenRouter model.');
  }
  return content.trim();
}

/** Agent 1: Web-Grounded SEO, Competitor & GEO Auditor */
async function runSeoGeoAgent(research) {
  const customSummary = (research.customPages || []).map((p) => ({
    url: p.url,
    title: p.title,
    excerpt: (p.excerpt || p.error || '').slice(0, 900)
  }));

  const prompt = `You are Agent 1 (Senior SEO, Competitor & GEO Strategist) for ${BUSINESS_CONTEXT.name} (${BUSINESS_CONTEXT.website}).
Address: ${BUSINESS_CONTEXT.address}
Top GSC Queries: ${BUSINESS_CONTEXT.gscTopQueries.join(', ')}
Sitemap URLs: ${research.siteData.sitemapUrls}

LIVE SITE AUDIT:
${JSON.stringify(research.siteData.pageReports, null, 2)}

LIVE WEB SERP COMPETITOR RESULTS ("${research.seoSearch?.query || ''}"):
${JSON.stringify(research.seoSearch?.results || [], null, 2)}

CUSTOM COMPETITOR PAGES FETCHED:
${JSON.stringify(customSummary, null, 2)}

Return ONLY valid JSON:
{
  "scoreOutOf100": 85,
  "wins": ["win 1", "win 2"],
  "priorityFixes": ["actionable fix 1", "fix 2", "fix 3"],
  "competitorInsights": ["insight from live SERP/competitor pages 1", "insight 2"],
  "geoActions": ["GEO/AI citation action 1", "action 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'You are a rigorous technical SEO & GEO consultant. Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  const parsed = parseJsonFromModel(raw);
  parsed._sources = [
    ...((research.seoSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }))),
    ...((research.customPages || []).map((p) => ({ title: p.title, url: p.url })))
  ];
  return parsed;
}

/** Agent 2: Web-Grounded Google Business Profile & Hyper-Local Goa Manager */
async function runGmbManagerAgent(inventory, enquiries, research) {
  const stockSummary = inventory.slice(0, 10).map((p) =>
    `${p.title} (${p.processor}, ${p.ram}, ${p.storage}) - ${formatINR(p.price)} [${p.status}]`
  ).join('\n');

  const geoSummary = (research.geoPlaces || []).map((g) => g.name).slice(0, 8);

  const prompt = `You are Agent 2 (Google Business Profile & Hyper-Local Goa Growth Manager) for ${BUSINESS_CONTEXT.name}.
Exact NAP: ${BUSINESS_CONTEXT.address} | Phone: ${BUSINESS_CONTEXT.phones}
Live Stock:
${stockSummary || 'Refurbished Business Laptops & Chip-Level Repair'}
Recent Enquiries Count: ${enquiries.length}

REAL GOA GEO LANDMARKS / AREAS (OpenStreetMap):
${JSON.stringify(geoSummary, null, 2)}

LIVE GOA LOCAL MARKET SEARCH ("${research.gmbSearch?.query || ''}"):
${JSON.stringify(research.gmbSearch?.results || [], null, 2)}

Create local GMB content targeting Panaji, Don Bosco area, Porvorim, Mapusa, Margao & Goa students/offices.
Return ONLY valid JSON:
{
  "weeklyPostTitle": "catchy short title",
  "weeklyPostBody": "110-150 word GMB post referencing real live stock + Panaji landmarks + CTA",
  "reviewReply5Star": "warm thank-you reply mentioning Alfran Plaza, Panaji",
  "qaItems": [
    {"q": "local customer question 1", "a": "accurate answer with NAP/warranty"},
    {"q": "local customer question 2", "a": "accurate answer"}
  ],
  "localTargetAreas": ["Area/Landmark 1", "Area 2", "Area 3"],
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

/** Agent 3: Live Market Pricing, Hardware Wiki & Inventory Merchandiser */
async function runInventoryAgent(inventory, research) {
  const compact = inventory.map((p) => ({
    id: p.id,
    title: p.title,
    brand: p.brand,
    processor: p.processor,
    ram: p.ram,
    storage: p.storage,
    price: p.price,
    mrp: p.mrp,
    status: p.status,
    hasDescription: Boolean(p.description && p.description.length > 20),
    photoCount: Array.isArray(p.images) ? p.images.length : (p.image ? 1 : 0)
  }));

  const prompt = `You are Agent 3 (Inventory & India Refurbished Market Pricing Lead) for ${BUSINESS_CONTEXT.name}, Goa.
LIVE FIRESTORE INVENTORY:
${JSON.stringify(compact, null, 2)}

LIVE INDIA MARKET PRICE WEB RESULTS ("${research.marketPriceSearch?.query || ''}"):
${JSON.stringify(research.marketPriceSearch?.results || [], null, 2)}

WIKIPEDIA HARDWARE CONTEXT:
${JSON.stringify(research.wikiSpecs || [], null, 2)}

Audit catalog depth, price positioning vs India web search, spec formatting issues (e.g. "8" vs "8 GB DDR4"), and revenue bundles.
Return ONLY valid JSON:
{
  "summary": "2-sentence catalog & competitive price positioning summary",
  "gaps": ["specific gap/formatting issue 1", "gap 2", "gap 3"],
  "marketComparison": "1-2 sentence benchmark against India online prices found in web results",
  "upsellIdeas": ["bundle/rental/UPS/accessory upsell 1", "idea 2"]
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

/** Agent 4: Sales Reception, Repair Trend Research & Enquiry Strategist */
async function runEnquiriesAgent(enquiries, inventory, research) {
  const recent = enquiries.slice(0, 8).map((e) => ({
    name: e.customerName,
    model: e.laptopModel,
    issue: e.problemDescription,
    status: e.status
  }));

  const prompt = `You are Agent 4 (Sales & Chip-Level Repair Strategist) for ${BUSINESS_CONTEXT.name}, Alfran Plaza, Panaji.
Recent enquiries (${enquiries.length} total):
${JSON.stringify(recent, null, 2)}
Available Stock Count: ${inventory.filter((p) => p.status === 'available').length}

LIVE WEB REPAIR & MARKET INSIGHTS ("${research.repairSearch?.query || ''}"):
${JSON.stringify(research.repairSearch?.results || [], null, 2)}

Return ONLY valid JSON:
{
  "insight": "2-sentence lead priority & repair/sales demand insight",
  "followUpTemplate": "ready WhatsApp template for Panaji walk-in or pickup/diagnosis",
  "leadCampaignIdea": "high-converting WhatsApp Status / local offer campaign based on web trends"
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  const parsed = parseJsonFromModel(raw);
  parsed._sources = (research.repairSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }));
  return parsed;
}

/** Public helper for Add/Edit Laptop Form: ✨ Web-Grounded AI Auto-Fill */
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
    showToast('Set your OpenRouter API key in the "🤖 AI Team" tab first!', 'info');
    return;
  }

  const btn = document.getElementById('btn-ai-autofill');
  const origText = btn ? btn.innerText : '';
  if (btn) {
    btn.disabled = true;
    btn.innerText = '🌐 Researching specs...';
  }

  try {
    const brand = brandEl?.value || 'Laptop';
    const [webSearch, wikiSpecs] = await Promise.all([
      searchLiveWeb(`${brand} ${title} specifications refurbished price india`, 4),
      fetchWikiHardwareContext([title, brand])
    ]);

    const raw = await callOpenRouter([
      { role: 'system', content: 'You fill Indian refurbished commercial laptop listings using live web research. Return valid JSON only.' },
      {
        role: 'user',
        content: `Model: "${title}" (Brand: ${brand}) for Campos Technologies, Panaji Goa.
LIVE WEB RESEARCH:
${JSON.stringify(webSearch.results || [], null, 2)}
WIKIPEDIA SPECS:
${JSON.stringify(wikiSpecs, null, 2)}

Return JSON with keys:
"processor" (e.g. "Intel Core i5-1235U"),
"ram" (e.g. "16 GB DDR4"),
"storage" (e.g. "512 GB NVMe SSD"),
"display" (e.g. "14.0\\" FHD IPS Anti-Glare"),
"price" (integer INR realistic refurbished Goa price),
"mrp" (integer original MRP),
"description" (2-sentence persuasive listing mentioning Grade-A condition, warranty, Panaji store pickup & free diagnosis).`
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

    showToast('✨ Web-grounded AI filled laptop specs & SEO description!');
  } catch (err) {
    alert('AI Auto-Fill error: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = origText;
    }
  }
}

/** Public helper for Enquiries Table: 🤖 AI Draft WhatsApp Reply */
export async function aiDraftEnquiryReply(enquiry, inventory) {
  if (!getSavedApiKey()) {
    showToast('Set your OpenRouter API key in the "🤖 AI Team" tab first!', 'info');
    return;
  }

  const stockList = inventory
    .filter((p) => p.status === 'available')
    .slice(0, 6)
    .map((p) => `${p.title} (${formatINR(p.price)})`)
    .join(', ');

  try {
    showToast('🤖 Drafting personalized WhatsApp reply...', 'info');
    const draft = await callOpenRouter([
      {
        role: 'system',
        content: `You are Cliffton from Campos Technologies (${BUSINESS_CONTEXT.address}, Phone: ${BUSINESS_CONTEXT.phones}). Write warm, concise WhatsApp replies in plain English/Goa friendly tone. Never invent fake prices beyond given stock.`
      },
      {
        role: 'user',
        content: `Customer Name: ${enquiry.customerName || 'Customer'}
Requested Model / Subject: ${enquiry.laptopModel || 'Laptop / Repair'}
Message / Issue: ${enquiry.problemDescription || 'General enquiry'}
Currently Available Stock: ${stockList || 'Refurbished laptops available'}

Write a helpful 3-4 line WhatsApp reply inviting them to F-43, Alfran Plaza, Panaji (opp. Don Bosco High School) or offering instant WhatsApp/call assistance.`
      }
    ]);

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

/** Render the HTML shell for the AI Team tab inside Admin Dashboard */
export function getAiTeamSectionHtml() {
  const savedKey = getSavedApiKey();
  const savedModel = getSavedModel();
  const cfg = getConnectorConfig();
  const maskedPreview = savedKey ? `${savedKey.slice(0, 10)}...${savedKey.slice(-4)}` : 'Not configured';

  const modelOptsHtml = MODEL_OPTIONS.map((m) =>
    `<option value="${m.id}" ${m.id === savedModel ? 'selected' : ''}>${m.label}</option>`
  ).join('');

  return `
    <div id="section-ai-team" style="display: none;">
      <div style="background: linear-gradient(135deg, #0c2548 0%, #0e3a6d 100%); color: #fff; border-radius: var(--radius-md); padding: 24px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap;">
          <div>
            <h3 style="font-size: 1.35rem; margin-bottom: 6px; color: #fff;">🤖 Autonomous Web-Connected AI Growth Team</h3>
            <p style="font-size: 0.9rem; color: #cbd5e1; max-width: 740px; margin: 0;">
              4 web-grounded OpenRouter agents connected to Live Search, Competitor Websites, OpenStreetMap Goa Hubs, Wikipedia Tech Specs, and live Firestore inventory.
            </p>
          </div>
          <button id="btn-run-ai-team" class="btn" style="background: #f39200; color: #fff; font-weight: 700; padding: 12px 22px; border: none;">
            🚀 Run Full Web Research &amp; Team
          </button>
        </div>
        <div style="margin-top: 14px; padding: 10px 14px; background: rgba(255,255,255,0.1); border-radius: 8px; font-size: 0.8rem; color: #e2e8f0;">
          🔒 <strong>Security &amp; Live Data:</strong> API keys &amp; connector URLs stay strictly in your browser <code>localStorage</code>. Website crawling, Live Web Search, Goa Geo Landmarks, Wikipedia Specs &amp; Firestore updates execute live in real time.
        </div>
      </div>

      <!-- OpenRouter + Web Connectors Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 18px; margin-bottom: 20px;">
        <!-- OpenRouter Connection Card -->
        <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 8px; flex-wrap: wrap;">
            <h4 style="margin: 0; font-size: 1.02rem; color: var(--text-main);">🔑 OpenRouter AI Engine</h4>
            <span id="ai-key-status-badge" style="font-size: 0.8rem; font-weight: 600; color: ${savedKey ? '#15803d' : '#b45309'};">
              ${savedKey ? `✅ Connected (${escapeHtml(maskedPreview)})` : '⚠️ Key Required'}
            </span>
          </div>
          <div class="form-group">
            <label class="form-label" for="ai-openrouter-key">OpenRouter API Key (<code>sk-or-v1-...</code>)</label>
            <input type="password" id="ai-openrouter-key" class="form-control" value="${escapeHtml(savedKey)}" placeholder="sk-or-v1-..." autocomplete="off">
          </div>
          <div class="form-group">
            <label class="form-label" for="ai-openrouter-model">AI Model</label>
            <select id="ai-openrouter-model" class="form-control">
              ${modelOptsHtml}
            </select>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" id="btn-save-ai-key" class="btn btn-primary" style="padding: 8px 14px; font-size: 0.82rem;">💾 Save Key</button>
            <button type="button" id="btn-test-ai-key" class="btn btn-outline" style="padding: 8px 14px; font-size: 0.82rem;">⚡ Test Connection</button>
            <button type="button" id="btn-clear-ai-key" class="btn btn-outline" style="padding: 8px 14px; font-size: 0.82rem; color: #b91c1c;">🗑️ Clear</button>
          </div>
        </div>

        <!-- Multi-Source Web Connectors Card -->
        <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px;">
            <h4 style="margin: 0; font-size: 1.02rem; color: var(--text-main);">🌐 Live Web Research Connectors</h4>
            <button type="button" id="btn-test-web-connectors" class="btn btn-outline" style="padding: 4px 10px; font-size: 0.76rem;">🔎 Test Live Web</button>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.82rem; margin-bottom: 12px;">
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
              <input type="checkbox" id="conn-web-search" ${cfg.enableWebSearch ? 'checked' : ''}> Free Live Web Search
            </label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
              <input type="checkbox" id="conn-osm-geo" ${cfg.enableOsmGeo ? 'checked' : ''}> Goa Geo Landmarks (OSM)
            </label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
              <input type="checkbox" id="conn-wiki-specs" ${cfg.enableWikiSpecs ? 'checked' : ''}> Wikipedia Hardware API
            </label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
              <input type="checkbox" id="conn-custom-urls" ${cfg.enableCustomUrls ? 'checked' : ''}> Target Competitor URLs
            </label>
          </div>
          <div class="form-group" style="margin-bottom: 10px;">
            <label class="form-label" for="conn-custom-urls-text" style="font-size: 0.8rem;">Competitor / Price / Directory URLs to Monitor (1 per line)</label>
            <textarea id="conn-custom-urls-text" class="form-control" rows="2" placeholder="https://www.justdial.com/...&#10;https://competitor-site.com" style="font-size: 0.8rem;">${escapeHtml(cfg.customUrls)}</textarea>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: end;">
            <div>
              <label class="form-label" for="conn-research-topic" style="font-size: 0.78rem;">Custom Research Focus</label>
              <input type="text" id="conn-research-topic" class="form-control" value="${escapeHtml(cfg.researchTopic)}" placeholder="e.g. second hand MacBook price Goa" style="font-size: 0.8rem;">
            </div>
            <div>
              <label class="form-label" for="conn-tavily-key" style="font-size: 0.78rem;">Tavily Search Key (Optional)</label>
              <input type="password" id="conn-tavily-key" class="form-control" value="${escapeHtml(cfg.tavilyApiKey)}" placeholder="tvly-... (optional)" style="font-size: 0.8rem;">
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; gap: 8px; flex-wrap: wrap;">
            <label style="display: flex; align-items: center; gap: 6px; font-size: 0.76rem; color: var(--text-sub); cursor: pointer;">
              <input type="checkbox" id="conn-openrouter-online" ${cfg.enableOpenRouterOnline ? 'checked' : ''}> OpenRouter <code>:online</code> plugin (requires paid credits)
            </label>
            <button type="button" id="btn-save-connectors" class="btn btn-primary" style="padding: 6px 14px; font-size: 0.8rem;">💾 Save Connectors</button>
          </div>
        </div>
      </div>

      <!-- Custom Ask-an-Agent Live Web Research Bar -->
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px; margin-bottom: 20px;">
        <label class="form-label" for="ai-custom-research-input" style="font-size: 0.92rem; margin-bottom: 8px;">💬 Custom Agent Web Research Command (Live Search + Your Inventory)</label>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <input type="text" id="ai-custom-research-input" class="form-control" style="flex: 1; min-width: 240px;" placeholder="e.g. Check India refurbished price for HP EliteBook 840 G8 and write a Panaji offer post">
          <button type="button" id="btn-run-custom-research" class="btn btn-primary" style="padding: 10px 18px; font-size: 0.85rem;">🌐 Research &amp; Answer</button>
        </div>
        <div id="ai-custom-research-output" style="display: none; margin-top: 14px; background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; padding: 14px; font-size: 0.86rem; white-space: pre-wrap;"></div>
      </div>

      <!-- Live Agent Execution Progress -->
      <div id="ai-team-progress" style="display: none; background: #f8fafc; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 14px 16px; margin-bottom: 20px; font-size: 0.85rem; line-height: 1.55;"></div>

      <!-- Balanced 2x2 Desktop Grid for 4 Specialist Agents -->
      <div id="ai-team-results" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 18px;"></div>
    </div>
  `;
}

function renderSourceChips(sources = []) {
  if (!Array.isArray(sources) || sources.length === 0) return '';
  return `
    <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--border);">
      <span style="font-size: 0.74rem; font-weight: 700; color: var(--text-sub); display: block; margin-bottom: 6px;">🌐 Live Web Sources Grounded:</span>
      <div style="display: flex; flex-wrap: wrap; gap: 6px;">
        ${sources.slice(0, 5).map((s) => `
          <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" style="font-size: 0.72rem; background: #f1f5f9; color: #0369a1; border: 1px solid #cbd5e1; border-radius: 99px; padding: 2px 9px; text-decoration: none; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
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
    <!-- Agent 1 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap;">
          <h4 style="margin: 0; color: var(--primary);">🔎 Agent 1: SEO, Competitor &amp; GEO</h4>
          <div style="display: flex; gap: 6px; align-items: center;">
            <span style="background: #e0f2fe; color: #0369a1; font-weight: 700; padding: 3px 10px; border-radius: 99px; font-size: 0.8rem;">Score: ${escapeHtml(seo?.scoreOutOf100 ?? '-')}/100</span>
            <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="seo" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
          </div>
        </div>
        <p style="font-size: 0.74rem; color: var(--text-sub); margin-bottom: 10px;">Last synced: ${escapeHtml(timestamp)}</p>
        <strong style="font-size: 0.82rem;">✅ Active Wins:</strong>
        <ul style="margin: 5px 0 10px 18px; font-size: 0.83rem; color: var(--text-muted);">
          ${(seo?.wins || []).map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
        </ul>
        <strong style="font-size: 0.82rem;">⚡ Priority Technical Fixes:</strong>
        <ul style="margin: 5px 0 10px 18px; font-size: 0.83rem; color: var(--text-muted);">
          ${(seo?.priorityFixes || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
        </ul>
        ${seo?.competitorInsights?.length ? `
          <strong style="font-size: 0.82rem;">🌐 Live Competitor / SERP Insights:</strong>
          <ul style="margin: 5px 0 10px 18px; font-size: 0.83rem; color: var(--text-muted);">
            ${seo.competitorInsights.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
        ` : ''}
        <strong style="font-size: 0.82rem;">🤖 GEO / AI Visibility Actions:</strong>
        <ul style="margin: 5px 0 0 18px; font-size: 0.83rem; color: var(--text-muted);">
          ${(seo?.geoActions || []).map((g) => `<li>${escapeHtml(g)}</li>`).join('')}
        </ul>
      </div>
      ${renderSourceChips(seo?._sources)}
    </div>

    <!-- Agent 2 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">📍 Agent 2: Google Business &amp; Goa Growth</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="gmb" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        ${gmb?.localTargetAreas?.length ? `
          <div style="margin-bottom: 10px; font-size: 0.78rem; color: var(--text-sub);">
            <strong>📍 OSM Hyper-Local Targets:</strong> ${gmb.localTargetAreas.map(escapeHtml).join(' • ')}
          </div>
        ` : ''}
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">Weekly Google Business Post:</strong>
            <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-post" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy Post</button>
          </div>
          <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 10px; margin-top: 6px; font-size: 0.82rem; white-space: pre-wrap;"><strong>${escapeHtml(gmb?.weeklyPostTitle || '')}</strong>\n${escapeHtml(gmb?.weeklyPostBody || '')}</div>
        </div>
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">5-Star Review Reply:</strong>
            <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-review" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy</button>
          </div>
          <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 8px; margin-top: 6px; font-size: 0.81rem;">${escapeHtml(gmb?.reviewReply5Star || '')}</div>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">Google Q&amp;A &amp; Review Invite:</strong>
            <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-invite" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy Invite</button>
          </div>
          <ul style="margin: 6px 0 0 18px; font-size: 0.81rem; color: var(--text-muted);">
            ${(gmb?.qaItems || []).map((q) => `<li><strong>Q:</strong> ${escapeHtml(q.q)}<br><strong>A:</strong> ${escapeHtml(q.a)}</li>`).join('')}
          </ul>
        </div>
      </div>
      ${renderSourceChips(gmb?._sources)}
    </div>

    <!-- Agent 3 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">📦 Agent 3: Inventory &amp; Market Pricing</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="inventory" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        <p style="font-size: 0.84rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(inventoryAudit?.summary || '')}</p>
        ${inventoryAudit?.marketComparison ? `
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 10px; font-size: 0.81rem; color: #166534; margin-bottom: 10px;">
            <strong>📊 Live India Market Benchmark:</strong> ${escapeHtml(inventoryAudit.marketComparison)}
          </div>
        ` : ''}
        <strong style="font-size: 0.82rem;">⚠️ Catalog &amp; Data Gaps:</strong>
        <ul style="margin: 5px 0 10px 18px; font-size: 0.82rem; color: var(--text-muted);">
          ${(inventoryAudit?.gaps || []).map((g) => `<li>${escapeHtml(g)}</li>`).join('')}
        </ul>
        <strong style="font-size: 0.82rem;">💡 Bundle &amp; Upsell Ideas:</strong>
        <ul style="margin: 5px 0 12px 18px; font-size: 0.82rem; color: var(--text-muted);">
          ${(inventoryAudit?.upsellIdeas || []).map((u) => `<li>${escapeHtml(u)}</li>`).join('')}
        </ul>
        ${callbacks.onStandardizeInventory ? `
          <button type="button" id="btn-ai-standardize-stock" class="btn btn-outline" style="padding: 6px 12px; font-size: 0.78rem; border-color: #0284c7; color: #0369a1;">
            ✨ Auto-Standardize RAM/SSD Labels in Firestore
          </button>
        ` : ''}
      </div>
      ${renderSourceChips(inventoryAudit?._sources)}
    </div>

    <!-- Agent 4 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">💬 Agent 4: Sales &amp; Repair Strategist</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="enquiries" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        <p style="font-size: 0.84rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(enquiryAudit?.insight || '')}</p>
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 0.82rem;">Follow-Up WhatsApp Script:</strong>
            <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="enq-template" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy</button>
          </div>
          <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 10px; margin-top: 6px; font-size: 0.82rem; white-space: pre-wrap;">${escapeHtml(enquiryAudit?.followUpTemplate || '')}</div>
        </div>
        ${enquiryAudit?.leadCampaignIdea ? `
          <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 9px 10px; font-size: 0.81rem; color: #92400e;">
            <strong>📣 Local Campaign Idea:</strong> ${escapeHtml(enquiryAudit.leadCampaignIdea)}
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

  document.getElementById('btn-ai-standardize-stock')?.addEventListener('click', () => {
    if (callbacks.onStandardizeInventory) callbacks.onStandardizeInventory();
  });
}

function readConnectorInputs() {
  return {
    enableWebSearch: Boolean(document.getElementById('conn-web-search')?.checked),
    enableOsmGeo: Boolean(document.getElementById('conn-osm-geo')?.checked),
    enableWikiSpecs: Boolean(document.getElementById('conn-wiki-specs')?.checked),
    enableCustomUrls: Boolean(document.getElementById('conn-custom-urls')?.checked),
    enableOpenRouterOnline: Boolean(document.getElementById('conn-openrouter-online')?.checked),
    customUrls: document.getElementById('conn-custom-urls-text')?.value || '',
    researchTopic: document.getElementById('conn-research-topic')?.value || '',
    tavilyApiKey: document.getElementById('conn-tavily-key')?.value || ''
  };
}

/** Wire all interactive controls inside AI Team tab */
export function setupAiTeamPanel(getStateFn, actions = {}) {
  const keyInput = document.getElementById('ai-openrouter-key');
  const modelSelect = document.getElementById('ai-openrouter-model');
  const badge = document.getElementById('ai-key-status-badge');
  const progressEl = document.getElementById('ai-team-progress');

  const setProgress = (msg, reset = false) => {
    if (!progressEl) return;
    progressEl.style.display = 'block';
    if (reset) progressEl.innerHTML = '';
    progressEl.innerHTML += `<div>${msg}</div>`;
  };

  let currentReport = null;
  try {
    const cached = localStorage.getItem(STORAGE_KEY_REPORT);
    if (cached) currentReport = JSON.parse(cached);
  } catch { /* ignore */ }

  const handleRerunSingleAgent = async (agentKey, btnEl) => {
    if (!getSavedApiKey()) {
      showToast('Save your OpenRouter API key first!', 'info');
      return;
    }
    saveConnectorConfig(readConnectorInputs());
    const orig = btnEl.innerText;
    btnEl.disabled = true;
    btnEl.innerText = '⏳...';

    try {
      const { inventory, enquiries } = getStateFn();
      setProgress(`🔄 Re-running <strong>${escapeHtml(agentKey.toUpperCase())}</strong> agent with fresh live web research...`, true);

      if (agentKey === 'seo') {
        const cfg = getConnectorConfig();
        const [siteData, seoSearch, customPages] = await Promise.all([
          collectLiveSiteMetrics(),
          searchLiveWeb(cfg.researchTopic ? `${cfg.researchTopic} Goa` : 'laptop repair in panjim goa second hand laptop', 5),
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
      renderTeamReport(currentReport, {
        onRerunAgent: handleRerunSingleAgent,
        onStandardizeInventory: actions.onStandardizeInventory
      });
      setProgress(`✅ <strong>${escapeHtml(agentKey.toUpperCase())}</strong> updated with live web data!`);
      showToast(`✅ Agent refreshed with live web research!`);
    } catch (err) {
      setProgress(`❌ Error refreshing agent: ${escapeHtml(err.message)}`);
      alert('Agent refresh error: ' + err.message);
    } finally {
      btnEl.disabled = false;
      btnEl.innerText = orig;
    }
  };

  // Key buttons
  document.getElementById('btn-save-ai-key')?.addEventListener('click', () => {
    const val = (keyInput?.value || '').trim();
    const modelVal = (modelSelect?.value || 'openrouter/free').trim();
    if (!val) {
      showToast('Please paste your OpenRouter key first.', 'info');
      return;
    }
    localStorage.setItem(STORAGE_KEY_API, val);
    localStorage.setItem(STORAGE_KEY_MODEL, modelVal);
    if (badge) {
      badge.style.color = '#15803d';
      badge.innerText = `✅ Connected (${val.slice(0, 10)}...${val.slice(-4)})`;
    }
    showToast('OpenRouter key saved securely in browser storage!');
  });

  modelSelect?.addEventListener('change', () => {
    localStorage.setItem(STORAGE_KEY_MODEL, modelSelect.value);
    showToast(`Model set to ${modelSelect.value}`);
  });

  document.getElementById('btn-clear-ai-key')?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY_API);
    if (keyInput) keyInput.value = '';
    if (badge) {
      badge.style.color = '#b45309';
      badge.innerText = '⚠️ Key Required';
    }
    showToast('OpenRouter key cleared from this browser.', 'info');
  });

  document.getElementById('btn-test-ai-key')?.addEventListener('click', async () => {
    const candidateKey = (keyInput?.value || getSavedApiKey()).trim();
    const modelVal = (modelSelect?.value || getSavedModel()).trim();
    if (!candidateKey) {
      showToast('Paste your OpenRouter API key first.', 'info');
      return;
    }
    try {
      showToast('Testing OpenRouter connection...', 'info');
      const reply = await callOpenRouter(
        [{ role: 'user', content: 'Reply with OK in 2 words.' }],
        { apiKey: candidateKey, model: modelVal, disableOnlinePlugin: true }
      );
      localStorage.setItem(STORAGE_KEY_API, candidateKey);
      localStorage.setItem(STORAGE_KEY_MODEL, getSavedModel());
      if (badge) {
        badge.style.color = '#15803d';
        badge.innerText = `✅ Connected (${candidateKey.slice(0, 10)}...${candidateKey.slice(-4)})`;
      }
      showToast(`✅ OpenRouter Active: "${reply}"`);
    } catch (err) {
      alert('OpenRouter test failed: ' + err.message);
    }
  });

  // Web Connectors Save & Test
  document.getElementById('btn-save-connectors')?.addEventListener('click', () => {
    saveConnectorConfig(readConnectorInputs());
    showToast('🌐 Web Research Connectors saved locally!');
  });

  document.getElementById('btn-test-web-connectors')?.addEventListener('click', async () => {
    saveConnectorConfig(readConnectorInputs());
    setProgress('🔎 Testing Live Web Search, OSM Goa Landmarks, Wikipedia Hardware API &amp; Custom URLs...', true);
    try {
      const [searchRes, geoRes, wikiRes, customRes] = await Promise.all([
        searchLiveWeb('refurbished laptop panaji goa', 3),
        fetchGoaGeoIntelligence(),
        fetchWikiHardwareContext(['Dell Latitude']),
        fetchConfiguredCustomUrls()
      ]);
      setProgress(`✅ <strong>Live Web Search (${escapeHtml(searchRes.source)}):</strong> ${searchRes.results.length} results fetched.`);
      setProgress(`✅ <strong>OSM Goa Geo API:</strong> ${geoRes.length} Panaji/Goa locations loaded.`);
      setProgress(`✅ <strong>Wikipedia Spec API:</strong> ${wikiRes.length} spec packs fetched.`);
      if (customRes.length > 0) {
        setProgress(`✅ <strong>Custom URLs:</strong> ${customRes.filter((c) => !c.error).length}/${customRes.length} fetched successfully.`);
      }
      showToast('🌐 Live Web Connectors verified!');
    } catch (err) {
      setProgress(`❌ Web Connector test error: ${escapeHtml(err.message)}`);
    }
  });

  // Custom Ask-Agent Live Web Research Command
  document.getElementById('btn-run-custom-research')?.addEventListener('click', async () => {
    const inputEl = document.getElementById('ai-custom-research-input');
    const outEl = document.getElementById('ai-custom-research-output');
    const question = inputEl?.value?.trim();
    if (!question) {
      showToast('Type a research question or topic first.', 'info');
      return;
    }
    if (!getSavedApiKey()) {
      showToast('Save your OpenRouter API key first!', 'info');
      return;
    }

    const btn = document.getElementById('btn-run-custom-research');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '🌐 Searching Web...';
    if (outEl) {
      outEl.style.display = 'block';
      outEl.innerHTML = '⏳ Fetching live web research + inventory context...';
    }

    try {
      saveConnectorConfig(readConnectorInputs());
      const { inventory } = getStateFn();
      const [webData, customData] = await Promise.all([
        searchLiveWeb(question, 5),
        fetchConfiguredCustomUrls()
      ]);

      const stockBrief = inventory.map((p) => `${p.title} - ${formatINR(p.price)} (${p.processor}, ${p.ram}, ${p.storage})`).join('\n');
      const answer = await callOpenRouter([
        {
          role: 'system',
          content: `You are Campos Technologies' Chief AI Research Strategist (${BUSINESS_CONTEXT.address}, ${BUSINESS_CONTEXT.phones}). Use ONLY verified facts from the live web results and live inventory below.`
        },
        {
          role: 'user',
          content: `TASK: ${question}

CAMPOS LIVE INVENTORY:
${stockBrief}

LIVE WEB SEARCH RESULTS:
${JSON.stringify(webData.results || [], null, 2)}

CUSTOM COMPETITOR PAGES:
${JSON.stringify(customData.map((c) => ({ url: c.url, title: c.title, excerpt: (c.excerpt || '').slice(0, 700) })), null, 2)}

Give a clear, actionable response formatted with bullet points and exact numbers.`
        }
      ]);

      if (outEl) {
        const cited = (webData.results || []).slice(0, 4).map((r) => `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener" style="color:#0369a1; margin-right:10px;">🔗 ${escapeHtml(r.title)}</a>`).join('');
        outEl.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="color:var(--primary);">🧠 Web-Grounded Research Output</strong>
            <button type="button" id="btn-copy-custom-research" class="btn btn-outline" style="padding:3px 10px; font-size:0.74rem;">📋 Copy</button>
          </div>
          <div style="line-height:1.55;">${escapeHtml(answer)}</div>
          ${cited ? `<div style="margin-top:10px; padding-top:8px; border-top:1px dashed var(--border); font-size:0.76rem;"><strong>Sources:</strong> ${cited}</div>` : ''}
        `;
        document.getElementById('btn-copy-custom-research')?.addEventListener('click', () => copyText(answer, 'Research output copied!'));
      }
      showToast('✅ Custom Web Research complete!');
    } catch (err) {
      if (outEl) outEl.innerText = 'Error: ' + err.message;
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });

  // Master Full Team Run
  document.getElementById('btn-run-ai-team')?.addEventListener('click', async () => {
    if (!getSavedApiKey()) {
      showToast('Save your OpenRouter API key first!', 'info');
      keyInput?.focus();
      return;
    }

    saveConnectorConfig(readConnectorInputs());
    const runBtn = document.getElementById('btn-run-ai-team');
    if (runBtn) {
      runBtn.disabled = true;
      runBtn.innerText = '🌐 Researching & Running Team...';
    }

    try {
      const { inventory, enquiries } = getStateFn();
      setProgress('🚀 Initializing Multi-Source Web Research Pipeline...', true);
      const research = await gatherMultiAgentWebResearch(inventory, (msg) => setProgress(msg));

      setProgress(`📡 Fetched <strong>${research.citedUrls.length}</strong> live web sources + <strong>${research.geoPlaces.length}</strong> Goa geo points + <strong>${research.siteData.pageReports.length}</strong> live site pages.`);

      const activeModel = getSavedModel();
      let seo;
      let gmb;
      let inventoryAudit;
      let enquiryAudit;

      if (isFreeModel(activeModel)) {
        setProgress(`🆓 Running 4 agents sequentially on <code>${escapeHtml(activeModel)}</code>...`);
        setProgress('⏳ Agent 1/4: SEO, Competitor &amp; GEO Auditor...');
        seo = await runSeoGeoAgent(research);
        setProgress('⏳ Agent 2/4: Google Business &amp; Goa Growth Manager...');
        gmb = await runGmbManagerAgent(inventory, enquiries, research);
        setProgress('⏳ Agent 3/4: Inventory &amp; Market Pricing Strategist...');
        inventoryAudit = await runInventoryAgent(inventory, research);
        setProgress('⏳ Agent 4/4: Sales &amp; Repair Reception Strategist...');
        enquiryAudit = await runEnquiriesAgent(enquiries, inventory, research);
      } else {
        setProgress('⚡ Dispatching 4 Web-Grounded AI Agents in parallel...');
        [seo, gmb, inventoryAudit, enquiryAudit] = await Promise.all([
          runSeoGeoAgent(research),
          runGmbManagerAgent(inventory, enquiries, research),
          runInventoryAgent(inventory, research),
          runEnquiriesAgent(enquiries, inventory, research)
        ]);
      }

      currentReport = {
        seo,
        gmb,
        inventoryAudit,
        enquiryAudit,
        timestamp: new Date().toLocaleString()
      };
      localStorage.setItem(STORAGE_KEY_REPORT, JSON.stringify(currentReport));
      renderTeamReport(currentReport, {
        onRerunAgent: handleRerunSingleAgent,
        onStandardizeInventory: actions.onStandardizeInventory
      });
      setProgress('✅ <strong>All 4 Web-Connected Agents completed!</strong> Click any 🔗 source link below to inspect live citations.');
      showToast('🤖 Multi-Source Web Research & AI Team complete!');
    } catch (err) {
      setProgress(`❌ <strong>Error:</strong> ${escapeHtml(err.message)}`);
      alert('AI Team run error: ' + err.message);
    } finally {
      if (runBtn) {
        runBtn.disabled = false;
        runBtn.innerText = '🚀 Run Full Web Research & Team';
      }
    }
  });

  if (currentReport) {
    renderTeamReport(currentReport, {
      onRerunAgent: handleRerunSingleAgent,
      onStandardizeInventory: actions.onStandardizeInventory
    });
  }
}
