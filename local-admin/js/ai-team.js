/**
 * CAMPOS TECHNOLOGIES - LOCAL AUTONOMOUS AI OPERATIONS CENTER
 * Uses local Node.js backend (/api/ai/chat, /api/config) — zero secrets in browser or public web.
 */

import { showToast, formatINR } from '/public-js/app.js';
import {
  collectLiveSiteMetrics,
  searchLiveWeb,
  fetchGoaGeoIntelligence,
  fetchWikiHardwareContext,
  fetchConfiguredCustomUrls,
  gatherMultiAgentWebResearch
} from './web-research.js';
import {
  getGoogleBusinessBoxHtml,
  setupGoogleBusinessHub
} from './google-business.js';

const AUTO_CYCLE_INTERVAL_MS = 6 * 60 * 60 * 1000;

let autopilotTimerId = null;
let isCycleRunning = false;
let diskState = { autopilot: true, lastRunTs: 0, lastReport: null, enquiryDrafts: {} };
let serverConfig = {
  hasOpenRouterKey: false,
  openRouterKeyPreview: '',
  openRouterModel: 'openrouter/free',
  customUrls: '',
  hasGoogleOAuth: false,
  googleClientId: '',
  gbpConnected: false,
  gbpLocationPath: ''
};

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
  { id: 'nvidia/nemotron-3.5-lightning:free', label: '🆓 NVIDIA Nemotron 3.5 Lightning (Fast Free)' },
  { id: 'google/gemma-4-31b-it:free', label: '🆓 Google Gemma 4 31B (Free)' },
  { id: 'google/gemma-4-26b-a4b-it:free', label: '🆓 Google Gemma 4 26B (Free)' },
  { id: 'z-ai/glm-5.3:free', label: '🆓 Z.AI GLM 5.3 (Free)' },
  { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini (Paid)' },
  { id: 'openai/gpt-4o', label: 'OpenAI GPT-4o (Paid)' },
  { id: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (Paid)' },
  { id: 'anthropic/claude-3.5-sonnet', label: 'Anthropic Claude 3.5 Sonnet (Paid)' }
];

function isFreeModel(modelId) {
  return modelId === 'openrouter/free' || String(modelId || '').endsWith(':free');
}

export async function refreshServerConfig() {
  try {
    const [cfgRes, stateRes] = await Promise.all([fetch('/api/config'), fetch('/api/state')]);
    if (cfgRes.ok) serverConfig = await cfgRes.json();
    if (stateRes.ok) diskState = await stateRes.json();
  } catch { /* ignore */ }
  return serverConfig;
}

async function persistDiskState(partial) {
  diskState = {
    ...diskState,
    ...partial,
    enquiryDrafts: { ...(diskState.enquiryDrafts || {}), ...(partial.enquiryDrafts || {}) }
  };
  try {
    await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    });
  } catch { /* ignore */ }
}

export function isAutoPilotEnabled() {
  return diskState.autopilot !== false;
}

export function getAutoDraftForEnquiry(enqId) {
  return (diskState.enquiryDrafts && diskState.enquiryDrafts[enqId]) || '';
}

function saveAutoDraftForEnquiry(enqId, text) {
  persistDiskState({ enquiryDrafts: { [enqId]: text } });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copyText(text, label = 'Copied!') {
  navigator.clipboard.writeText(text).then(
    () => showToast(label),
    () => alert(text)
  );
}

function parseJsonFromModel(text) {
  const clean = String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!clean) throw new Error('AI returned an empty response. Please try again.');
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let candidate = fenced ? fenced[1].trim() : clean;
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

/** Local Node OpenRouter Proxy call (.env.local holds key securely on disk) */
export async function callOpenRouter(messages, options = {}) {
  const r = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: options.model || serverConfig.openRouterModel || 'openrouter/free',
      temperature: options.temperature ?? 0.35,
      max_tokens: options.max_tokens || 2400,
      expectJson: Boolean(options.expectJson),
      messages
    })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `AI HTTP ${r.status}`);
  if (data.modelUsed && data.modelUsed !== serverConfig.openRouterModel) {
    serverConfig.openRouterModel = data.modelUsed;
    const sel = document.getElementById('ai-openrouter-model');
    if (sel) sel.value = data.modelUsed;
  }
  return data.content || '';
}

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

