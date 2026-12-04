/**
 * CAMPOS TECHNOLOGIES - AUTONOMOUS AI TEAM MODULE (OpenRouter Powered)
 * Key is stored strictly in owner's browser localStorage (never in repo/Firestore).
 */

import { showToast, formatINR } from './app.js?v=20261128b';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const STORAGE_KEY_API = 'campos_openrouter_key';
const STORAGE_KEY_MODEL = 'campos_openrouter_model';
const STORAGE_KEY_REPORT = 'campos_ai_team_last_report';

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

const SITE_PAGES_TO_AUDIT = [
  '/',
  '/refurbished-laptops-goa',
  '/second-hand-laptops-panaji',
  '/laptop-repair-panaji',
  '/chip-level-repair-goa',
  '/laptop-rental-goa'
];

export function getSavedApiKey() {
  return (localStorage.getItem(STORAGE_KEY_API) || '').trim();
}

export function getSavedModel() {
  return (localStorage.getItem(STORAGE_KEY_MODEL) || 'openrouter/free').trim();
}

/** Call OpenRouter Chat Completions API from owner's authenticated browser session */
export async function callOpenRouter(messages, options = {}) {
  const apiKey = (options.apiKey || getSavedApiKey()).trim();
  if (!apiKey) {
    throw new Error('OpenRouter API key missing. Please paste your key in the AI Team tab first.');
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
      temperature: options.temperature ?? 0.4,
      messages
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Auto-fallback to free router if account has $0 paid credits
    if (res.status === 402 && !options._retriedFree && !isFreeModel(model)) {
      const freeModel = 'openrouter/free';
      localStorage.setItem(STORAGE_KEY_MODEL, freeModel);
      const selectEl = document.getElementById('ai-openrouter-model');
      if (selectEl) selectEl.value = freeModel;
      showToast('0 paid credits — switched to Free OpenRouter model!', 'info');
      return callOpenRouter(messages, { ...options, model: freeModel, _retriedFree: true });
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

/** Collect real on-page SEO/GEO signals from same-origin live HTML */
async function collectLiveSiteMetrics() {
  const parser = new DOMParser();
  const pageReports = await Promise.all(SITE_PAGES_TO_AUDIT.map(async (path) => {
    try {
      const r = await fetch(path, { cache: 'no-store' });
      const html = await r.text();
      const doc = parser.parseFromString(html, 'text/html');
      const title = doc.querySelector('title')?.textContent?.trim() || '';
      const metaDesc = doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '';
      const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
      const h1 = doc.querySelector('h1')?.textContent?.trim() || '';
      const schemas = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((el) => {
        try {
          const parsed = JSON.parse(el.textContent);
          return parsed['@type'] || (Array.isArray(parsed['@graph']) ? 'Graph' : 'Schema');
        } catch {
          return 'InvalidJSONLD';
        }
      });
      const wordCount = (doc.body?.textContent || '').trim().split(/\s+/).filter(Boolean).length;
      return { path, status: r.status, title, titleLen: title.length, metaDescLen: metaDesc.length, canonical, h1, schemas, wordCount };
    } catch (e) {
      return { path, status: 'FETCH_ERROR', error: e.message };
    }
  }));

  let sitemapUrls = 0;
  try {
    const smRes = await fetch('/sitemap.xml', { cache: 'no-store' });
    const smText = await smRes.text();
    sitemapUrls = (smText.match(/<loc>/g) || []).length;
  } catch { /* ignore */ }

  return { pageReports, sitemapUrls };
}

/** Agent 1: SEO & GEO Auditor */
async function runSeoGeoAgent(siteData) {
  const prompt = `You are Agent 1 (SEO & GEO Auditor) for ${BUSINESS_CONTEXT.name} (${BUSINESS_CONTEXT.website}).
Address: ${BUSINESS_CONTEXT.address}
Top GSC Queries: ${BUSINESS_CONTEXT.gscTopQueries.join(', ')}
Live Sitemap URL count: ${siteData.sitemapUrls}
Live Pages Crawled:
${JSON.stringify(siteData.pageReports, null, 2)}

Analyze on-page SEO, Structured Data, and GEO (AI Search Engine visibility like ChatGPT Business Hub / Google AI Overviews).
Return ONLY valid JSON:
{
  "scoreOutOf100": 85,
  "wins": ["short bullet 1", "short bullet 2"],
  "priorityFixes": ["concrete fix 1", "concrete fix 2", "concrete fix 3"],
  "geoActions": ["action for ChatGPT/Gemini/Perplexity local citations 1", "action 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  return parseJsonFromModel(raw);
}

/** Agent 2: Google Business Profile (GMB) Growth Manager */
async function runGmbManagerAgent(inventory, enquiries) {
  const stockSummary = inventory.slice(0, 10).map((p) =>
    `${p.title} (${p.processor}, ${p.ram}, ${p.storage}) - ${formatINR(p.price)} [${p.status}]`
  ).join('\n');

  const prompt = `You are Agent 2 (Google Business Profile Manager) for ${BUSINESS_CONTEXT.name}.
Exact NAP: ${BUSINESS_CONTEXT.address} | Phone: ${BUSINESS_CONTEXT.phones}
Live Stock Highlights:
${stockSummary || 'Refurbished Business Laptops & Chip-Level Repair'}
Recent Enquiries Count: ${enquiries.length}

Generate ready-to-publish Google Business Profile content optimized for Panaji & Goa searches ("laptop repair in panjim", "second hand laptop goa", "laptop repair near me").
Return ONLY valid JSON:
{
  "weeklyPostTitle": "catchy short title",
  "weeklyPostBody": "100-150 word GMB Update post with local Panaji landmarks & CTA",
  "reviewReply5Star": "warm thank-you reply mentioning Panaji Alfran Plaza",
  "qaItems": [
    {"q": "common customer question 1", "a": "helpful answer with NAP/warranty"},
    {"q": "common customer question 2", "a": "helpful answer"}
  ],
  "reviewInviteMsg": "short WhatsApp message asking satisfied customers for Google Review"
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  return parseJsonFromModel(raw);
}

/** Agent 3: Inventory & Pricing Copywriter Audit */
async function runInventoryAgent(inventory) {
  const compact = inventory.map((p) => ({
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

  const prompt = `You are Agent 3 (Inventory & Merchandising Lead) for ${BUSINESS_CONTEXT.name}, Goa.
Inspect this live Firestore inventory:
${JSON.stringify(compact, null, 2)}

Return ONLY valid JSON:
{
  "summary": "1-2 sentence stock health summary",
  "gaps": ["specific item missing photos/description/pricing 1", "gap 2"],
  "upsellIdeas": ["bundle or rental offer idea 1", "idea 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  return parseJsonFromModel(raw);
}

/** Agent 4: Customer Enquiry Conversion Strategist */
async function runEnquiriesAgent(enquiries) {
  const recent = enquiries.slice(0, 8).map((e) => ({
    name: e.customerName,
    model: e.laptopModel,
    issue: e.problemDescription,
    status: e.status
  }));

  const prompt = `You are Agent 4 (Sales & Repair Reception Lead) for ${BUSINESS_CONTEXT.name}, Alfran Plaza, Panaji.
Recent enquiries (${enquiries.length} total):
${JSON.stringify(recent, null, 2)}

Suggest quick conversion insights and a generic follow-up script if there are zero or pending enquiries.
Return ONLY valid JSON:
{
  "insight": "1-2 sentence lead trend & response priority",
  "followUpTemplate": "ready WhatsApp template for Panaji walk-in or pickup"
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ]);
  return parseJsonFromModel(raw);
}

/** Public helper for Add/Edit Laptop Form: ✨ AI Auto-Fill specs & description */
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
    btn.innerText = '✨ Generating specs...';
  }

  try {
    const brand = brandEl?.value || 'Laptop';
    const raw = await callOpenRouter([
      { role: 'system', content: 'You fill Indian refurbished commercial laptop listings accurately. Return valid JSON only.' },
      {
        role: 'user',
        content: `Model: "${title}" (Brand: ${brand}) for Campos Technologies, Panaji Goa.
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

    showToast('✨ AI auto-filled laptop specs & SEO description!');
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
        content: `You are Cliffton from Campos Technologies (${BUSINESS_CONTEXT.address}, Phone: ${BUSINESS_CONTEXT.phones}). Write warm, concise WhatsApp replies in plain English/Goa local friendly tone. Never invent fake prices beyond given stock.`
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
  const maskedPreview = savedKey ? `${savedKey.slice(0, 10)}...${savedKey.slice(-4)}` : 'Not configured';

  const modelOptsHtml = MODEL_OPTIONS.map((m) =>
    `<option value="${m.id}" ${m.id === savedModel ? 'selected' : ''}>${m.label}</option>`
  ).join('');

  return `
    <div id="section-ai-team" style="display: none;">
      <div style="background: linear-gradient(135deg, #0c2548 0%, #0e3a6d 100%); color: #fff; border-radius: var(--radius-md); padding: 24px; margin-bottom: 22px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap;">
          <div>
            <h3 style="font-size: 1.35rem; margin-bottom: 6px; color: #fff;">🤖 Autonomous AI Growth Team (OpenRouter)</h3>
            <p style="font-size: 0.9rem; color: #cbd5e1; max-width: 720px; margin: 0;">
              4 specialist AI agents managing SEO &amp; GEO audits, Google Business Profile posts/reviews/Q&amp;A, Firestore product optimization, and Customer Enquiry WhatsApp replies.
            </p>
          </div>
          <button id="btn-run-ai-team" class="btn" style="background: #f39200; color: #fff; font-weight: 700; padding: 12px 22px; border: none;">
            🚀 Run Full Autonomous Team
          </button>
        </div>
        <div style="margin-top: 14px; padding: 10px 14px; background: rgba(255,255,255,0.1); border-radius: 8px; font-size: 0.8rem; color: #e2e8f0;">
          🔒 <strong>Security &amp; Scope:</strong> OpenRouter API key stays strictly inside <code>localStorage</code> on your browser (never uploaded to GitHub/Firestore). Website &amp; Firestore run live; Google Business Profile &amp; ChatGPT Hub items include 1-click Copy buttons to paste directly into Google.
        </div>
      </div>

      <!-- OpenRouter Connection Card -->
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 22px; margin-bottom: 22px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 10px;">
          <h4 style="margin: 0; font-size: 1.05rem; color: var(--text-main);">🔑 OpenRouter API Configuration</h4>
          <span id="ai-key-status-badge" style="font-size: 0.82rem; font-weight: 600; color: ${savedKey ? '#15803d' : '#b45309'};">
            ${savedKey ? `✅ Connected (${escapeHtml(maskedPreview)})` : '⚠️ Key Required'}
          </span>
        </div>
        <div style="display: grid; grid-template-columns: 1.5fr 1fr; gap: 14px; align-items: end;">
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label" for="ai-openrouter-key">OpenRouter API Key (<code>sk-or-v1-...</code>)</label>
            <input type="password" id="ai-openrouter-key" class="form-control" value="${escapeHtml(savedKey)}" placeholder="sk-or-v1-..." autocomplete="off">
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label" for="ai-openrouter-model">AI Model</label>
            <select id="ai-openrouter-model" class="form-control">
              ${modelOptsHtml}
            </select>
          </div>
        </div>
        <div style="display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap;">
          <button type="button" id="btn-save-ai-key" class="btn btn-primary" style="padding: 8px 16px; font-size: 0.85rem;">💾 Save Key Locally</button>
          <button type="button" id="btn-test-ai-key" class="btn btn-outline" style="padding: 8px 16px; font-size: 0.85rem;">⚡ Test Connection</button>
          <button type="button" id="btn-clear-ai-key" class="btn btn-outline" style="padding: 8px 16px; font-size: 0.85rem; color: #b91c1c;">🗑️ Clear Key</button>
        </div>
      </div>

      <!-- Live Agent Execution Progress -->
      <div id="ai-team-progress" style="display: none; background: #f8fafc; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px; margin-bottom: 22px; font-size: 0.88rem;"></div>

      <!-- 4-Agent Workspace Results -->
      <div id="ai-team-results" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px;"></div>
    </div>
  `;
}

function renderTeamReport(report) {
  const container = document.getElementById('ai-team-results');
  if (!container || !report) return;

  const { seo, gmb, inventoryAudit, enquiryAudit, timestamp } = report;

  container.innerHTML = `
    <!-- Agent 1 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <h4 style="margin: 0; color: var(--primary);">🔎 Agent 1: SEO &amp; GEO Auditor</h4>
        <span style="background: #e0f2fe; color: #0369a1; font-weight: 700; padding: 3px 10px; border-radius: 99px; font-size: 0.82rem;">Score: ${escapeHtml(seo?.scoreOutOf100 ?? '-')}/100</span>
      </div>
      <p style="font-size: 0.75rem; color: var(--text-sub); margin-bottom: 10px;">Last run: ${escapeHtml(timestamp)}</p>
      <strong style="font-size: 0.82rem;">✅ Active Wins:</strong>
      <ul style="margin: 6px 0 12px 18px; font-size: 0.84rem; color: var(--text-muted);">
        ${(seo?.wins || []).map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
      </ul>
      <strong style="font-size: 0.82rem;">⚡ Priority Fixes:</strong>
      <ul style="margin: 6px 0 12px 18px; font-size: 0.84rem; color: var(--text-muted);">
        ${(seo?.priorityFixes || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
      </ul>
      <strong style="font-size: 0.82rem;">🤖 GEO / ChatGPT Actions:</strong>
      <ul style="margin: 6px 0 0 18px; font-size: 0.84rem; color: var(--text-muted);">
        ${(seo?.geoActions || []).map((g) => `<li>${escapeHtml(g)}</li>`).join('')}
      </ul>
    </div>

    <!-- Agent 2 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
      <h4 style="margin: 0 0 10px; color: var(--primary);">📍 Agent 2: Google Business Manager</h4>
      <div style="margin-bottom: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="font-size: 0.82rem;">Weekly Google Post:</strong>
          <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-post" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy Post</button>
        </div>
        <div id="ai-gmb-post-box" style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 10px; margin-top: 6px; font-size: 0.83rem; white-space: pre-wrap;"><strong>${escapeHtml(gmb?.weeklyPostTitle || '')}</strong>\n${escapeHtml(gmb?.weeklyPostBody || '')}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="font-size: 0.82rem;">5-Star Review Reply:</strong>
          <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-review" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy</button>
        </div>
        <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 8px; margin-top: 6px; font-size: 0.82rem;">${escapeHtml(gmb?.reviewReply5Star || '')}</div>
      </div>
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="font-size: 0.82rem;">Google Q&amp;A &amp; Review Invite:</strong>
          <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="gmb-invite" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy Invite</button>
        </div>
        <ul style="margin: 6px 0 0 18px; font-size: 0.82rem; color: var(--text-muted);">
          ${(gmb?.qaItems || []).map((q) => `<li><strong>Q:</strong> ${escapeHtml(q.q)}<br><strong>A:</strong> ${escapeHtml(q.a)}</li>`).join('')}
        </ul>
      </div>
    </div>

    <!-- Agent 3 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
      <h4 style="margin: 0 0 10px; color: var(--primary);">📦 Agent 3: Inventory &amp; Merchandising</h4>
      <p style="font-size: 0.84rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(inventoryAudit?.summary || '')}</p>
      <strong style="font-size: 0.82rem;">⚠️ Listing Gaps Found:</strong>
      <ul style="margin: 6px 0 12px 18px; font-size: 0.83rem; color: var(--text-muted);">
        ${(inventoryAudit?.gaps || []).map((g) => `<li>${escapeHtml(g)}</li>`).join('')}
      </ul>
      <strong style="font-size: 0.82rem;">💡 Revenue / Bundle Ideas:</strong>
      <ul style="margin: 6px 0 0 18px; font-size: 0.83rem; color: var(--text-muted);">
        ${(inventoryAudit?.upsellIdeas || []).map((u) => `<li>${escapeHtml(u)}</li>`).join('')}
      </ul>
    </div>

    <!-- Agent 4 Card -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
      <h4 style="margin: 0 0 10px; color: var(--primary);">💬 Agent 4: Customer Enquiry Strategist</h4>
      <p style="font-size: 0.84rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(enquiryAudit?.insight || '')}</p>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <strong style="font-size: 0.82rem;">Follow-Up WhatsApp Script:</strong>
        <button type="button" class="btn btn-outline ai-copy-btn" data-copy-target="enq-template" style="padding: 3px 9px; font-size: 0.74rem;">📋 Copy</button>
      </div>
      <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 6px; padding: 10px; margin-top: 6px; font-size: 0.83rem; white-space: pre-wrap;">${escapeHtml(enquiryAudit?.followUpTemplate || '')}</div>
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
}

/** Wire all interactive controls inside AI Team tab */
export function setupAiTeamPanel(getStateFn) {
  const keyInput = document.getElementById('ai-openrouter-key');
  const modelSelect = document.getElementById('ai-openrouter-model');
  const badge = document.getElementById('ai-key-status-badge');

  document.getElementById('btn-save-ai-key')?.addEventListener('click', () => {
    const val = (keyInput?.value || '').trim();
    const modelVal = (modelSelect?.value || 'openai/gpt-4o-mini').trim();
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
        { apiKey: candidateKey, model: modelVal }
      );
      localStorage.setItem(STORAGE_KEY_API, candidateKey);
      localStorage.setItem(STORAGE_KEY_MODEL, modelVal);
      if (badge) {
        badge.style.color = '#15803d';
        badge.innerText = `✅ Connected (${candidateKey.slice(0, 10)}...${candidateKey.slice(-4)})`;
      }
      showToast(`✅ OpenRouter Active: "${reply}"`);
    } catch (err) {
      alert('OpenRouter test failed: ' + err.message);
    }
  });

  document.getElementById('btn-run-ai-team')?.addEventListener('click', async () => {
    if (!getSavedApiKey()) {
      showToast('Save your OpenRouter API key first!', 'info');
      keyInput?.focus();
      return;
    }

    const runBtn = document.getElementById('btn-run-ai-team');
    const progressEl = document.getElementById('ai-team-progress');
    const setProgress = (msg) => {
      if (progressEl) {
        progressEl.style.display = 'block';
        progressEl.innerHTML += `<div>${msg}</div>`;
      }
    };

    if (progressEl) progressEl.innerHTML = '';
    if (runBtn) {
      runBtn.disabled = true;
      runBtn.innerText = '⏳ AI Team Working...';
    }

    try {
      const { inventory, enquiries } = getStateFn();
      setProgress('🔎 <strong>Agent 1 (SEO &amp; GEO Auditor):</strong> Crawling live Campos Technologies pages &amp; sitemap...');
      const siteData = await collectLiveSiteMetrics();

      const activeModel = getSavedModel();
      let seo;
      let gmb;
      let inventoryAudit;
      let enquiryAudit;

      if (isFreeModel(activeModel)) {
        setProgress(`🆓 Running agents sequentially on free model (<code>${escapeHtml(activeModel)}</code>) to avoid rate limits...`);
        setProgress('⏳ Running Agent 1/4: SEO &amp; GEO Auditor...');
        seo = await runSeoGeoAgent(siteData);
        setProgress('⏳ Running Agent 2/4: Google Business Manager...');
        gmb = await runGmbManagerAgent(inventory, enquiries);
        setProgress('⏳ Running Agent 3/4: Inventory &amp; Merchandising...');
        inventoryAudit = await runInventoryAgent(inventory);
        setProgress('⏳ Running Agent 4/4: Customer Enquiry Strategist...');
        enquiryAudit = await runEnquiriesAgent(enquiries);
      } else {
        setProgress('⚡ Dispatching 4 specialist OpenRouter agents in parallel...');
        [seo, gmb, inventoryAudit, enquiryAudit] = await Promise.all([
          runSeoGeoAgent(siteData),
          runGmbManagerAgent(inventory, enquiries),
          runInventoryAgent(inventory),
          runEnquiriesAgent(enquiries)
        ]);
      }

      const fullReport = {
        seo,
        gmb,
        inventoryAudit,
        enquiryAudit,
        timestamp: new Date().toLocaleString()
      };
      localStorage.setItem(STORAGE_KEY_REPORT, JSON.stringify(fullReport));
      renderTeamReport(fullReport);
      setProgress('✅ <strong>All 4 Autonomous Agents completed!</strong> Review insights &amp; 1-click Copy actions below.');
      showToast('🤖 Autonomous AI Team audit completed!');
    } catch (err) {
      setProgress(`❌ <strong>Error:</strong> ${escapeHtml(err.message)}`);
      alert('AI Team run error: ' + err.message);
    } finally {
      if (runBtn) {
        runBtn.disabled = false;
        runBtn.innerText = '🚀 Run Full Autonomous Team';
      }
    }
  });

  // Restore last report from localStorage if present
  try {
    const cached = localStorage.getItem(STORAGE_KEY_REPORT);
    if (cached) renderTeamReport(JSON.parse(cached));
  } catch { /* ignore */ }
}
