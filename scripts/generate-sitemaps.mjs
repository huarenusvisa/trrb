import {newsDirectory} from './search-directories.mjs';
import { readerText } from "../netlify/shared/reader-copy.mjs";
import {createSitemapDecisions} from './sitemap-decisions.mjs';
import { publicationUrl } from "../netlify/shared/publication.mjs";
import { fetchPublishedArticles } from './sitemap-article-reader.mjs';
import { readWithRetry } from "./paged-read.mjs";
import { articleSearchSubmission, ARTICLE_SEARCH_SUBMISSION_POLICY } from "../netlify/shared/article-indexability.mjs";
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const SITE = 'https://trrb.net';
const NOW = new Date();
const TODAY = NOW.toISOString().slice(0, 10);
const NEWS_CUTOFF = NOW.getTime() - 48 * 60 * 60 * 1000;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

if (!base || !key) {
  throw new Error('Supabase credentials are required to build production sitemaps. Static WordPress-era archives are no longer an indexing source.');
}

const STATIC_HUBS = [
  { loc: `${SITE}/china-politics`, priority: '0.8', changefreq: 'daily' },
  { loc: `${SITE}/iceandpolice`, priority: '0.8', changefreq: 'daily' },
  { loc: `${SITE}/midterm-elections`, priority: '0.8', changefreq: 'daily' },
  { loc: `${SITE}/xijinping`, priority: '0.8', changefreq: 'daily' },
  { loc: `${SITE}/community/`, priority: '0.9', changefreq: 'daily' },
  { loc: `${SITE}/immigrate/`, priority: '0.8', changefreq: 'weekly' },
  { loc: `${SITE}/legal/`, priority: '0.8', changefreq: 'daily' },
  { loc: `${SITE}/ren-zhengfei`, priority: '0.8', changefreq: 'hourly' }
];

function loadImmigrationKnowledgeEntries() {
  const configPath = path.join(ROOT, 'config/immigration-knowledge.js');
  const source = fs.readFileSync(configPath, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox, { filename: configPath, timeout: 1000 });
  const config = sandbox.window.TRRB_IMMIGRATION_KNOWLEDGE;
  const categories = Array.isArray(config?.categories) ? config.categories : [];
  if (!categories.length) {
    throw new Error('Immigration knowledge config has no categories; refusing to publish an incomplete sitemap.');
  }

  const entries = [];
  const seen = new Set();
  for (const category of categories) {
    const categorySlug = String(category?.slug || '').trim();
    if (!categorySlug) continue;
    const categoryLoc = `${SITE}/immigrate/center?path=${encodeURIComponent(categorySlug)}`;
    if (!seen.has(categoryLoc)) {
      seen.add(categoryLoc);
      entries.push({ loc: categoryLoc, priority: '0.7', changefreq: 'weekly' });
    }
    for (const topic of Array.isArray(category?.items) ? category.items : []) {
      const topicSlug = String(topic?.slug || '').trim();
      if (!topicSlug) continue;
      const topicLoc = `${categoryLoc}&topic=${encodeURIComponent(topicSlug)}`;
      if (seen.has(topicLoc)) continue;
      seen.add(topicLoc);
      entries.push({ loc: topicLoc, priority: '0.6', changefreq: 'weekly' });
    }
  }
  if (!entries.length) {
    throw new Error('Immigration knowledge config produced zero indexable URLs.');
  }
  return entries;
}

const IMMIGRATION_KNOWLEDGE_ENTRIES = loadImmigrationKnowledgeEntries();

const FALLBACK_CATEGORY_SLUGS = new Map([
  ['重要新闻', 'important-news'],
  ['热门头条', 'hot-headlines'],
  ['美国时政', 'us-politics'],
  ['美国警情', 'us-crime'],
  ['中国官场', 'china-officialdom'],
  ['移民美国', 'immigration'],
  ['庇护百科', 'asylum'],
  ['驱逐快报', 'deport'],
  ['ICE执法动态', 'ice'],
  ['ICE执法', 'ice']
]);
const SECTION_ALIASES = new Map([
  ['important', 'important-news'],
  ['hot', 'hot-headlines'],
  ['politics', 'us-politics'],
  ['crime', 'us-crime'],
  ['china', 'china-officialdom']
]);

