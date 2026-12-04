/**
 * CAMPOS TECHNOLOGIES - LOCAL NODE WEB RESEARCH CLIENT
 * Fetches real site metrics, Live Web Search, OSM Goa Landmarks & Wikipedia specs via local server.
 */

export async function collectLiveSiteMetrics() {
  const r = await fetch('/api/research/site');
  if (!r.ok) throw new Error('Local site audit failed');
  return r.json();
}

export async function searchLiveWeb(query, maxResults = 5) {
  try {
    const r = await fetch(`/api/research/web?q=${encodeURIComponent(query)}&limit=${maxResults}`);
    if (!r.ok) return { source: 'error', query, results: [] };
    return r.json();
  } catch (err) {
    return { source: 'error', query, results: [], error: err.message };
  }
}

export async function readExternalWebUrl(rawUrl) {
  const r = await fetch(`/api/research/url?u=${encodeURIComponent(rawUrl.trim())}`);
  if (!r.ok) throw new Error(`Fetch ${rawUrl} failed`);
  return r.json();
}

export async function fetchConfiguredCustomUrls(customUrlsText = '') {
  if (!customUrlsText?.trim()) return [];
  const urls = customUrlsText
    .split(/\r?\n|,/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 4);

  if (urls.length === 0) return [];
  const settled = await Promise.allSettled(urls.map((u) => readExternalWebUrl(u)));
  return settled.map((res, idx) =>
    res.status === 'fulfilled'
      ? res.value
      : { url: urls[idx], title: urls[idx], error: res.reason?.message || 'Fetch error' }
  );
}

export async function fetchGoaGeoIntelligence() {
  try {
    const r = await fetch('/api/research/geo');
    if (!r.ok) return [];
    const data = await r.json();
    return data.places || [];
  } catch {
    return [];
  }
}

export async function fetchWikiHardwareContext(terms = []) {
  const clean = [...new Set(terms.map((t) => String(t || '').trim()).filter(Boolean))].slice(0, 3);
  if (!clean.length) return [];
  try {
    const r = await fetch(`/api/research/wiki?terms=${encodeURIComponent(clean.join('|'))}`);
    if (!r.ok) return [];
    const data = await r.json();
    return data.specs || [];
  } catch {
    return [];
  }
}

export async function gatherMultiAgentWebResearch(inventory = [], customUrlsText = '', onLog = () => {}) {
  const seoQuery = 'laptop repair in panjim goa second hand laptop';
  const gmbQuery = 'computer shop refurbished laptop panaji goa reviews';
  const leadModel = inventory[0]?.title || 'Dell Latitude refurbished laptop';
  const priceQuery = `${leadModel} refurbished price india`;
  const repairQuery = 'laptop motherboard chip level repair common faults warranty india';

  onLog('🌐 Local Node backend gathering live site metrics, Goa landmarks, Wikipedia specs & live web search...');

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
    fetchConfiguredCustomUrls(customUrlsText)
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
