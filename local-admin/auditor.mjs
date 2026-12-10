/**
 * CAMPOS TECHNOLOGIES - PRO SEO, GEO-AEO, SCHEMA & NETWORK ASSET AUDITOR
 * Deterministic multi-page auditor modeled after SEO + GEO + DevTools Network + GSC workflows.
 */

import fs from 'node:fs';
import path from 'node:path';

const GSC_PRIORITY_QUERIES = [
  'campos technologies',
  'laptop repair in panjim',
  'laptop repair near me',
  'second hand laptop goa',
  'refurbished laptop in goa',
  'laptop rental',
  'chip level motherboard repair',
  'cctv camera repair goa',
  'cctv installation goa',
  'printer repair goa',
  'hp printer repair goa'
];

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getFileSizeKB(publicDir, assetUrl) {
  if (!assetUrl || /^https?:\/\//i.test(assetUrl) || assetUrl.startsWith('data:')) return null;
  const cleanRel = assetUrl.split('?')[0].replace(/^\/+/, '');
  const full = path.join(publicDir, cleanRel);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return -1; // broken local file
  return Math.round((fs.statSync(full).size / 1024) * 10) / 10;
}

export function runFullSiteAudit(publicDir) {
  const htmlFiles = fs.readdirSync(publicDir)
    .filter((f) => f.endsWith('.html') && f !== '404.html')
    .sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));

  // Sitemap & Robots checks
  const sitemapPath = path.join(publicDir, 'sitemap.xml');
  const robotsPath = path.join(publicDir, 'robots.txt');
  const sitemapXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, 'utf8') : '';
  const robotsTxt = fs.existsSync(robotsPath) ? fs.readFileSync(robotsPath, 'utf8') : '';
  const sitemapLocs = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/gi)].map((m) => m[1].trim());

  const allIssues = [];
  const pageResults = [];

  for (const fileName of htmlFiles) {
    const routePath = fileName === 'index.html' ? '/' : `/${fileName.replace(/\.html$/, '')}`;
    const fullPath = path.join(publicDir, fileName);
    const html = fs.readFileSync(fullPath, 'utf8');
    const htmlKB = Math.round((Buffer.byteLength(html, 'utf8') / 1024) * 10) / 10;

    // 1. Technical SEO tags
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim();
    const metaDesc = (html.match(/<meta[^>]+name=(["'])description\1[^>]+content=(["'])(.*?)\2/i)?.[3] || '').trim();
    const canonical = (html.match(/<link[^>]+rel=(["'])canonical\1[^>]+href=(["'])(.*?)\2/i)?.[3] || '').trim();
    const viewport = /<meta[^>]+name=(["'])viewport\1/i.test(html);
    const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1]));
    const h2Count = (html.match(/<h2\b/gi) || []).length;
    const textOnly = stripTags(html);
    const wordCount = textOnly ? textOnly.split(' ').length : 0;

    // 2. Schema JSON-LD validation
    const jsonLdMatches = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    const schemaTypes = [];
    let invalidSchemaCount = 0;
    for (const m of jsonLdMatches) {
      try {
        const parsed = JSON.parse(m[1]);
        if (parsed['@type']) {
          schemaTypes.push(Array.isArray(parsed['@type']) ? parsed['@type'].join('+') : parsed['@type']);
        } else if (Array.isArray(parsed['@graph'])) {
          parsed['@graph'].forEach((g) => g['@type'] && schemaTypes.push(g['@type']));
        }
      } catch {
        invalidSchemaCount++;
      }
    }

    // 3. Images alt & local asset weights (Network-style audit)
    const imgTags = [...html.matchAll(/<img\b([^>]*)>/gi)];
    let missingAltCount = 0;
    let brokenLocalAssets = 0;
    let totalLocalImgKB = 0;

    for (const m of imgTags) {
      const attrs = m[1];
      const altMatch = attrs.match(/\balt=(["'])(.*?)\1/i);
      if (!altMatch || !altMatch[2].trim()) missingAltCount++;
      const srcMatch = attrs.match(/\bsrc=(["'])(.*?)\1/i);
      if (srcMatch) {
        const kb = getFileSizeKB(publicDir, srcMatch[2]);
        if (kb === -1) {
          brokenLocalAssets++;
          allIssues.push({ severity: 'Critical', category: 'Network/Assets', page: routePath, message: `Broken local image: ${srcMatch[2]}` });
        } else if (kb !== null) {
          totalLocalImgKB += kb;
        }
      }
    }

    const cssLinks = [...html.matchAll(/<link[^>]+rel=(["'])stylesheet\1[^>]+href=(["'])(.*?)\2/gi)].map((m) => m[3]);
    const localScripts = [...html.matchAll(/<script[^>]+src=(["'])(.*?)\1/gi)].map((m) => m[2]);
    let cssKB = 0;
    let jsKB = 0;
    for (const href of cssLinks) {
      const kb = getFileSizeKB(publicDir, href);
      if (kb === -1) {
        brokenLocalAssets++;
        allIssues.push({ severity: 'Critical', category: 'Network/Assets', page: routePath, message: `Missing local stylesheet: ${href}` });
      } else if (kb !== null) cssKB += kb;
    }
    for (const src of localScripts) {
      const kb = getFileSizeKB(publicDir, src);
      if (kb === -1) {
        brokenLocalAssets++;
        allIssues.push({ severity: 'Critical', category: 'Network/Assets', page: routePath, message: `Missing local script: ${src}` });
      } else if (kb !== null) jsKB += kb;
    }

    // 4. E-E-A-T & GEO-AEO signals
    const lowerText = textOnly.toLowerCase();
    const hasNap = lowerText.includes('alfran plaza') && (lowerText.includes('91455 11772') || lowerText.includes('86249 70855'));
    const hasFaqOrQa = schemaTypes.includes('FAQPage') || /\?/.test(textOnly);
    const inSitemap = sitemapLocs.some((loc) => loc.endsWith(routePath) || (routePath === '/' && loc === 'https://campostechnologies.com/'));

    // Page-level issue checks
    if (!title) allIssues.push({ severity: 'Critical', category: 'Technical SEO', page: routePath, message: 'Missing <title> tag' });
    else if (title.length > 75) allIssues.push({ severity: 'Warning', category: 'Technical SEO', page: routePath, message: `Title slightly long (${title.length} chars; SERP truncates ~60-65)` });

    if (!metaDesc) allIssues.push({ severity: 'Critical', category: 'Technical SEO', page: routePath, message: 'Missing meta description' });
    else if (metaDesc.length > 175) allIssues.push({ severity: 'Warning', category: 'Technical SEO', page: routePath, message: `Meta description slightly long (${metaDesc.length} chars; ideal 140-160)` });

    if (h1Matches.length === 0) allIssues.push({ severity: 'Critical', category: 'Technical SEO', page: routePath, message: 'Missing H1 heading' });
    else if (h1Matches.length > 1) allIssues.push({ severity: 'Warning', category: 'Technical SEO', page: routePath, message: `Multiple H1 tags (${h1Matches.length})` });

    if (!canonical) allIssues.push({ severity: 'Warning', category: 'Technical SEO', page: routePath, message: 'Missing canonical URL tag' });
    if (invalidSchemaCount > 0) allIssues.push({ severity: 'Critical', category: 'Schema', page: routePath, message: `${invalidSchemaCount} invalid JSON-LD block(s)` });
    if (schemaTypes.length === 0) allIssues.push({ severity: 'Warning', category: 'GEO-AEO', page: routePath, message: 'No JSON-LD Structured Data found (needed for Google Rich Results & AI search)' });
    if (missingAltCount > 0) allIssues.push({ severity: 'Warning', category: 'Accessibility/SEO', page: routePath, message: `${missingAltCount} image(s) missing alt text` });
    if (!hasNap) allIssues.push({ severity: 'Warning', category: 'E-E-A-T', page: routePath, message: 'Alfran Plaza NAP or phone missing in visible page copy' });
    if (!inSitemap) allIssues.push({ severity: 'Warning', category: 'Technical SEO', page: routePath, message: 'Route not listed in sitemap.xml' });

    // Page score calculation (100 max)
    let pageScore = 100;
    if (!title) pageScore -= 20;
    else if (title.length > 75) pageScore -= 4;
    if (!metaDesc) pageScore -= 18;
    else if (metaDesc.length > 175) pageScore -= 4;
    if (h1Matches.length !== 1) pageScore -= 12;
    if (!canonical) pageScore -= 8;
    if (!viewport) pageScore -= 10;
    if (schemaTypes.length === 0) pageScore -= 12;
    if (invalidSchemaCount > 0) pageScore -= 15;
    if (missingAltCount > 0) pageScore -= Math.min(10, missingAltCount * 3);
    if (brokenLocalAssets > 0) pageScore -= 20;
    if (!hasNap) pageScore -= 6;
    if (!inSitemap) pageScore -= 5;
    pageScore = Math.max(20, pageScore);

    pageResults.push({
      path: routePath,
      file: fileName,
      score: pageScore,
      title,
      titleLen: title.length,
      metaDescLen: metaDesc.length,
      h1: h1Matches[0] || '',
      h1Count: h1Matches.length,
      h2Count,
      canonical,
      inSitemap,
      wordCount,
      schemas: schemaTypes,
      hasNap,
      hasFaqOrQa,
      missingAltCount,
      brokenLocalAssets,
      assetsKB: {
        html: htmlKB,
        css: Math.round(cssKB * 10) / 10,
        js: Math.round(jsKB * 10) / 10,
        images: Math.round(totalLocalImgKB * 10) / 10
      }
    });
  }

  // GSC Keyword Coverage Matrix across whole site
  const allSiteCorpus = pageResults.map((p) => `${p.title} ${p.h1}`).join(' ').toLowerCase();
  const keywordCoverage = GSC_PRIORITY_QUERIES.map((kw) => ({
    query: kw,
    inTitleOrH1: allSiteCorpus.includes(kw.toLowerCase()),
    matchingPages: pageResults.filter((p) => `${p.title} ${p.h1}`.toLowerCase().includes(kw.split(' ')[0])).map((p) => p.path)
  }));

  const avgPageScore = pageResults.length
    ? Math.round(pageResults.reduce((s, p) => s + p.score, 0) / pageResults.length)
    : 0;
  const schemaPages = pageResults.filter((p) => p.schemas.length > 0).length;
  const napPages = pageResults.filter((p) => p.hasNap).length;
  const cleanAssetPages = pageResults.filter((p) => p.brokenLocalAssets === 0 && p.missingAltCount === 0).length;

  const scores = {
    overall: avgPageScore,
    technicalSeo: Math.round((pageResults.filter((p) => p.title && p.metaDescLen > 0 && p.canonical && p.h1Count === 1).length / Math.max(1, pageResults.length)) * 100),
    geoAndSchema: Math.round((schemaPages / Math.max(1, pageResults.length)) * 100),
    eeatLocal: Math.round((napPages / Math.max(1, pageResults.length)) * 100),
    assetsAndNetwork: Math.round((cleanAssetPages / Math.max(1, pageResults.length)) * 100)
  };

  return {
    auditedAt: new Date().toLocaleString(),
    totalPages: pageResults.length,
    sitemapUrls: sitemapLocs.length,
    hasRobotsTxt: Boolean(robotsTxt.trim()),
    scores,
    criticalCount: allIssues.filter((i) => i.severity === 'Critical').length,
    warningCount: allIssues.filter((i) => i.severity === 'Warning').length,
    issues: allIssues,
    pages: pageResults,
    keywordCoverage
  };
}
