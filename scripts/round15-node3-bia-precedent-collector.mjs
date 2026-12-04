import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mergeVerifiedBiaDecisions } from './bia-precedent-pdf-verification.mjs';

const SOURCES = [
  { volume: 29, url: 'https://www.justice.gov/eoir/volume-29' },
  { volume: 30, url: 'https://www.justice.gov/eoir/volume-30' }
];
const UA = 'TRRB-Legal-Collector/1.1 (+https://trrb.net)';
const checks = [];
let failures = 0;

function check(ok, label, detail = '') {
  checks.push({ ok: Boolean(ok), label, detail });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
}
function clean(s = '') {
  return s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}
function abs(base, href) { try { return new URL(href, base).toString(); } catch { return ''; } }
async function get(url, accept = 'text/html,application/xhtml+xml,*/*;q=0.8', timeout = 20000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeout);
  try {
    const response = await fetch(url, { redirect: 'follow', headers: { 'user-agent': UA, accept }, signal: ac.signal });
    return { ok: response.ok, status: response.status, url: response.url, type: response.headers.get('content-type') || '', text: await response.text() };
  } catch (error) {
    return { ok: false, status: 0, url, type: '', text: '', error: String(error?.message || error) };
  } finally { clearTimeout(timer); }
}

const entries = [];
const sourceStatus = {};
for (const source of SOURCES) {
  const page = await get(source.url);
  const accessible = page.ok && page.status === 200 && /^https:\/\/(www\.)?justice\.gov\//i.test(page.url);
  sourceStatus[source.volume] = {status:page.status, accessible, parsed:0};
  if (!accessible) {
    console.warn(`EOIR Volume ${source.volume} unavailable; retaining its verified history`);
    continue;
  }

  const anchorRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const anchor of page.text.matchAll(anchorRe)) {
    const href = abs(page.url, anchor[1]);
    if (!href || !/^https:\/\/(www\.)?justice\.gov\//i.test(href)) continue;
    if (!/\.pdf(?:$|[?#])|media|file|download/i.test(href + ' ' + clean(anchor[2]))) continue;

    // On current DOJ pages the formal citation may be either the linked title
    // itself or a sibling immediately before the PDF link.
    const before = clean(page.text.slice(Math.max(0, anchor.index - 1800), anchor.index) + ' ' + anchor[2]);
    // DOJ renders the listing title in uppercase (for example C-M-H-H- or
    // MORALES CUXUN). Keep this match case-sensitive so prose from a holding
    // cannot be swallowed into the case name, which the previous /i regex did.
    const citationRe = /([A-Z0-9][A-Z0-9'’.&()\-\s]{1,180}?),?\s*(29|30)\s+I&N\s+Dec\.?\s*(\d+)\s*\(BIA\s+(\d{4})\)/g;
    const hit = [...before.matchAll(citationRe)].at(-1);
    if (!hit || Number(hit[2]) !== source.volume) continue;

    const title = hit[1].replace(/\s+/g, ' ').trim();
    const caseName = /^Matter of\s+/i.test(title) ? title : `Matter of ${title}`;
    entries.push({
      court: 'Board of Immigration Appeals',
      authorityType: 'BIA precedent decision',
      precedential: true,
      volume: source.volume,
      reporterPage: Number(hit[3]),
      year: Number(hit[4]),
      caseName,
      citation: `${caseName}, ${source.volume} I&N Dec. ${hit[3]} (BIA ${hit[4]})`,
      officialPdfUrl: href,
      officialSourceUrl: source.url
    });
  }
  sourceStatus[source.volume].parsed = entries.filter((entry) => entry.volume === source.volume).length;
}

const byCitation = new Map();
for (const entry of entries) {
  const key = `${entry.volume}:${entry.reporterPage}`;
  const prior = byCitation.get(key);
  if (!prior || (/\.pdf(?:$|[?#])/i.test(entry.officialPdfUrl) && !/\.pdf(?:$|[?#])/i.test(prior.officialPdfUrl))) byCitation.set(key, entry);
}
const outputPath = 'data/legal/bia-precedent-latest.json';
const prior = existsSync(outputPath) ? JSON.parse(readFileSync(outputPath,'utf8')) : {decisions:[]};
const {decisions, added, pending} = await mergeVerifiedBiaDecisions(prior.decisions || [], [...byCitation.values()]);
for (const row of pending) console.warn(`BIA pending ${row.citation}: ${row.reason}`);
check(Object.values(sourceStatus).some((row) => row.accessible && row.parsed > 0), 'at least one official EOIR listing supplied identifiable precedent decisions', JSON.stringify(sourceStatus));
check(decisions.length > 0, 'verified BIA catalog is nonempty; no per-volume or per-run quantity minimum', `records=${decisions.length}; added=${added.length}; pending=${pending.length}`);
check(decisions.every((decision) => decision.precedential && decision.authorityType === 'BIA precedent decision'), 'dataset contains BIA precedent decisions only');
check(new Set(decisions.map((decision) => `${decision.volume}:${decision.reporterPage}`)).size === decisions.length, 'volume/reporter-page identities are unique', `unique=${decisions.length}`);
check(decisions.every((decision) => /^Matter of\s+/i.test(decision.caseName)), 'case names use official Matter of titles');
check(decisions.every((decision) => /^https:\/\/(www\.)?justice\.gov\//i.test(decision.officialPdfUrl)), 'all decision documents are first-party DOJ/EOIR links');

const output = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  scope: 'Published/precedential BIA decisions in the current EOIR reporter volumes; unpublished BIA decisions are intentionally excluded.',
  sources: SOURCES.map((source) => source.url),
  sourceCounts: Object.fromEntries(SOURCES.map((source) => [String(source.volume), decisions.filter((decision) => decision.volume === source.volume).length])),
  count: decisions.length,
  decisions
};
const compare = (value) => JSON.stringify({...value,generatedAt:null});
if (compare(prior)===compare(output)) {
  output.generatedAt=prior.generatedAt || output.generatedAt;
  console.log('No semantic BIA precedent changes; keep existing checked data and original generatedAt');
} else if (failures===0) {
  writeFileSync(outputPath, JSON.stringify(output,null,2)+'\n');
} else {
  console.log('BIA source or catalog validation failed; retain previously verified records');
}
writeFileSync('round15-node3-bia-precedent-audit.json', JSON.stringify({ generatedAt: new Date().toISOString(), sources: SOURCES, sourceStatus, checks, failures, count: decisions.length, added: added.map(({citation,decisionDate,precedentDesignationDate,officialPdfUrl}) => ({citation,decisionDate,precedentDesignationDate,officialPdfUrl})), pending }, null, 2) + '\n');
console.log(`ROUND15 NODE3 audit: decisions=${decisions.length}; checks=${checks.length}; failures=${failures}`);
if (failures === 0) console.log('ROUND15 NODE3 PASS: BIA precedent decision collection verified');
else { console.log('ROUND15 NODE3 FAIL: BIA precedent collection gaps remain'); process.exitCode = 1; }