LIVE LOCAL HTML AUDIT: ${JSON.stringify(research.siteData.pageReports, null, 2)}
LIVE WEB SERP RESULTS: ${JSON.stringify(research.seoSearch?.results || [], null, 2)}
CUSTOM COMPETITOR SITES: ${JSON.stringify(customSummary, null, 2)}

Return ONLY valid JSON:
{
  "scoreOutOf100": 85,
  "wins": ["win 1", "win 2"],
  "priorityFixes": ["fix 1", "fix 2", "fix 3"],
  "competitorInsights": ["insight 1", "insight 2"],
  "geoActions": ["GEO/ChatGPT action 1", "action 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ], { expectJson: true });
  const parsed = parseJsonFromModel(raw);
  parsed._sources = [
    ...((research.seoSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }))),
    ...((research.customPages || []).map((p) => ({ title: p.title, url: p.url })))
  ];
  return parsed;
}

async function runGmbManagerAgent(inventory, enquiries, research) {
  const stockSummary = inventory.slice(0, 10).map((p) =>
    `${p.title} (${p.processor}, ${p.ram}, ${p.storage}) - ${formatINR(p.price)} [${p.status}]`
  ).join('\n');

  const prompt = `You are Agent 2 (Google Business Profile & Goa Local Manager) for ${BUSINESS_CONTEXT.name}.
Exact NAP: ${BUSINESS_CONTEXT.address} | Phone: ${BUSINESS_CONTEXT.phones}
Live Stock: ${stockSummary || 'Refurbished Laptops & Tiny PCs'}
Enquiries: ${enquiries.length}
Goa Landmarks (OSM): ${JSON.stringify((research.geoPlaces || []).map((g) => g.name).slice(0, 6))}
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
  ], { expectJson: true });
  const parsed = parseJsonFromModel(raw);
  parsed._sources = (research.gmbSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }));
  return parsed;
}

async function runInventoryAgent(inventory, research) {
  const compact = inventory.map((p) => ({
    title: p.title, brand: p.brand, processor: p.processor,
    ram: p.ram, storage: p.storage, price: p.price, mrp: p.mrp, status: p.status
  }));

  const prompt = `You are Agent 3 (Inventory & India Refurbished Pricing Lead) for ${BUSINESS_CONTEXT.name}, Goa.
LIVE STOCK: ${JSON.stringify(compact, null, 2)}
INDIA MARKET WEB RESULTS: ${JSON.stringify(research.marketPriceSearch?.results || [], null, 2)}
WIKIPEDIA SPECS: ${JSON.stringify(research.wikiSpecs || [], null, 2)}

Return ONLY valid JSON:
{
  "summary": "2-sentence catalog & competitive price positioning summary",
  "gaps": ["gap 1", "gap 2"],
  "marketComparison": "1-2 sentence benchmark vs India online prices",
  "upsellIdeas": ["bundle/rental upsell 1", "idea 2"]
}`;

  const raw = await callOpenRouter([
    { role: 'system', content: 'Respond strictly with valid JSON only.' },
    { role: 'user', content: prompt }
  ], { expectJson: true });
  const parsed = parseJsonFromModel(raw);
  parsed._sources = [
    ...((research.marketPriceSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }))),
    ...((research.wikiSpecs || []).flatMap((w) => w.hits).slice(0, 3).map((h) => ({ title: `Wiki: ${h.title}`, url: h.url })))
  ];
  return parsed;
}

async function runEnquiriesAgent(enquiries, inventory, research) {
  const recent = enquiries.slice(0, 8).map((e) => ({
    name: e.customerName, model: e.laptopModel, issue: e.problemDescription, status: e.status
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
  ], { expectJson: true });
  const parsed = parseJsonFromModel(raw);
  parsed._sources = (research.repairSearch?.results || []).slice(0, 4).map((r) => ({ title: r.title, url: r.url }));
  return parsed;
}

async function generateWhatsAppReply(enquiry, inventory) {
  const stockList = inventory
    .filter((p) => p.status === 'available')
    .slice(0, 6)
    .map((p) => `${p.title} (${formatINR(p.price)})`)
    .join(', ');

  return callOpenRouter([
    {
      role: 'system',
      content: `You are Cliffton from Campos Technologies (${BUSINESS_CONTEXT.address}, Phone: ${BUSINESS_CONTEXT.phones}). Write warm, concise WhatsApp replies.`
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

export async function autoProcessNewEnquiry(enquiry, inventory, onReady = () => {}) {
  if (!isAutoPilotEnabled() || !serverConfig.hasOpenRouterKey || !enquiry?.id) return;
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

export async function aiDraftEnquiryReply(enquiry, inventory) {
  if (!serverConfig.hasOpenRouterKey) {
    showToast('Add OPENROUTER_API_KEY in ⚙️ Setup (saved to local .env.local).', 'info');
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
      const rawDigits = String(enquiry.phone || '').replace(/\D/g, '');
      const waDigits = rawDigits.length === 10 ? `91${rawDigits}`
        : (rawDigits.length === 11 && rawDigits.startsWith('0')) ? `91${rawDigits.slice(1)}`
        : rawDigits;
      const updateWaHref = () => {
        waLink.href = `https://wa.me/${waDigits}?text=${encodeURIComponent(textarea.value)}`;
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

export async function aiAutoFillLaptopForm() {
  const rawBox = document.getElementById('ai-raw-product-input');
  const titleEl = document.getElementById('add-title');
  const rawInput = rawBox?.value?.trim() || titleEl?.value?.trim();
  if (!rawInput) {
    showToast('Type product details in the AI box first (e.g. Dell i5 11th 16GB 512GB rs 28500)', 'info');
    (rawBox || titleEl)?.focus();
    return;
  }
  if (!serverConfig.hasOpenRouterKey) {
    showToast('Configure OpenRouter key in Autonomous AI ⚙️ Setup first.', 'info');
    return;
  }

  const btn = document.getElementById('btn-ai-autofill');
  const origText = btn ? btn.innerText : '';
  if (btn) { btn.disabled = true; btn.innerText = '🌐 Filling SEO Form...'; }

  try {
    const firstMeaningful = (rawInput.split(/[\r\n|]+/).map(s => s.trim()).find(s => s.length >= 6) || rawInput).slice(0, 75);
    const cleanSearch = firstMeaningful.replace(/[₹|,:/]+/g, ' ').replace(/\b(rs|inr)\b/gi, '').replace(/\s+/g, ' ').trim();
    const isNonLaptop = /\b(cctv|dvr|nvr|cp\s*plus|hikvision|dahua|printer|epson|canon|brother|dji|osmo|gopro|action\s*cam|camera|projector)\b/i.test(rawInput);
    const searchQuery = isNonLaptop ? `${cleanSearch} price specs india` : `${cleanSearch} laptop specifications refurbished price india`;

    const [webSearch, wikiSpecs] = await Promise.all([
      searchLiveWeb(searchQuery, 3).catch(() => ({ results: [] })),
      fetchWikiHardwareContext([cleanSearch.split(/\s+/).slice(0, 5).join(' ')]).catch(() => [])
    ]);

    const detectBrand = (aiBrand, sourceText) => {
      const text = `${aiBrand || ''} ${sourceText || ''}`.toLowerCase();
      if (/\b(dji|osmo)\b/.test(text)) return 'DJI';
      if (/\b(gopro|hero\s*\d+)\b/.test(text)) return 'GoPro';
      if (/\b(sony|alpha|zv-)\b/.test(text)) return 'Sony';
      if (/\b(cp\s*plus|cpplus|cp-urc|cp-uvc|cp-unc)\b/.test(text)) return 'CP PLUS';
      if (/\b(hikvision|ezviz)\b/.test(text)) return 'Hikvision';
      if (/\b(dahua)\b/.test(text)) return 'Dahua';
      if (/\b(tp-?link|tapo|vigi)\b/.test(text)) return 'TP-Link';
      if (/\b(epson|ecotank)\b/.test(text)) return 'Epson';
      if (/\b(canon|pixma)\b/.test(text)) return 'Canon';
      if (/\b(brother)\b/.test(text)) return 'Brother';
      if (/\b(dell|latitude|optiplex|inspiron|vostro)\b/.test(text)) return 'Dell';
      if (/\b(hp|elitebook|probook|pavilion|laserjet)\b/.test(text)) return 'HP';
      if (/\b(lenovo|thinkpad|ideapad)\b/.test(text)) return 'Lenovo';
      if (/\b(apple|macbook|imac)\b/.test(text)) return 'Apple';
      if (/\b(asus|zenbook|vivobook|rog)\b/.test(text)) return 'Asus';
      if (/\b(acer|aspire|swift|nitro)\b/.test(text)) return 'Acer';
      if (/\b(msi)\b/.test(text)) return 'MSI';
      if (/\b(samsung)\b/.test(text)) return 'Samsung';
      if (/\b(logitech)\b/.test(text)) return 'Logitech';
      return 'Other';
    };

    const detectCategory = (aiCat, sourceText) => {
      const valid = ['Laptops', 'Tiny PCs', 'Desktops', 'Printers', 'CCTV', 'Cameras', 'Accessories'];
      if (valid.includes(aiCat)) return aiCat;
      const t = `${aiCat || ''} ${sourceText || ''}`.toLowerCase();
      if (/\b(cctv|dvr|nvr|dome\s*camera|bullet\s*camera|hikvision|dahua|cp\s*plus|surveillance)\b/.test(t)) return 'CCTV';
      if (/\b(dji|osmo|gopro|action\s*cam|dslr|mirrorless|camera)\b/.test(t)) return 'Cameras';
      if (/\b(tiny|micro|mini pc|optiplex|thinkcentre)\b/.test(t)) return 'Tiny PCs';
      if (/\b(printer|laserjet|ecotank|thermal|barcode|epson|canon|brother)\b/.test(t)) return 'Printers';
      if (/\b(desktop|tower|workstation|all-in-one)\b/.test(t)) return 'Desktops';
      if (/\b(charger|battery|keyboard|mouse|ssd|ram|adapter|bag)\b/.test(t)) return 'Accessories';
      return 'Laptops';
    };

    let parsed = null;
    try {
      const raw = await callOpenRouter([
        {
          role: 'system',
          content: 'You are an expert e-commerce SEO merchandiser for Campos Technologies (Panaji, Goa). Convert raw shopkeeper notes into clean, structured, SEO-friendly product listings. Return valid JSON only.'
        },
        {
          role: 'user',
          content: `RAW PRODUCT DETAILS FROM OWNER:
"${rawInput.slice(0, 1900)}"

LIVE WEB & WIKI REFERENCE:
${JSON.stringify({ web: (webSearch.results || []).slice(0, 2), wiki: (wikiSpecs || []).slice(0, 1) })}

Extract and enhance every field cleanly. Return JSON with exact keys:
- "title": Clean short SEO-optimized Product Title ONLY (max 55 chars, e.g. "DJI Osmo Action 4 4K Action Camera" or "CP PLUS 2.4MP Full HD Dome CCTV Camera" — NEVER put price in title!)
- "category": Exact one of ["Laptops", "Tiny PCs", "Desktops", "Printers", "CCTV", "Cameras", "Accessories"]
- "brand": Exact one of ["Dell", "HP", "Lenovo", "Apple", "Asus", "Acer", "CP PLUS", "Hikvision", "Dahua", "TP-Link", "DJI", "GoPro", "Sony", "Epson", "Canon", "Brother", "MSI", "Samsung", "Logitech", "Other"]
- "processor": Key hardware spec (Laptop: CPU; CCTV: Sensor & Resolution; Cameras: Sensor & Photo spec like "1/1.3-inch CMOS • 10MP RAW/JPEG"; Printer: Type) — NEVER use "N/A" if specs exist!
- "ram": Secondary spec (Laptop: RAM; CCTV: Lens & Night Vision; Cameras: Lens & Stabilization like "155° Wide f/2.8 • RockSteady 3.0+"; Printer: Speed/Functions) — NEVER use "N/A" if specs exist!
- "storage": Third spec (Laptop: SSD; CCTV: Video Output/Channels; Cameras: Max Video like "4K/120fps • 10-bit D-Log M"; Printer: Connectivity) — NEVER use "N/A" if specs exist!
- "display": Fourth spec (Laptop: Display; CCTV: Model & Mount; Cameras: Screens & Mount like "Dual Touchscreens • Magnetic Mount"; Printer: Model & Size) — NEVER use "N/A" if specs exist!
- "price": Integer INR selling price (use exact price in raw details if given, otherwise realistic India market price)
- "mrp": Integer original MRP (typically 1.3x-2x selling price)
- "stockQty": Integer stock count (default 1 unless specified)
- "condition": Clean grade ("Brand New" if new/camera/retail promo, else "Grade A+ Refurbished")
- "warranty": Always "6 Months Replacement Warranty / 1 Month Testing Warranty" unless raw details specify a different warranty
- "description": Persuasive 2-3 sentence Goa/Panaji SEO product description highlighting features & availability at Alfran Plaza, Panaji.`
        }
      ], { expectJson: true });
      parsed = parseJsonFromModel(raw);
    } catch (aiErr) {
      // Smart deterministic local extractor fallback if OpenRouter upstream is temporarily unavailable
      const cat = detectCategory('', rawInput);
      const br = detectBrand('', rawInput);
      const priceMatch = rawInput.match(/(?:rs\.?|₹|inr|price[:\s]*)\s*([0-9][0-9,]{2,6})/i);
      const priceGuess = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : (cat === 'Cameras' ? 24990 : cat === 'CCTV' ? 1450 : 18500);
      const cleanTitle = (firstMeaningful || `${br} ${cat} Hardware`).replace(/^[^\w]+/, '').slice(0, 55);
      parsed = {
        title: cleanTitle,
        category: cat,
        brand: br,
        processor: cat === 'Cameras' ? '1/1.3-inch CMOS Sensor' : (cat === 'CCTV' ? '2.4MP Full HD CMOS' : 'Tested Hardware Spec'),
        ram: cat === 'Cameras' ? '155° Wide Lens • RockSteady EIS' : (cat === 'CCTV' ? '3.6mm Fixed • 30m Smart IR' : 'Standard Config'),
        storage: cat === 'Cameras' ? '4K/120fps • Dual Touchscreens' : (cat === 'CCTV' ? 'CVI / TVI / AHD / CVBS' : 'Tested Storage'),
        display: br !== 'Other' ? `${br} • Waterproof / Compact Build` : 'Compact Build',
        price: priceGuess,
        mrp: Math.round(priceGuess * 1.35),
        stockQty: 1,
        condition: /\b(new|dji|gopro|waterproof)\b/i.test(rawInput) ? 'Brand New' : 'Grade A+ Refurbished',
        warranty: '6 Months Replacement Warranty / 1 Month Testing Warranty',
        description: `${cleanTitle} available at Campos Technologies, Alfran Plaza, Panaji, Goa. Verified and ready for Goa pickup or tracked Pan-India delivery.`
      };
      showToast('AI provider busy — filled locally from your pasted specs! Review price before saving.', 'info');
    }

    const setIf = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null && val !== '') el.value = val;
    };

    setIf('add-title', parsed.title);
    setIf('add-category', detectCategory(parsed.category, rawInput));
    document.getElementById('add-category')?.dispatchEvent(new Event('change'));
    setIf('add-brand', detectBrand(parsed.brand, rawInput));
    setIf('add-processor', parsed.processor);
    setIf('add-ram', parsed.ram);
    setIf('add-storage', parsed.storage);
    setIf('add-display', parsed.display);
    setIf('add-price', parsed.price);
    setIf('add-mrp', parsed.mrp);
    setIf('add-stock-qty', parsed.stockQty || 1);
    setIf('add-condition', parsed.condition);
    setIf('add-warranty', /\bwarranty\b/i.test(rawInput) ? parsed.warranty : '6 Months Replacement Warranty / 1 Month Testing Warranty');
    setIf('add-description', parsed.description);
    showToast('✨ Product title, category, brand & specs auto-filled!');
  } catch (err) {
    alert('AI Auto-Fill error: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = origText; }
  }
}

