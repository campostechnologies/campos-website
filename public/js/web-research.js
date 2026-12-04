/**
 * CAMPOS TECHNOLOGIES - LIVE WEB RESEARCH CONNECTORS
 * Browser-safe CORS web sources for real market, competitor, geo & tech data.
 */

const STORAGE_KEY_CONNECTORS = 'campos_web_connectors_v1';

const DEFAULT_CONNECTOR_CONFIG = {
  enableWebSearch: true,
  enableOsmGeo: true,
  enableWikiSpecs: true,
  enableCustomUrls: true,
  enableOpenRouterOnline: false,
  tavilyApiKey: '',
  customUrls: '',
  researchTopic: ''
};

export const SITE_PAGES_TO_AUDIT = [
  '/',
  '/refurbished-laptops-goa',
  '/second-hand-laptops-panaji',
  '/laptop-repair-panaji',
  '/chip-level-repair-goa',
  '/laptop-rental-goa'
];

export function getConnectorConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONNECTORS);
    if (!raw) return { ...DEFAULT_CONNECTOR_CONFIG };
    return { ...DEFAULT_CONNECTOR_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONNECTOR_CONFIG };
  }
}

export function saveConnectorConfig(partial) {
  const next = { ...getConnectorConfig(), ...partial };
  localStorage.setItem(STORAGE_KEY_CONNECTORS, JSON.stringify(next));
  return next;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** 1. Same-origin live website + sitemap audit */
export async function collectLiveSiteMetrics() {
  const parser = new DOMParser();
  const pageReports = await Promise.all(SITE_PAGES_TO_AUDIT.map(async (path) => {
    try {
      const r = await fetchWithTimeout(path, { cache: 'no-store' }, 9000);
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
    const smRes = await fetchWithTimeout('/sitemap.xml', { cache: 'no-store' }, 7000);
    const smText = await smRes.text();
    sitemapUrls = (smText.match(/<loc>/g) || []).length;
  } catch { /* ignore */ }

  return { pageReports, sitemapUrls };
}

/** Parse DuckDuckGo HTML markdown returned by Jina Reader into structured results */
function parseDdgMarkdown(mdText, maxItems = 6) {
  const results = [];
  const lines = mdText.split('\n');
  const linkRegex = /^##\s+\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/;

  for (let i = 0; i < lines.length && results.length < maxItems; i++) {
    const match = lines[i].match(linkRegex);
    if (!match) continue;
    const title = match[1].trim();
    let url = match[2].trim();
    const uddgMatch = url.match(/[?&]uddg=([^&]+)/);
    if (uddgMatch) {
      try { url = decodeURIComponent(uddgMatch[1]); } catch { /* keep raw */ }
    }
    // Collect next non-empty descriptive lines as snippet
    const snippetLines = [];
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const nextLine = lines[j].trim();
      if (!nextLine || nextLine.startsWith('## ') || nextLine.startsWith('[![')) continue;
      if (!nextLine.startsWith('http') && !nextLine.startsWith('[')) {
        snippetLines.push(nextLine);
      }
    }
    results.push({
      title,
      url,
      snippet: snippetLines.join(' ').slice(0, 260)
    });
  }

  return results;
}

/** 2. Live Web Search (uses Tavily if configured, else free CORS Jina+DuckDuckGo) */
export async function searchLiveWeb(query, maxResults = 5) {
  const cfg = getConnectorConfig();
  if (!cfg.enableWebSearch && !cfg.tavilyApiKey) {
    return { source: 'disabled', query, results: [] };
  }

  // Optional Tavily API if owner provided a key
  if (cfg.tavilyApiKey?.trim()) {
    try {
      const r = await fetchWithTimeout('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: cfg.tavilyApiKey.trim(),
          query,
          search_depth: 'basic',
          max_results: maxResults
        })
      }, 12000);
      if (r.ok) {
        const data = await r.json();
        return {
          source: 'Tavily Live Search',
          query,
          results: (data.results || []).slice(0, maxResults).map((item) => ({
            title: item.title,
            url: item.url,
            snippet: (item.content || '').slice(0, 260)
          }))
        };
      }
    } catch (e) {
      console.warn('Tavily fallback to Jina+DDG:', e.message);
    }
  }

  // Free live web search via Jina Reader + DuckDuckGo HTML (CORS-enabled)
  try {
    const targetUrl = `https://duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const r = await fetchWithTimeout(`https://r.jina.ai/${targetUrl}`, {}, 14000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const md = await r.text();
    const parsed = parseDdgMarkdown(md, maxResults);
    return {
      source: 'Live Web (DuckDuckGo + Jina)',
      query,
      results: parsed,
      rawExcerpt: parsed.length === 0 ? md.slice(0, 1200) : ''
    };
  } catch (err) {
    return { source: 'Live Web Error', query, results: [], error: err.message };
  }
}

/** 3. Read any custom external URL (competitor, supplier, price page) via Jina Reader */
export async function readExternalWebUrl(rawUrl, maxChars = 2400) {
  const cleanUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error(`Invalid URL: ${cleanUrl}`);
  }
  const r = await fetchWithTimeout(`https://r.jina.ai/${cleanUrl}`, {}, 15000);
  if (!r.ok) throw new Error(`Fetch ${cleanUrl} failed (${r.status})`);
  const text = await r.text();
  const titleMatch = text.match(/^Title:\s*(.+)$/m);
  return {
    url: cleanUrl,
    title: titleMatch ? titleMatch[1].trim() : cleanUrl,
    excerpt: text.slice(0, maxChars).trim()
  };
}

