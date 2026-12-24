import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const ORIGIN = 'https://asylumjudge.com';
const DROPPED_LOCALES = new Set(['es', 'fr', 'pt-br', 'hi', 'zh-hant', 'ru', 'ar', 'tr']);
const SITEMAPS = ['sitemap-static.xml', 'sitemap-judges.xml', 'sitemap-courts.xml', 'sitemap-nationalities.xml'];
const NOINDEX = 'noindex,follow,max-image-preview:large';
const KEPT_HREFLANG = new Set(['zh-Hans', 'en', 'x-default']);

function localeOf(rel) {
  const first = rel.split('/')[0];
  if (first === 'en' || DROPPED_LOCALES.has(first)) return first;
  return '';
}

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, out);
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

function upsertRobots(html, content) {
  const tag = `<meta name="robots" content="${content}">`;
  let seen = false;
  const next = html.replace(/[ \t]*<meta\s+name=["']robots["'][^>]*>\s*/gi, () => {
    if (seen) return '';
    seen = true;
    return `${tag}\n`;
  });
  return seen ? next : html.replace('</head>', `  ${tag}\n</head>`);
}

function elementText(html, id) {
  const match = html.match(new RegExp(`<[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)</`));
  return (match?.[1] || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

function isJudgeDetail(rel) {
  return /(?:^|\/)judges\/[^/]+\/index\.html$/.test(rel);
}

export function judgePageIsSubmittable(html) {
  const bio = elementText(html, 'background-bio');
  const court = elementText(html, 'background-court') || elementText(html, 'judge-court');
  const bioOk = bio.length >= 40 && bio !== '—' && !/暂未|尚未匹配|not yet matched|unavailable/i.test(bio);
  const courtOk = court.length >= 2 && court !== '—' && !/^—/.test(court);
  return bioOk && courtOk;
}
function canonicalOf(html) {
  const tag = (html.match(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/i) || [])[0] || '';
  return (tag.match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1] || '';
}

function rewriteHreflang(html, indexable) {
  if (!indexable) return html.replace(/\s*<link rel="alternate" hreflang="[^"]+" href="[^"]+">/g, '');
  return html.replace(/\s*<link rel="alternate" hreflang="([^"]+)" href="[^"]+">/g, (tag, lang) => (
    KEPT_HREFLANG.has(lang) ? tag : ''
  ));
}

export async function applyAsylumJudgeIndexScope(output) {
  const files = await walk(output);
  const remove = new Set();
  let droppedLocale = 0;
  let templateJudges = 0;
  let rewritten = 0;
  for (const file of files) {
    const rel = relative(output, file).split(sep).join('/');
    const before = await readFile(file, 'utf8');
    const dropped = DROPPED_LOCALES.has(localeOf(rel));
    const templateJudge = isJudgeDetail(rel) && !dropped && !judgePageIsSubmittable(before);
    const withheld = dropped || templateJudge;
    let html = rewriteHreflang(before, !withheld);
    if (withheld) html = upsertRobots(html, NOINDEX);
    if (html !== before) {
      await writeFile(file, html);
      rewritten += 1;
    }
    if (!withheld) continue;
    if (dropped) droppedLocale += 1;
    else templateJudges += 1;
    const canonical = canonicalOf(html);
    if (canonical.startsWith(`${ORIGIN}/`)) remove.add(canonical);
  }

  let sitemapRemoved = 0;
  for (const name of SITEMAPS) {
    const path = join(output, name);
    const xml = await readFile(path, 'utf8');
    const next = xml.replace(/\s*<url><loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (block, loc) => {
      const prefix = new URL(loc).pathname.split('/').filter(Boolean)[0] || '';
      if (DROPPED_LOCALES.has(prefix) || remove.has(loc)) {
        sitemapRemoved += 1;
        return '';
      }
      return block;
    });
    if (next !== xml) await writeFile(path, next);
  }

  const report = {
    dropped_locale_pages: droppedLocale,
    template_judge_pages: templateJudges,
    rewritten_pages: rewritten,
    sitemap_urls_removed: sitemapRemoved
  };
  await writeFile(join(output, 'asylumjudge-index-scope.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`AsylumJudge index scope: ${droppedLocale} translated pages kept public but noindexed; ${templateJudges} Chinese or English judge pages without a biography and court kept public but not submitted; ${sitemapRemoved} sitemap URLs removed.`);
  return report;
}
