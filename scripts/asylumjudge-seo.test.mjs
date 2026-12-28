import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = join(process.cwd(), '.netlify', 'asylumjudge-bundle', 'public');
const read = (relative) => readFile(join(output, relative), 'utf8');
const exists = async (relative) => {
  try {
    await access(join(output, relative));
    return true;
  } catch {
    return false;
  }
};

const sitemapIndex = await read('sitemap.xml');
for (const shard of ['static', 'judges', 'courts', 'nationalities']) {
  assert.match(sitemapIndex, new RegExp(`<loc>https://asylumjudge\\.com/sitemap-${shard}\\.xml</loc>`));
}

// Every fully localized public detail page must remain discoverable and indexable.
const sitemapFiles = [
  ['sitemap-static.xml', 40],
  ['sitemap-judges.xml', 12400],
  ['sitemap-courts.xml', 700],
  ['sitemap-nationalities.xml', 2000]
];
const allUrls = [];
for (const [file, minimum] of sitemapFiles) {
  const xml = await read(file);
  const urls = [...xml.matchAll(/<loc>(https:\/\/asylumjudge\.com[^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.ok(urls.length >= minimum, `${file} should contain at least ${minimum} URLs`);
  assert.ok(urls.every((url) => !url.includes('?')), `${file} may not contain query-string URLs`);
  allUrls.push(...urls);
}
assert.equal(new Set(allUrls).size, allUrls.length, 'sitemaps may not contain duplicate canonical URLs');
assert.ok(allUrls.includes('https://asylumjudge.com/compare/'), 'sitemap must contain the judge comparison page');
assert.ok(allUrls.includes('https://asylumjudge.com/en/compare/'), 'sitemap must contain the localized comparison page');

for (const url of allUrls) {
  const pathname = new URL(url).pathname;
  const relative = pathname === '/' ? 'index.html' : `${pathname.replace(/^\//, '').replace(/\/$/, '')}/index.html`;
  assert.ok(await exists(relative), `sitemap URL must have a generated page: ${url}`);
  if (/\/(judges|courts|nationalities)\/[^/]+\/$/.test(pathname)) {
    const html = await read(relative);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), `${url} must self-canonicalize`);
    assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i, `${url} must not submit an excluded page`);
    assert.equal((html.match(/rel="alternate" hreflang=/g) || []).length, 11, `${url} must advertise ten languages and x-default`);
    assert.match(html, /hreflang="zh-Hans"/);
    assert.match(html, /hreflang="en"/);
    assert.match(html, /hreflang="x-default"/);
    const suffix = pathname.replace(/^\/(?:en|es|fr|pt-br|hi|zh-hant|ru|ar|tr)\//, '/');
    for (const lang of ['zh-Hans','en','es','fr','pt-BR','hi','zh-Hant','ru','ar','tr']) {
      const dest = 'https://asylumjudge.com' + (lang === 'zh-Hans' ? '' : '/' + lang.toLowerCase()) + suffix;
      assert.ok(html.includes('hreflang="'+lang+'" href="'+dest+'"'), url+' missing '+lang);
    }
  }
}

const judgeUrl = allUrls.find((url) => /\/en\/judges\//.test(url));
const courtUrl = allUrls.find((url) => /\/en\/courts\/.+--/.test(url));
const nationalityUrl = allUrls.find((url) => /^https:\/\/asylumjudge\.com\/nationalities\//.test(url));
assert.ok(judgeUrl && courtUrl && nationalityUrl, 'entity sitemaps must keep Simplified Chinese and English pretty URLs');

for (const url of [judgeUrl, courtUrl, nationalityUrl]) {
  const pathname = new URL(url).pathname;
  const html = await read(`${pathname.replace(/^\//, '').replace(/\/$/, '')}/index.html`);
  assert.match(html, new RegExp(`<link rel="canonical" href="${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}">`));
  assert.match(html, /<meta name="robots" content="index,follow,/);
  assert.doesNotMatch(html, /<meta name="robots" content="noindex/i);
  assert.equal((html.match(/rel="alternate" hreflang=/g) || []).length, 11, 'ten languages and x-default');
  assert.equal((html.match(/type="application\/ld\+json" data-seo-generated/g) || []).length, 1, 'each entity page should retain one generated JSON-LD graph');
  const json = html.match(/<script type="application\/ld\+json" data-seo-generated>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(json, 'page should have generated JSON-LD');
  assert.doesNotThrow(() => JSON.parse(json), 'JSON-LD must be valid JSON');
}

const nationalityUrls = allUrls.filter((url) => /\/nationalities\//.test(new URL(url).pathname));
assert.ok(nationalityUrls.length >= 200, 'Simplified Chinese and English nationality dataset pages must remain in the sitemap');
for (const url of nationalityUrls) {
  const pathname = new URL(url).pathname;
  const html = await read(`${pathname.replace(/^\//, '').replace(/\/$/, '')}/index.html`);
  const json = html.match(/<script type="application\/ld\+json" data-seo-generated>([\s\S]*?)<\/script>/)?.[1];
  const graph = JSON.parse(json || '{}')['@graph'] || [];
  const dataset = graph.find((item) => item['@type'] === 'Dataset');
  assert.ok(dataset, `${url} must contain a Dataset entity`);
  assert.ok(dataset.description.length >= 50 && dataset.description.length <= 5000, `${url} Dataset description must contain 50–5000 characters`);
  const licenseUrl = typeof dataset.license === 'string' ? dataset.license : dataset.license?.url;
  assert.equal(licenseUrl, 'https://asylumjudge.com/methodology/#data-license', `${url} must identify the data license`);
  assert.equal(dataset.temporalCoverage, '2020-01-01/2026-09-01', `${url} Dataset coverage must be an ISO-8601 interval`);
  assert.equal(dataset.isBasedOn, 'https://www.justice.gov/eoir', `${url} Dataset source must be a URL`);
  assert.equal(dataset.isAccessibleForFree, true, `${url} must identify free access`);
  assert.ok(Array.isArray(dataset.about?.identifier), `${url} must use labeled nationality identifiers`);
  assert.equal(dataset.about.identifier[0]?.propertyID, 'EOIR nationality code', `${url} must label the EOIR identifier`);
  assert.match(dataset.about.identifier[0]?.value || '', /^[A-Z]{2}$/, `${url} must expose a two-letter EOIR code`);
  const isoIdentifier = dataset.about.identifier.find((item) => item.propertyID === 'ISO 3166-1 alpha-2');
  if (dataset.about['@type'] === 'Country') {
    assert.match(isoIdentifier?.value || '', /^[A-Z]{2}$/, `${url} current country entities must expose a labeled ISO code`);
  } else {
    assert.equal(dataset.about['@type'], 'Thing', `${url} non-country categories must not claim to be current countries`);
    assert.equal(isoIdentifier, undefined, `${url} non-country categories must not invent an ISO code`);
  }
}

const structuredNationalityCases = [
  ['nationalities/china--ch/index.html', 'Country', 'CH', 'CN'],
  ['en/nationalities/switzerland--sz/index.html', 'Country', 'SZ', 'CH'],
  ['nationalities/soviet-union--ur/index.html', 'Thing', 'UR', null]
];
for (const [relative, expectedType, expectedEoir, expectedIso] of structuredNationalityCases) {
  const html = await read(relative);
  const json = html.match(/<script type="application\/ld\+json" data-seo-generated>([\s\S]*?)<\/script>/)?.[1];
  const dataset = (JSON.parse(json || '{}')['@graph'] || []).find((item) => item['@type'] === 'Dataset');
  assert.equal(dataset?.about?.['@type'], expectedType, `${relative} must use the correct nationality entity type`);
  assert.deepEqual(
    dataset?.about?.identifier,
    [
      { '@type': 'PropertyValue', propertyID: 'EOIR nationality code', value: expectedEoir },
      ...(expectedIso ? [{ '@type': 'PropertyValue', propertyID: 'ISO 3166-1 alpha-2', value: expectedIso }] : [])
    ],
    `${relative} must distinguish EOIR and ISO identifiers`
  );
}

const englishHome = await read('en/index.html');
assert.match(englishHome, /<html lang="en">/);
assert.match(englishHome, /<title>U\.S\. Immigration Judge Approval Rates/);
assert.match(englishHome, /hreflang="zh-Hans" href="https:\/\/asylumjudge\.com\/"/);
assert.match(englishHome, /hreflang="en" href="https:\/\/asylumjudge\.com\/en\/"/);
for (const lang of ['es','fr','pt-BR','hi','zh-Hant','ru','ar','tr']) assert.ok(englishHome.includes('hreflang="'+lang+'"'));

const comparison = await read('compare/index.html');
assert.match(comparison, /<link rel="canonical" href="https:\/\/asylumjudge\.com\/compare\/">/);
assert.match(comparison, /id="compare-search"/);
assert.match(comparison, /immigration-judges\?mode=all|compare\.js/);

const redirects = await read('_redirects');
const redirectLines = new Set(redirects.trim().split(/\r?\n/));
for (const scheme of ['http', 'https']) {
  for (const host of ['immigrationjudge.net', 'www.immigrationjudge.net']) {
    assert.ok(redirectLines.has(`${scheme}://${host}/ https://asylumjudge.com/en/ 301!`));
    assert.ok(redirectLines.has(`${scheme}://${host}/* https://asylumjudge.com/en/:splat 301!`));
  }
  for (const host of ['immigrationjudge.us', 'www.immigrationjudge.us']) {
    assert.ok(redirectLines.has(`${scheme}://${host}/ https://asylumjudge.com/ 301!`));
    assert.ok(redirectLines.has(`${scheme}://${host}/* https://asylumjudge.com/:splat 301!`));
  }
}

// Translated detail pages must retain their public indexing eligibility.
const arabicNationality = await read('ar/nationalities/china--ch/index.html');
assert.match(arabicNationality, /<html lang="ar" dir="rtl">/);
assert.match(arabicNationality, /<meta name="robots" content="index,follow/);
assert.ok(allUrls.includes('https://asylumjudge.com/ar/nationalities/china--ch/'));
assert.match(arabicNationality, /<body data-country="[^"]+" data-seo-prerendered="true">/);
assert.match(arabicNationality, /<h1>[^<]+<\/h1>/, 'entity H1 must remain country-specific after client translations load');
assert.doesNotMatch(arabicNationality, /<h1 data-i18n="heroTitle">/, 'entity H1 must not be replaced by the generic nationality title');

const methodology = await read('methodology/index.html');
assert.match(methodology, /id="data-license"/, 'methodology must expose the Dataset license target');
assert.match(methodology, /data-asylumjudge-citation="true"/, 'methodology must expose human-readable citation guidance');
assert.match(methodology, /"@type":"Dataset"/, 'methodology must expose Dataset schema for external citation and AI/search discovery');

const backgroundDirectory = await read('judge-backgrounds/index.html');
assert.match(backgroundDirectory, /<link rel="canonical" href="https:\/\/asylumjudge\.com\/judge-backgrounds\/">/);
assert.ok((backgroundDirectory.match(/class="background-directory-card"/g) || []).length >= 400, 'background directory must expose at least 400 verified judge profiles');
assert.match(backgroundDirectory, /href="\/judges\/.+--[a-z0-9]+\/"/, 'background directory cards must link to canonical judge pages');

const englishJudgeFiles = allUrls.filter((url) => /\/en\/judges\//.test(url));
let verifiedBackgroundPage = null;
for (const url of englishJudgeFiles) {
  const pathname = new URL(url).pathname;
  const html = await read(`${pathname.replace(/^\//, '').replace(/\/$/, '')}/index.html`);
  if (html.includes('id="judge-background" class="detail-section judge-background">')) {
    verifiedBackgroundPage = { url, html };
    break;
  }
}
assert.ok(verifiedBackgroundPage, 'at least one generated judge page must expose an official background');
assert.match(verifiedBackgroundPage.html, /<p id="background-bio">[^<]{120,}<\/p>/, 'official biography must be present in static HTML');
assert.match(verifiedBackgroundPage.html, /<a id="background-source" href="https:\/\/www\.justice\.gov\//, 'static biography must link to its DOJ source');
const verifiedJson = verifiedBackgroundPage.html.match(/<script type="application\/ld\+json" data-seo-generated>([\s\S]*?)<\/script>/)?.[1];
const verifiedPerson = (JSON.parse(verifiedJson || '{}')['@graph'] || []).find((item) => item['@type'] === 'Person');
assert.ok(verifiedPerson?.description?.includes('appointed'), 'Person schema must contain the verified appointment biography');
assert.ok(verifiedPerson?.sameAs?.[0]?.startsWith('https://www.justice.gov/'), 'Person schema must cite its official DOJ source');

const headers = await read('_headers');
assert.match(headers, /\/\*\.js\s+Cache-Control: public, max-age=0, must-revalidate/, 'JavaScript must allow safe conditional browser caching');
assert.match(headers, /\/\*\.css\s+Cache-Control: public, max-age=0, must-revalidate/, 'stylesheets must allow safe conditional browser caching');
assert.doesNotMatch(headers, /\/\*\.(?:js|css)\s+Cache-Control:[^\n]*no-store/, 'static assets must remain eligible for ETag revalidation');
assert.match(headers, /\/judge\s+X-Robots-Tag: noindex, follow/);
assert.match(headers, /\/\*\/judge\s+X-Robots-Tag: noindex, follow/);

console.log(`AsylumJudge SEO contract: PASS (${allUrls.length.toLocaleString()} canonical URLs checked; all ten languages verified)`);