/** Fetch all configured custom competitor/target websites in parallel */
export async function fetchConfiguredCustomUrls() {
  const cfg = getConnectorConfig();
  if (!cfg.enableCustomUrls || !cfg.customUrls?.trim()) return [];
  const urls = cfg.customUrls
    .split(/\r?\n|,/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 4);

  if (urls.length === 0) return [];
  const settled = await Promise.allSettled(urls.map((u) => readExternalWebUrl(u, 2000)));
  return settled.map((res, idx) =>
    res.status === 'fulfilled'
      ? res.value
      : { url: urls[idx], title: urls[idx], error: res.reason?.message || 'Blocked/Timeout' }
  );
}

/** 4. Goa Local Geo & Landmark Intelligence via OpenStreetMap Nominatim (CORS *) */
export async function fetchGoaGeoIntelligence() {
  const cfg = getConnectorConfig();
  if (!cfg.enableOsmGeo) return [];

  const queries = [
    'Panaji Goa',
    'Alfran Plaza Panaji Goa',
    'College Panaji Goa',
    'Porvorim Mapusa Margao Goa'
  ];

  const settled = await Promise.allSettled(queries.map(async (q) => {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=3`,
      {},
      9000
    );
    if (!r.ok) return [];
    const data = await r.json();
    return (Array.isArray(data) ? data : []).map((d) => ({
      name: d.display_name,
      type: d.type,
      lat: d.lat,
      lon: d.lon
    }));
  }));

  const places = [];
  settled.forEach((s) => {
    if (s.status === 'fulfilled') places.push(...s.value);
  });
  return places.slice(0, 10);
}

/** 5. Hardware & Laptop Spec Research via Wikipedia MediaWiki API (CORS origin=*) */
export async function fetchWikiHardwareContext(terms = []) {
  const cfg = getConnectorConfig();
  if (!cfg.enableWikiSpecs || terms.length === 0) return [];

  const uniqueTerms = [...new Set(terms.map((t) => String(t || '').trim()).filter(Boolean))].slice(0, 3);
  const settled = await Promise.allSettled(uniqueTerms.map(async (term) => {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=2&origin=*&format=json`;
    const r = await fetchWithTimeout(url, {}, 8000);
    if (!r.ok) return null;
    const data = await r.json();
    const hits = (data?.query?.search || []).map((s) => ({
      title: s.title,
      snippet: String(s.snippet || '').replace(/<[^>]+>/g, ''),
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}`
    }));
    return { term, hits };
  }));

  return settled
    .filter((s) => s.status === 'fulfilled' && s.value && s.value.hits.length > 0)
    .map((s) => s.value);
}

/** Master Research Bundle: gathers real multi-source web data for all 4 agents */
export async function gatherMultiAgentWebResearch(inventory = [], onLog = () => {}) {
  const cfg = getConnectorConfig();
  const focusTopic = cfg.researchTopic?.trim();

  const seoQuery = focusTopic
    ? `${focusTopic} Goa`
    : 'laptop repair in panjim goa second hand laptop';
  const gmbQuery = 'computer shop refurbished laptop panaji goa reviews';
  const leadModel = inventory[0]?.title || 'Dell Latitude refurbished laptop';
  const priceQuery = `${leadModel} refurbished price india`;
  const repairQuery = 'laptop motherboard chip level repair common faults warranty india';

  onLog('🌐 Crawling campostechnologies.com + Live Web Search + OSM Goa + Wikipedia + Custom URLs...');

  const [
    siteData,
    seoSearch,
    gmbSearch,
    marketPriceSearch,
    repairSearch,
    geoPlaces,
    wikiSpecs,
    customPages
  ] = await Promise.all([
    collectLiveSiteMetrics(),
    searchLiveWeb(seoQuery, 5),
    searchLiveWeb(gmbQuery, 4),
    searchLiveWeb(priceQuery, 4),
    searchLiveWeb(repairQuery, 4),
    fetchGoaGeoIntelligence(),
    fetchWikiHardwareContext([leadModel, inventory[1]?.processor || 'Apple M2', 'Chip-level motherboard repair']),
    fetchConfiguredCustomUrls()
  ]);

  const citedUrls = [];
  [seoSearch, gmbSearch, marketPriceSearch, repairSearch].forEach((pack) => {
    (pack.results || []).forEach((r) => citedUrls.push({ title: r.title, url: r.url }));
  });
  customPages.forEach((p) => citedUrls.push({ title: p.title, url: p.url }));
  wikiSpecs.forEach((w) => w.hits.forEach((h) => citedUrls.push({ title: h.title, url: h.url })));

  return {
    siteData,
    seoSearch,
    gmbSearch,
    marketPriceSearch,
    repairSearch,
    geoPlaces,
    wikiSpecs,
    customPages,
    citedUrls: citedUrls.slice(0, 18),
    fetchedAt: new Date().toLocaleTimeString()
  };
}