const cleanText = (value = '') => String(value)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  .trim();
const canonicalSection = (value = '') => SECTION_ALIASES.get(cleanText(value)) || cleanText(value);
const visibleText = (value = '') => cleanText(value)
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .replace(/&[a-z0-9#]+;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const isIceArticle = (article) => {
  const topic = cleanText(article?.topic_key || '').toLowerCase();
  const category = cleanText(article?.category_name || '');
  return topic === 'ice' || category === 'ICE执法动态' || category === 'ICE执法';
};
const isSpecialTopicArticle = (article) => {
  const topic = cleanText(article?.topic_key || '').toLowerCase();
  return topic === 'ice' || topic === 'trump';
};
const isIndexableArticle = (article) => articleSearchSubmission(article).submit;
const exclusionReason = (article) => {
  const reason = articleSearchSubmission(article).reason;
  return reason === 'missing-title' || reason === 'missing-body' ? 'empty-content' : reason;
};
const escapeXml = (value = '') => cleanText(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');

const parsePublicationDate = (article) => {
  const iso = cleanText(article?.published_at || article?.created_at || '');
  if (iso) {
    const timestamp = Date.parse(iso);
    if (Number.isFinite(timestamp)) {
      return {
        value: new Date(timestamp).toISOString(),
        timestamp,
        dateOnly: new Date(timestamp).toISOString().slice(0, 10)
      };
    }
  }
  return null;
};

async function rest(pathname, params) {
  const url = new URL(`${base}/rest/v1/${pathname}`);
  Object.entries(params || {}).forEach(([name, value]) => url.searchParams.set(name, value));
  const response = await fetch(url, {
    signal: AbortSignal.timeout(45000),
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json'
    }
  });
  if (!response.ok) {
    throw new Error(`${pathname} query failed: ${response.status} ${(await response.text()).slice(0, 300)}`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error(`${pathname} returned an invalid page`);
  return rows;
}

async function fetchCategories() {
  try {
    return await readWithRetry(() => rest('categories', {
      select: 'id,name,slug,is_active,sort_order,include_in_sitemap,include_in_google_news',
      order: 'sort_order.asc'
    }));
  } catch (error) {
    console.warn(`[sitemap] category CMS unavailable: ${error.message}`);
    throw error;
  }
}

async function fetchAllPublishedArticles() {
  return fetchPublishedArticles(rest, { publishedThrough: NOW.toISOString() });
}

const allCategories = await fetchCategories();
const categories = allCategories.filter((row) => row.is_active !== false);
const categoriesById = new Map(allCategories.map((row) => [String(row.id || ''), row]));
const categoriesByName = new Map(allCategories.map((row) => [cleanText(row.name || ''), row]));

function articleSection(article) {
  const topic = cleanText(article?.topic_key || '').toLowerCase();
  if (topic === 'trump') return 'trump';
  if (topic === 'ice') return 'ice';
  const byId = categoriesById.get(String(article?.category_id || ''));
  if (byId?.slug) return canonicalSection(byId.slug);
  const byName = categoriesByName.get(cleanText(article?.category_name || ''));
  if (byName?.slug) return canonicalSection(byName.slug);
  return FALLBACK_CATEGORY_SLUGS.get(cleanText(article?.category_name || '')) || 'news';
}

function canonicalArticleUrl(article) {
  if (publicationUrl(article)) return publicationUrl(article);
  const slug = cleanText(article?.slug || '') || cleanText(article?.id || '');
  if (!slug) return null;
  return `${SITE}/${encodeURIComponent(articleSection(article))}/${encodeURIComponent(slug)}`;
}

const retiredListing = slug => ['ice/news','us-crime','us-society','important-news','china-officialdom','chinese-community'].includes(slug);
const categoryUrl = (category) => ['immigrate','community'].includes(category?.slug) ? `${SITE}/${category.slug}/` : `${SITE}/${encodeURIComponent(canonicalSection(category?.slug || ''))}`;

if (categories.length) {
  const specialRoutes = [
    '/ren-zhengfei /ren-zhengfei/index.html 200!',
    '/ren-zhengfei/ /ren-zhengfei/index.html 200!',
    '/ice /topic/ice/live-v6.html 200!',
    '/ice/ /topic/ice/live-v6.html 200!',
    '/topic/ice /topic/ice/live-v6.html 200!',
    '/topic/ice/ /topic/ice/live-v6.html 200!'
  ];
  const categoryRoutes = categories
    .filter((item) => cleanText(item.slug) && cleanText(item.name) && !retiredListing(item.slug) && canonicalSection(item.slug).toLowerCase() !== 'ice')
    .map((item) => `/${canonicalSection(item.slug)} /listing.html?category=${encodeURIComponent(cleanText(item.name))} 200`);
  fs.writeFileSync(path.join(ROOT, '_redirects'), `${[...specialRoutes, ...categoryRoutes].join('\n')}\n`);
  console.log(`[routes] generated ${categoryRoutes.length} category rewrites plus ICE dashboard routes`);
}

const sitemapCategoryIds = new Set(allCategories.filter((item) => item.include_in_sitemap !== false).map((item) => String(item.id)));
const sitemapCategoryNames = new Set(allCategories.filter((item) => item.include_in_sitemap !== false).map((item) => String(item.name)));
const sitemapCategorySlugs = new Set(allCategories.filter((item) => item.include_in_sitemap !== false).map((item) => canonicalSection(item.slug)));
const newsCategoryIds = new Set(allCategories.filter((item) => item.include_in_google_news !== false).map((item) => String(item.id)));
const newsCategoryNames = new Set(allCategories.filter((item) => item.include_in_google_news !== false).map((item) => String(item.name)));
const newsCategorySlugs = new Set(allCategories.filter((item) => item.include_in_google_news !== false).map((item) => canonicalSection(item.slug)));

const databaseArticles = await fetchAllPublishedArticles();
console.log(`[sitemap] loaded ${databaseArticles.length} live published articles from Supabase`);
if (!databaseArticles.length) {
  throw new Error('No published database articles were returned; refusing to publish an empty/stale sitemap');
}

const staticEntries = [
  { loc: `${SITE}/`, lastmod: TODAY, priority: '1.0', changefreq: 'hourly' },
  ...STATIC_HUBS.map((entry) => ({ ...entry, lastmod: TODAY })),
  ...IMMIGRATION_KNOWLEDGE_ENTRIES.map((entry) => ({ ...entry, lastmod: TODAY }))
];
if (categories.length) {
  for (const category of categories.filter((item) => item.include_in_sitemap !== false && !retiredListing(item.slug) && cleanText(item.slug))) {
    staticEntries.push({ loc: categoryUrl(category), lastmod: TODAY, priority: '0.8', changefreq: 'hourly' });
  }
  if (!staticEntries.some((entry) => entry.loc === `${SITE}/trump`)) {
    staticEntries.push({ loc: `${SITE}/trump`, lastmod: TODAY, priority: '0.8', changefreq: 'hourly' });
  }
} else {
  [...FALLBACK_CATEGORY_SLUGS.values()].filter(slug=>!retiredListing(slug)).forEach((slug) => staticEntries.push({
    loc: `${SITE}/${slug}`,
    lastmod: TODAY,
    priority: '0.7',
    changefreq: 'daily'
  }));
  staticEntries.push({ loc: `${SITE}/trump`, lastmod: TODAY, priority: '0.8', changefreq: 'hourly' });
}

const isAllowed = (article, idSet, nameSet, slugSet) => {
  if (isSpecialTopicArticle(article)) return true;
  if (!allCategories.length) return true;
  // Curated knowledge records use modules instead of a flat news category.
  if (article?.knowledge_migration_batch === '20260923-asylum-knowledge' && slugSet.has('immigrate')) {
    const module = `${SITE}/immigrate/center?path=${encodeURIComponent(article.knowledge_path || '')}&topic=${encodeURIComponent(article.knowledge_topic || '')}`;
    if (IMMIGRATION_KNOWLEDGE_ENTRIES.some(entry => entry.loc === module)) return true;
  }
  if (article?.category_id) return idSet.has(String(article.category_id));
  if (article?.category_name) {
    const name = cleanText(article.category_name);
    const fallbackSlug = canonicalSection(FALLBACK_CATEGORY_SLUGS.get(name) || '');
    return nameSet.has(name) || Boolean(fallbackSlug && slugSet.has(fallbackSlug));
  }
  return true;
};

const byUrl = new Map(staticEntries.map((entry) => [entry.loc, entry]));
const decisions = createSitemapDecisions();
let emptyExcluded = 0;
let specialTopicPreserved = 0;
let duplicateExcluded = 0;
const articleEntries = [];
for (const article of databaseArticles) {
  if (!article?.id) continue;
  if (!cleanText(article?.title)) { decisions.exclude(article,'empty-content'); continue; }
  if (!isAllowed(article, sitemapCategoryIds, sitemapCategoryNames, sitemapCategorySlugs)) { decisions.exclude(article,'category-policy'); continue; }
  if (isSpecialTopicArticle(article)) specialTopicPreserved += 1;

  const { body } = articleSearchSubmission(article);
  if (!isIndexableArticle(article)) {
    emptyExcluded += 1;
    decisions.exclude(article, exclusionReason(article));
    continue;
  }
  const loc = canonicalArticleUrl(article);
  if (!loc) { decisions.exclude(article,'invalid-url'); continue; }
  const duplicateOf = decisions.duplicateOf(article, body);
  if (duplicateOf) {
    duplicateExcluded += 1;
    decisions.exclude(article,'exact-body-duplicate',duplicateOf);
    continue;
  }
  const published = parsePublicationDate(article);
  const date = published?.dateOnly || TODAY;
  articleEntries.push({ loc, lastmod: date, priority: '0.6', changefreq: 'weekly', article, published });
}

articleEntries
  .sort((a, b) => (b.published?.timestamp || 0) - (a.published?.timestamp || 0))
  .forEach((entry) => byUrl.set(entry.loc, entry));

const entries = [...byUrl.values()].sort((a, b) => b.lastmod.localeCompare(a.lastmod));
newsDirectory(ROOT, [...byUrl.values()].filter(e=>e.article));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(({ loc, lastmod, changefreq, priority }) => `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap);
const watermarkDir = path.join(ROOT, 'netlify/shared');
fs.mkdirSync(watermarkDir, { recursive: true });
fs.writeFileSync(path.join(watermarkDir, 'sitemap-snapshot.mjs'), `export const sitemapPublishedThrough = ${JSON.stringify(NOW.toISOString())};\n`);
fs.mkdirSync(path.join(ROOT,'seo'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'seo/sitemap-exclusions.json'),JSON.stringify({version:1,generatedAt:NOW.toISOString(),exclusions:decisions.exclusions})+'\n');

const recentNews = entries
  .filter((entry) => entry.article && entry.published)
  .filter((entry) => isAllowed(entry.article, newsCategoryIds, newsCategoryNames, newsCategorySlugs))
  .filter((entry) => entry.published.timestamp >= NEWS_CUTOFF && entry.published.timestamp <= NOW.getTime() + 5 * 60 * 1000)
  .filter((entry) => cleanText(entry.article?.title || '').length > 0)
  .sort((a, b) => b.published.timestamp - a.published.timestamp)
  .slice(0, 1000);

if (recentNews.length === 0 && (!allCategories.length || newsCategoryNames.size > 0 || newsCategoryIds.size > 0)) {
  console.warn('[sitemap] no articles qualified for the 48-hour Google News sitemap');
}

const newsSitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${recentNews.map(({ loc, article, published }) => `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <news:news>\n      <news:publication><news:name>唐人日报</news:name><news:language>zh-cn</news:language></news:publication>\n      <news:publication_date>${published.value}</news:publication_date>\n      <news:title>${escapeXml(readerText(article.title) || '唐人日报新闻')}</news:title>\n    </news:news>\n  </url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(ROOT, 'news-sitemap.xml'), newsSitemap);
console.log(`[sitemap] policy ${ARTICLE_SEARCH_SUBMISSION_POLICY}; generated ${entries.length} canonical URLs; eligible articles ${articleEntries.length}; static hubs ${STATIC_HUBS.length}; immigration knowledge ${IMMIGRATION_KNOWLEDGE_ENTRIES.length}; news ${recentNews.length}; active categories ${categories.length}; all categories ${allCategories.length}; excluded empty title/body ${emptyExcluded}; preserved special topic ${specialTopicPreserved}; excluded duplicate ${duplicateExcluded}`);
