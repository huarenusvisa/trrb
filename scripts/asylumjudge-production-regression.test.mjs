import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const OUT = '.netlify/asylumjudge-bundle/public';
const locales = ['en', 'es', 'fr', 'pt-br', 'hi', 'zh-hant', 'ru', 'ar', 'tr'];
const read = (path) => readFileSync(join(OUT, path), 'utf8');

assert.ok(existsSync(join(OUT, 'index.html')), 'Chinese root homepage must exist');
for (const locale of locales) {
  assert.ok(existsSync(join(OUT, locale, 'index.html')), `/${locale}/ must have a generated index.html`);
  assert.ok(existsSync(join(OUT, locale, 'judge-backgrounds', 'index.html')), `/${locale}/judge-backgrounds/ must exist`);
}

const zhKeyword = read('asylum-judge-approval-rate/index.html');
const enKeyword = read('en/asylum-judge-rating/index.html');
assert.match(zhKeyword, /<h1>美国庇护法官通过率查询<\/h1>/, 'Chinese keyword landing page must target 庇护法官通过率');
assert.match(zhKeyword, /data-indexing-guide="approval-rates"/, 'Chinese approval-rate page must have substantive, crawlable methodology guidance');
assert.match(enKeyword, /data-indexing-guide="approval-rates"/, 'English asylum-judge rating page must explain methodology and interpretation');
assert.match(zhKeyword, /href="\/states\/new-york\/"/, 'Chinese guide must link directly to a real state data page');
assert.match(enKeyword, /href="\/en\/states\/california\/"/, 'English guide must link directly to localized state data');
assert.match(zhKeyword, /href="\/uscis-asylum-data\/"/, 'Chinese guide must explain and link to distinct USCIS data');
assert.match(enKeyword, /href="\/methodology\/"/, 'English guide must link to data methodology');
const eoirCaseGuide = read('eoir-case-status/index.html');
assert.match(eoirCaseGuide, /data-indexing-guide="eoir-case-status"/, 'EOIR case-status page must contain official-lookup usage guidance');
assert.match(eoirCaseGuide, /href="\/courts\/"/, 'EOIR case-status page must link to the immigration court directory');