export function getAiTeamSectionHtml() {
  const autoOn = isAutoPilotEnabled();
  const needsSetup = !serverConfig.hasOpenRouterKey;
  const modelOptsHtml = MODEL_OPTIONS.map((m) =>
    `<option value="${m.id}" ${m.id === serverConfig.openRouterModel ? 'selected' : ''}>${m.label}</option>`
  ).join('');

  return `
    <div id="section-ai-team" style="display: none;">
      <div style="background: linear-gradient(135deg, #0c2548 0%, #0e3a6d 100%); color: #fff; border-radius: var(--radius-md); padding: 22px 24px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div>
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 4px;">
              <h3 style="font-size: 1.32rem; margin: 0; color: #fff;">🤖 Local Autonomous AI Operations</h3>
              <span id="ai-autopilot-badge" style="font-size: 0.76rem; font-weight: 700; padding: 3px 10px; border-radius: 99px; background: ${autoOn ? 'rgba(34,197,94,0.22)' : 'rgba(148,163,184,0.25)'}; color: ${autoOn ? '#86efac' : '#cbd5e1'};">
                ${autoOn ? '🟢 Auto-Pilot ON (Localhost)' : '⏸️ Auto-Pilot Paused'}
              </span>
            </div>
            <p style="font-size: 0.85rem; color: #cbd5e1; margin: 0;">
              Running privately from your PC terminal — keys stay in gitignored <code>local-admin/.env.local</code>, never exposed online.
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

      <div id="ai-settings-drawer" style="display: ${needsSetup ? 'block' : 'none'}; background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px; margin-bottom: 18px;">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; align-items: end;">
          <div>
            <label class="form-label" for="ai-openrouter-key">OpenRouter Key (.env.local)</label>
            <input type="password" id="ai-openrouter-key" class="form-control" placeholder="${serverConfig.hasOpenRouterKey ? escapeHtml(serverConfig.openRouterKeyPreview) : 'sk-or-v1-...'}" autocomplete="off">
          </div>
          <div>
            <label class="form-label" for="ai-openrouter-model">AI Model</label>
            <select id="ai-openrouter-model" class="form-control">${modelOptsHtml}</select>
          </div>
          <div>
            <label class="form-label" for="conn-custom-urls-text">Competitor URLs (Optional)</label>
            <input type="text" id="conn-custom-urls-text" class="form-control" value="${escapeHtml(serverConfig.customUrls)}" placeholder="https://www.justdial.com/...">
          </div>
          <div>
            <label class="form-label" for="gbp-oauth-client-id">Google OAuth Client ID (.env.local)</label>
            <input type="text" id="gbp-oauth-client-id" class="form-control" value="${escapeHtml(serverConfig.googleClientId)}" placeholder="xxxx.apps.googleusercontent.com">
          </div>
        </div>
        <div style="display: flex; gap: 10px; margin-top: 12px; align-items: center; flex-wrap: wrap;">
          <button type="button" id="btn-save-ai-settings" class="btn btn-primary" style="padding: 8px 16px; font-size: 0.82rem;">💾 Save to .env.local</button>
          <span id="ai-key-status-badge" style="font-size: 0.8rem; color: ${serverConfig.hasOpenRouterKey ? '#15803d' : '#b45309'}; font-weight: 600;">
            ${serverConfig.hasOpenRouterKey ? `✅ Local .env.local Active (${escapeHtml(serverConfig.openRouterKeyPreview)})` : '⚠️ Key Required in .env.local'}
          </span>
        </div>
      </div>

      ${getGoogleBusinessBoxHtml(serverConfig)}

      <div id="ai-team-progress" style="display: none; background: #f8fafc; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 12px 16px; margin-bottom: 18px; font-size: 0.84rem; line-height: 1.55; max-height: 170px; overflow-y: auto;"></div>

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
        <ul style="margin: 4px 0 10px 18px; font-size: 0.82rem; color: var(--text-muted);">${(seo?.wins || []).map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
        <strong style="font-size: 0.82rem;">⚡ Priority Fixes:</strong>
        <ul style="margin: 4px 0 10px 18px; font-size: 0.82rem; color: var(--text-muted);">${(seo?.priorityFixes || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
        <strong style="font-size: 0.82rem;">🤖 GEO / Competitor Insights:</strong>
        <ul style="margin: 4px 0 0 18px; font-size: 0.82rem; color: var(--text-muted);">${[...(seo?.competitorInsights || []), ...(seo?.geoActions || [])].slice(0, 3).map((g) => `<li>${escapeHtml(g)}</li>`).join('')}</ul>
      </div>
      ${renderSourceChips(seo?._sources)}
    </div>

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
        <ul style="margin: 6px 0 0 18px; font-size: 0.8rem; color: var(--text-muted);">${(gmb?.qaItems || []).map((q) => `<li><strong>Q:</strong> ${escapeHtml(q.q)}<br><strong>A:</strong> ${escapeHtml(q.a)}</li>`).join('')}</ul>
      </div>
      ${renderSourceChips(gmb?._sources)}
    </div>

    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
          <h4 style="margin: 0; color: var(--primary);">📦 Agent 3: Smart Stock &amp; Pricing</h4>
          <button type="button" class="btn btn-outline btn-rerun-agent" data-agent="inventory" style="padding: 3px 9px; font-size: 0.74rem;">🔄 Re-run</button>
        </div>
        <p style="font-size: 0.83rem; color: var(--text-main); margin-bottom: 10px;">${escapeHtml(inventoryAudit?.summary || '')}</p>
        ${inventoryAudit?.marketComparison ? `<div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 10px; font-size: 0.8rem; color: #166534; margin-bottom: 10px;"><strong>📊 Market Benchmark:</strong> ${escapeHtml(inventoryAudit.marketComparison)}</div>` : ''}
        <strong style="font-size: 0.82rem;">⚠️ Gaps &amp; Upsells:</strong>
        <ul style="margin: 5px 0 0 18px; font-size: 0.81rem; color: var(--text-muted);">${[...(inventoryAudit?.gaps || []), ...(inventoryAudit?.upsellIdeas || [])].slice(0, 4).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
      </div>
      ${renderSourceChips(inventoryAudit?._sources)}
    </div>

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
        ${enquiryAudit?.leadCampaignIdea ? `<div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 8px 10px; font-size: 0.8rem; color: #92400e;"><strong>📣 Campaign:</strong> ${escapeHtml(enquiryAudit.leadCampaignIdea)}</div>` : ''}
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

async function executeAutonomousCycle(getStateFn, actions, triggerLabel = 'Manual') {
  if (isCycleRunning || !serverConfig.hasOpenRouterKey) return;
  isCycleRunning = true;

  const runBtn = document.getElementById('btn-run-ai-team');
  const logEl = document.getElementById('ai-team-progress');
  if (logEl) logEl.innerHTML = '';
  if (runBtn) { runBtn.disabled = true; runBtn.innerText = '⏳ Running Auto-Cycle...'; }

  try {
    appendAutopilotLog(`🚀 Local autonomous cycle started (${escapeHtml(triggerLabel)})...`);

    if (actions.onAutoStandardizeInventory) {
      const fixedCount = await actions.onAutoStandardizeInventory(true);
      if (fixedCount > 0) appendAutopilotLog(`✨ <strong>Auto-Fixed ${fixedCount}</strong> product RAM/SSD labels in Firestore.`);
    }

    const { inventory, enquiries } = getStateFn();
    const research = await gatherMultiAgentWebResearch(inventory, serverConfig.customUrls, (msg) => appendAutopilotLog(msg));
    appendAutopilotLog(`📡 Synced <strong>${research.citedUrls.length}</strong> live web sources + <strong>${research.geoPlaces.length}</strong> Goa hubs + <strong>${research.siteData.pageReports.length}</strong> local HTML pages.`);

    const activeModel = serverConfig.openRouterModel || 'openrouter/free';
    let seo, gmb, inventoryAudit, enquiryAudit;

    if (isFreeModel(activeModel)) {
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

    const report = { seo, gmb, inventoryAudit, enquiryAudit, timestamp: new Date().toLocaleString() };
    await persistDiskState({ lastReport: report, lastRunTs: Date.now() });

    renderTeamReport(report, { onRerunAgent: actions._rerunSingle });
    appendAutopilotLog('✅ <strong>Cycle completed!</strong> Next auto-check scheduled in 6 hours.');
    if (triggerLabel === 'Manual') showToast('🤖 Local Autonomous cycle complete!');
  } catch (err) {
    appendAutopilotLog(`❌ Cycle error: ${escapeHtml(err.message)}`);
  } finally {
    isCycleRunning = false;
    if (runBtn) { runBtn.disabled = false; runBtn.innerText = '⚡ Run Cycle Now'; }
  }
}

export function startAutonomousLoop(getStateFn, actions = {}) {
  stopAutonomousLoop();
  if (!isAutoPilotEnabled() || !serverConfig.hasOpenRouterKey) return;

  const lastTs = Number(diskState.lastRunTs || 0);
  const isStale = !lastTs || (Date.now() - lastTs > AUTO_CYCLE_INTERVAL_MS);

  if (isStale) {
    setTimeout(() => {
      if (isAutoPilotEnabled() && serverConfig.hasOpenRouterKey) {
        executeAutonomousCycle(getStateFn, actions, 'Auto-Pilot');
      }
    }, 2500);
  }

  autopilotTimerId = setInterval(() => {
    if (isAutoPilotEnabled() && serverConfig.hasOpenRouterKey) {
      executeAutonomousCycle(getStateFn, actions, 'Scheduled 6h Auto-Pilot');
    }
  }, AUTO_CYCLE_INTERVAL_MS);
}

export function stopAutonomousLoop() {
  if (autopilotTimerId) { clearInterval(autopilotTimerId); autopilotTimerId = null; }
}

export function setupAiTeamPanel(getStateFn, actions = {}) {
  const drawer = document.getElementById('ai-settings-drawer');
  const keyInput = document.getElementById('ai-openrouter-key');
  const modelSelect = document.getElementById('ai-openrouter-model');
  const urlsInput = document.getElementById('conn-custom-urls-text');
  const gbpIdInput = document.getElementById('gbp-oauth-client-id');
  const badge = document.getElementById('ai-key-status-badge');
  const autoBadge = document.getElementById('ai-autopilot-badge');
  const autoToggleBtn = document.getElementById('btn-toggle-autopilot');

  let currentReport = diskState.lastReport || null;

  const handleRerunSingle = async (agentKey, btnEl) => {
    if (!serverConfig.hasOpenRouterKey) {
      if (drawer) drawer.style.display = 'block';
      return showToast('Add OpenRouter key in Setup first.', 'info');
    }
    const orig = btnEl.innerText;
    btnEl.disabled = true;
    btnEl.innerText = '⏳...';
    try {
      const { inventory, enquiries } = getStateFn();
      appendAutopilotLog(`🔄 Refreshing <strong>${escapeHtml(agentKey.toUpperCase())}</strong>...`);

      if (agentKey === 'seo') {
        const [siteData, seoSearch, customPages] = await Promise.all([
          collectLiveSiteMetrics(),
          searchLiveWeb('laptop repair in panjim goa second hand laptop', 5),
          fetchConfiguredCustomUrls(serverConfig.customUrls)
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

      await persistDiskState({ lastReport: currentReport });
      renderTeamReport(currentReport, { onRerunAgent: handleRerunSingle });
      showToast('✅ Agent refreshed!');
    } catch (err) {
      alert('Agent error: ' + err.message);
    } finally {
      btnEl.disabled = false;
      btnEl.innerText = orig;
    }
  };

  actions._rerunSingle = handleRerunSingle;

  document.getElementById('btn-toggle-ai-settings')?.addEventListener('click', () => {
    if (drawer) drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
  });

  autoToggleBtn?.addEventListener('click', () => {
    const next = !isAutoPilotEnabled();
    persistDiskState({ autopilot: next });
    if (autoBadge) {
      autoBadge.innerText = next ? '🟢 Auto-Pilot ON (Localhost)' : '⏸️ Auto-Pilot Paused';
      autoBadge.style.background = next ? 'rgba(34,197,94,0.22)' : 'rgba(148,163,184,0.25)';
      autoBadge.style.color = next ? '#86efac' : '#cbd5e1';
    }
    autoToggleBtn.innerText = next ? '⏸️ Pause Auto' : '▶️ Enable Auto';
    if (next) { startAutonomousLoop(getStateFn, actions); showToast('🟢 Auto-Pilot Enabled!'); }
    else { stopAutonomousLoop(); showToast('⏸️ Auto-Pilot Paused.', 'info'); }
  });

  document.getElementById('btn-save-ai-settings')?.addEventListener('click', async () => {
    const payload = {
      openRouterModel: modelSelect?.value || 'openrouter/free',
      customUrls: urlsInput?.value || '',
      googleClientId: gbpIdInput?.value || ''
    };
    if (keyInput?.value?.trim()) payload.openRouterApiKey = keyInput.value.trim();

    await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    await refreshServerConfig();
    if (badge && serverConfig.hasOpenRouterKey) {
      badge.style.color = '#15803d';
      badge.innerText = `✅ Local .env.local Active (${serverConfig.openRouterKeyPreview})`;
    }
    if (drawer) drawer.style.display = 'none';
    showToast('✅ Saved safely to local-admin/.env.local!');
    startAutonomousLoop(getStateFn, actions);
  });

  document.getElementById('btn-run-ai-team')?.addEventListener('click', () => {
    if (!serverConfig.hasOpenRouterKey) {
      if (drawer) drawer.style.display = 'block';
      return showToast('Add OPENROUTER_API_KEY in Setup first!', 'info');
    }
    executeAutonomousCycle(getStateFn, actions, 'Manual');
  });

  setupGoogleBusinessHub({
    callAiFn: callOpenRouter,
    getInventoryFn: () => (getStateFn()?.inventory || [])
  });

  if (currentReport) {
    renderTeamReport(currentReport, { onRerunAgent: handleRerunSingle });
  }
}