assert.match(zhKeyword, /canonical" href="https:\/\/asylumjudge\.com\/asylum-judge-approval-rate\//, 'Chinese keyword page canonical must be stable');
assert.match(enKeyword, /<h1>Asylum Judge Rating and Approval Rate Lookup<\/h1>/, 'English keyword landing page must target asylum judge rating');
assert.match(enKeyword, /canonical" href="https:\/\/asylumjudge\.com\/en\/asylum-judge-rating\//, 'English keyword page canonical must be stable');
assert.match(enKeyword, /FAQPage/, 'English keyword page must contain explanatory FAQ schema');
assert.match(zhKeyword, /FAQPage/, 'Chinese keyword page must contain explanatory FAQ schema');

const rootHome = read('index.html');
const enHome = read('en/index.html');
for (const [label, home, target] of [
  ['zh', rootHome, '/asylum-judge-approval-rate/'],
  ['en', enHome, '/en/asylum-judge-rating/']
]) {
  assert.equal((home.match(/data-home-discovery="true"/g) || []).length, 1, label + ' home must expose one discovery section');
  assert.ok(home.indexOf('data-home-discovery="true"') < home.indexOf('<section id="all-judges"'), label + ' home links must appear before large judge directory');
  assert.ok(home.includes('href="' + target + '"'), label + ' home must link to its canonical approval-rate guide');
}
assert.match(rootHome, /href="\/eoir-case-status\/"/, 'Chinese homepage must expose the official hearing lookup guide');
assert.match(enHome, /href="\/en\/eoir-case-status\/"/, 'English homepage must expose the official hearing lookup guide');

const runtimeNavigation = readFileSync('asylumjudge/domain-brand.js', 'utf8');
const uscisClient = readFileSync('asylumjudge/uscis-data.js', 'utf8');
const uscisPageSource = readFileSync('asylumjudge/uscis-data.html', 'utf8');
assert.match(runtimeNavigation, /'zh-Hans': \{ uscis: '查面谈'/, 'runtime navigation must retain the Chinese USCIS interview entry');
assert.match(runtimeNavigation, /\['uscis', 'judges', 'courts', 'states', 'nationality'\]/, 'runtime navigation must render USCIS before the court-data entries');
assert.match(runtimeNavigation, /uscis: '\/uscis-asylum-data\/'/, 'runtime navigation must send interview users to the canonical USCIS dashboard');
assert.match(uscisClient, /\/api\/uscis-asylum-data\?mode=overview/, 'USCIS client must use the browser-safe public API route');
assert.doesNotMatch(uscisClient, /fetch\([^\n]*\.netlify\/functions/, 'USCIS client must not expose a function path that browser blockers can reject');
assert.match(uscisClient, /snapshotOverview\(\)/, 'USCIS client must render its page snapshot when all network data routes are blocked');
assert.match(uscisClient, /snapshotOffice\(office\)/, 'USCIS client must retain individual office trends without a network request');
assert.match(uscisPageSource, /<script id="uscis-snapshot" type="application\/json">\s*\{/, 'USCIS page must inline its official snapshot as non-executable JSON without a blockable data request');
assert.match(uscisClient, /JSON\.parse\(document\.querySelector\('#uscis-snapshot'\)/, 'USCIS client must read the non-executable inline snapshot from the DOM');
assert.match(uscisClient, /data\.source\?\.url && sourceLink/, 'USCIS client must not fail when the optional official-source link is absent');
assert.ok((uscisPageSource.match(/"office":/g) || []).length >= 30, 'USCIS inline snapshot must include every published office-period row');
const require = createRequire(import.meta.url);
const apiPath = join(process.cwd(), '.netlify', 'asylumjudge-bundle', 'netlify', 'functions', 'uscis-asylum-data.js');
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error('simulated shared API outage'); };
const uscisApi = require(apiPath);
const fallbackOverviewResponse = await uscisApi.handler({ httpMethod: 'GET', queryStringParameters: { mode: 'overview' } });
const fallbackOverview = JSON.parse(fallbackOverviewResponse.body);
assert.equal(fallbackOverviewResponse.statusCode, 200, 'USCIS API must return its bundled snapshot when the shared API is unavailable');
assert.ok(fallbackOverview.offices.length >= 11, 'USCIS fallback must retain the complete published asylum-office directory');
const fallbackOfficeResponse = await uscisApi.handler({ httpMethod: 'GET', queryStringParameters: { mode: 'office', office: 'New York' } });
const fallbackOffice = JSON.parse(fallbackOfficeResponse.body);
assert.equal(fallbackOfficeResponse.statusCode, 200, 'USCIS fallback must serve individual office trends');
assert.ok(fallbackOffice.periods.length >= 1, 'USCIS fallback must include trend periods for New York');
globalThis.fetch = originalFetch;
for (const prefix of ['', ...locales]) {
  const home = read(join(prefix, 'index.html'));
  const base = prefix ? `/${prefix}` : '';
  assert.equal((home.match(/<h1\b/g) || []).length, 1, `${base}/ needs exactly one primary heading`);
  assert.ok((home.match(/class="judge-profile-link"/g) || []).length >= 100, `${base}/ needs crawlable initial judge profiles`);
  assert.ok(home.includes(`href="${base}/courts/`), `${base}/ needs localized court navigation`);
  assert.doesNotMatch(home, /id="(?:national-rate|court-count|judge-count|decision-count)"[^>]*>—</, `${base}/ needs actual statistics`);
  const seed = JSON.parse(home.match(/id="judge-directory-seed">([\s\S]*?)<\/script>/)?.[1] || 'null');
  assert.ok(seed?.length >= 1000, `${base}/ must keep its full judge directory searchable if the API fails`);
  const courts = read(join(prefix, 'courts', 'index.html'));
  assert.ok((courts.match(/class="crow court-crow outcome-row"/g) || []).length >= 60, `${base}/courts/ must render court data`);
  assert.match(courts, /FY 2026 · 2025-10-01/, 'Fiscal-year statistics must show their reporting period');
}
assert.match(rootHome, /href="\/asylum-judge-approval-rate\//, 'Chinese home must internally link to the core approval-rate landing page');
assert.match(enHome, /href="\/en\/asylum-judge-rating\//, 'English home must internally link to the asylum-judge-rating landing page');
assert.match(rootHome, /language-route-hardening\.js/, 'Chinese home must load language-route hardening');
assert.match(enHome, /language-route-hardening\.js/, 'English home must load language-route hardening');

const hardening = readFileSync('asylumjudge/language-route-hardening.js', 'utf8');
assert.match(hardening, /pathForLocale/, 'language hardening must canonicalize equivalent locale paths');
assert.match(hardening, /stopImmediatePropagation/, 'language hardening must prevent the legacy handler from racing a canonical route change');
assert.match(hardening, /\/en\/asylum-judge-rating\//, 'language hardening must map the English keyword page');

// Sitemap routes must resolve to real HTML, not only CDN rewrites.
// AsylumJudge's own community HTML replaces the unrelated TRRB community
// page, which references profiles and styles absent from this standalone site.
const brandedCommunity = read('community/index.html');
assert.match(brandedCommunity, /<link rel="canonical" href="https:\/\/asylumjudge\.com\/community\/"/, 'Community directory must publish the canonical AsylumJudge page');
assert.doesNotMatch(brandedCommunity, /href="\/assets\/(?:social-discovery|social-detail|community-composer)\.css/, 'Community must not carry TRRB-only stylesheet links');
assert.ok(existsSync(join(OUT, 'community', 'community.js')), 'AsylumJudge must retain its shared community runtime');
assert.ok(existsSync(join(OUT, 'community', 'community.css')), 'AsylumJudge must retain its shared community stylesheet');
const redirects = read('_redirects');
assert.match(redirects, /^\/api\/uscis-asylum-data \/\.netlify\/functions\/uscis-asylum-data 200!$/m, 'USCIS public API route must proxy internally to its Netlify function');
assert.match(redirects, /^\/community\/ \/asylumjudge-community\.html 200!$/m, 'AsylumJudge must serve the branded community page');
assert.match(redirects, /^\/user https:\/\/trrb\.net\/user\/ 301!$/m, 'Standalone profile entry must reach the active TRRB profile');
assert.match(redirects, /^\/user\/\* https:\/\/trrb\.net\/user\/:splat 301!$/m, 'Standalone profile details must reach the active TRRB profile');
for (const line of redirects.split('\n')) {
  const [from, to, status] = line.trim().split(/\s+/);
  if (/^30[1278]!?$/.test(status || '')) {
    assert.notEqual(from.replace(/\/+$/, ''), to.replace(/\/+$/, ''), `Redirect must not loop between slash variants: ${line}`);
  }
}
for (const locale of locales) {
  assert.match(redirects, new RegExp(`/${locale}/methodology /methodology/ 301!`), `/${locale}/methodology must fall back to the only indexable methodology page instead of 404`);
  assert.match(redirects, new RegExp(`/${locale}/methodology/ /methodology/ 301!`), `/${locale}/methodology/ must fall back instead of 404`);
}
assert.match(redirects, /\/asylum-judge-rating\/ \/en\/asylum-judge-rating\/ 301!/, 'English keyword alias must canonicalize to /en/');
for (const path of ['/hot-headlines', '/us-politics', '/us-crime', '/ice', '/immigrate/', '/huarengongzuo/', '/jobs/', '/legal/', '/privacy.html', '/terms.html']) {
  assert.match(redirects, new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} https://trrb\\.net/`, 'm'), `${path} must redirect to its canonical Tang Daily destination instead of returning an AsylumJudge 404`);
}

const sitemap = read('sitemap-static.xml');
assert.match(sitemap, /https:\/\/asylumjudge\.com\/asylum-judge-approval-rate\//, 'static sitemap must include the Chinese keyword landing page');
assert.match(sitemap, /https:\/\/asylumjudge\.com\/en\/asylum-judge-rating\//, 'static sitemap must include the English keyword landing page');

function firstProfile(prefix) {
  const base = join(OUT, prefix, 'judges');
  const name = readdirSync(base, { withFileTypes: true }).find((entry) => entry.isDirectory())?.name;
  assert.ok(name, `${prefix || 'zh'} must contain generated judge profiles`);
  return read(join(prefix, 'judges', name, 'index.html'));
}

const zhJudge = firstProfile('');
const enJudge = firstProfile('en');
for (const html of [zhJudge, enJudge]) {
  assert.match(html, /id="detail-loading"[^>]*hidden><\/div>/, 'Prerendering must hide the loader despite extra template attributes');
  assert.doesNotMatch(html, /<div id="detail" hidden>/, 'Real profile data must be visible without JavaScript');
  assert.match(html, /id="judge-source"[^>]*>[\s\S]*?\d{4}-\d{2}-\d{2}/, 'Judge profile must identify its data period');
}
assert.doesNotMatch(zhJudge, /TRRB · EOIR JUDGE PROFILE/, 'Chinese AsylumJudge profiles must not expose the TRRB profile brand');
assert.doesNotMatch(enJudge, /TRRB · EOIR JUDGE PROFILE/, 'English AsylumJudge profiles must not expose the TRRB profile brand');
assert.match(zhJudge, /ASYLUMJUDGE · IMMIGRATION JUDGE PROFILE/, 'Chinese judge profile must use AsylumJudge branding');
assert.match(enJudge, /ASYLUMJUDGE · IMMIGRATION JUDGE PROFILE/, 'English judge profile must use AsylumJudge branding');
assert.match(zhJudge, /href="\/asylum-judge-approval-rate\//, 'Chinese judge profiles must feed internal authority to the core landing page');
assert.match(enJudge, /href="\/en\/asylum-judge-rating\//, 'English judge profiles must feed internal authority to the core landing page');
assert.match(zhJudge, /data-search-hierarchy="true"/, 'Chinese detail pages must expose a crawlable hierarchy');
assert.match(enJudge, /data-search-hierarchy="true"/, 'English detail pages must expose a crawlable hierarchy');

function metaDescription(html) {
  const tag = (html.match(/<meta\b[^>]*\bname\s*=\s*(["'])description\1[^>]*>/i) || [])[0] || '';
  return (tag.match(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i) || [])[2] || '';
}
assert.ok(metaDescription(zhJudge).length >= 110, 'Chinese judge meta description must be long enough for Bing context');
assert.ok(metaDescription(enJudge).length >= 110, 'English judge meta description must be long enough for Bing context');
assert.ok(metaDescription(zhJudge).length <= 180, 'Chinese judge meta description must avoid search-result truncation');
assert.ok(metaDescription(enJudge).length <= 180, 'English judge meta description must avoid search-result truncation');

const indexableLocales = new Set(['en']);
const droppedLocales = locales.filter((locale) => !indexableLocales.has(locale));
for (const locale of droppedLocales) {
  const profile = firstProfile(locale);
  assert.match(profile, /name="robots" content="noindex,follow,max-image-preview:large"/, `/${locale}/ must remain public but not be indexed`);
  assert.equal((profile.match(/rel="alternate" hreflang=/g) || []).length, 0, `/${locale}/ must not advertise hreflang alternates`);
  assert.match(profile, /data-search-hierarchy="true"/, 'Every locale needs crawlable hierarchy links');
}
assert.match(firstProfile('en'), /data-search-hierarchy="true"/, 'English detail pages must expose a crawlable hierarchy');

for (const sitemapName of ['sitemap-judges.xml', 'sitemap-courts.xml', 'sitemap-nationalities.xml']) {
  const xml = read(sitemapName);
  assert.ok(xml.includes('https://asylumjudge.com/en/'), `${sitemapName} must keep English public entity details`);
  for (const locale of droppedLocales) {
    assert.ok(!xml.includes(`https://asylumjudge.com/${locale}/`), `${sitemapName} must not submit /${locale}/`);
  }
}

const methodology = read('methodology/index.html');
assert.match(methodology, /"@type":"Dataset"/, 'Methodology must expose citeable Dataset structured data');
assert.match(methodology, /data-asylumjudge-citation="true"/, 'Methodology must expose a human-readable citation block');

console.log('AsylumJudge production regression checks passed: routes, ranking intent, brand, crawl budget, descriptions, hierarchy, sitemaps, and citation authority are coherent.');
