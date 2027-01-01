import {sectionLinks,chronological} from '../shared/news-links.mjs';
import { readerArticle } from "../shared/reader-copy.mjs";
import { publicationUrl, publicArticleData } from "../shared/publication.mjs";
import articleTemplate from "../shared/article-template.mjs";
import { articleSearchSubmission, visibleArticleText, ARTICLE_SEARCH_SUBMISSION_POLICY } from "../shared/article-indexability.mjs";
import { renderArticleTags } from "../../article-tags.mjs";
const SITE = "https://trrb.net";

export const config = { path: ["/article.html", "/*/*"] };

const RESERVED_SECTIONS = new Set([
  "admin", "assets", "config", "data", "netlify", ".netlify", "topic", "immigrate",
  "listing", "article", "feed", "sitemap", "news-sitemap", "robots", "favicon",
  "manifest", "service-worker", "wp-content", "api", "archive", "legal"
]);

const FALLBACK_CATEGORY_SLUGS: Record<string, string> = {
  "重要新闻": "important-news",
  "热门头条": "hot-headlines",
  "美国时政": "us-politics",
  "美国警情": "us-crime",
  "中国官场": "china-officialdom",
  "移民美国": "immigration",
  "庇护百科": "asylum",
  "驱逐快报": "deport",
  "ICE执法动态": "ice",
  "ICE执法": "ice",
  "曝光墙": "expose"
};

const SECTION_ALIASES: Record<string, string> = {
  important: "important-news",
  hot: "hot-headlines",
  politics: "us-politics",
  crime: "us-crime",
  china: "china-officialdom"
};

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escJson(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
}

function clean(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function canonicalSection(value: unknown): string {
  const raw = clean(value);
  return SECTION_ALIASES[raw] || raw;
}


function isoDate(value: unknown): string {
  const d = new Date(String(value || ""));
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function buildDescription(article: any): string {
  const title = clean(article.title) || "唐人日报新闻";
  const summary = visibleArticleText(article.summary);
  const content = visibleArticleText(article.content);
  let description = summary;
  if (description.length < 90 && content && description && content.startsWith(description)) description = content.slice(0,165);
  if (description.length < 90 && content && !description.includes(content)) {
    const remaining = Math.max(0, 165 - description.length - (description ? 1 : 0));
    description = clean(`${description}${description ? " " : ""}${content.slice(0, remaining)}`);
  }
  if (!description) description = `${title}。唐人日报提供最新事实、背景与后续进展。`;
  if (!description.includes(title) && description.length < 115) description = clean(`${title}：${description}`);
  return description.slice(0, 180);
}

function supabaseConfig() {
  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  return { base, key };
}

function dbHeaders(key: string) {
  return { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" };
}

const RETRYABLE_UPSTREAM_STATUS = new Set([408, 429, 500, 502, 503, 504]);

async function fetchSupabaseRows(url: URL, key: string, label: string) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, { headers: dbHeaders(key), cache: "no-store" });
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        continue;
      }
      throw error;
    }
    if (response.ok) return await response.json();
    const error = new Error(`${label} ${response.status}`);
    lastError = error;
    if (attempt === 0 && RETRYABLE_UPSTREAM_STATUS.has(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      continue;
    }
    throw error;
  }
  throw lastError || new Error(`${label} unavailable`);
}

function officialJudgmentReference(line: string): string | null {
  const match = line.match(/^(司法部(?:正式)?裁决(?:原文|全文)|官方(?:裁决|判决)(?:原文|全文|链接)?|法院(?:正式)?判决(?:原文|全文)|判决全文)[：:\s]+(https:\/\/[^\s<>]+)$/u);
  if (!match) return null;
  let uri: URL;
  try { uri = new URL(match[2].replaceAll("&amp;", "&")); } catch { return null; }
  if (uri.protocol !== "https:" || uri.username || uri.password || uri.port) return null;
  const host = uri.hostname.toLowerCase();
  const eoir = /^(?:www\.)?justice\.gov$/.test(host)
    && /^\/eoir\/media\/\d+\/dl\/?$/.test(uri.pathname)
    && /^(?:\?inline=?)?$/.test(uri.search);
  const circuit = /^(?:www\d?\.)?ca(?:[1-9]|10|11|dc|fc)\.uscourts\.gov$/.test(host)
    && /\.pdf$/i.test(uri.pathname) && !uri.search;
  const govinfo = /^(?:www\.)?govinfo\.gov$/.test(host)
    && /^\/content\/pkg\/USCOURTS-[^/]+\/pdf\/[^/]+\.pdf$/i.test(uri.pathname) && !uri.search;
  if (!eoir && !circuit && !govinfo) return null;
  return '<p class="article-judgment-reference"><a href="' + esc(uri.href)
    + '" target="_blank" rel="noopener noreferrer">' + esc(match[1]) + '</a></p>';
}

const ARTICLE_SOURCE_LABEL = /^(?:[一二三四五六七八九十]+、)?(?:报道来源|新闻来源|信息来源|主要来源|资料来源|参考来源|相关来源|参考资料(?:链接)?|参考链接|补充资料|报道资料|资料入口|相关链接|裁判资料|官方资料参考|来源链接|文章来源|本文来源|内容来源|数据来源|原始来源|官方来源|官方(?:原文(?:链接)?|链接)|来源|原文链接|原始链接|原帖|X原帖|Sources?|References?)(?:与核验情况)?(?=\s*(?:$|[:：]|https?:\/\/))/i;
const ARTICLE_SOURCE_LINK = /^(?:(?:[-*•]\s*)?[^。！？；]{1,42}[\s：:])?https?:\/\/[^\s<>]+$/iu;
const ARTICLE_CREDIT = /^(?:封面|配图|摄影|图片|授权全文)/;
const ARTICLE_SERVICE_LINK = /^(?:报名|注册|预约|提交申请|申请入口|求助|举报|拨打|捐款入口|官方账号)[：:\s]|(?:如下|可通过|请访问|请前往|可访问|见下)[：:\s]/;
const ARTICLE_INLINE_SOURCE = /(?:(?:\s+|(?<=[。！？]))原帖\s+|(?<=[。！？])\s*(?:[一二三四五六七八九十]+、)?(?:(?:详情)?(?:详见|请参阅|可查阅)|详细)?\s*(?:官方(?:判决全文|原文|文件)|原文)(?:链接)?\s*(?:[：:]|见)?\s*)https?:\/\/[^\s。！？）)]+[。！]?(?=[）)]?$)/i;
const ARTICLE_MARKDOWN_SOURCE = /(?:\s*[（(]\s*(?:来源[：:]\s*)?\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)\s*[）)])$/i;
const ARTICLE_STANDALONE_MARKDOWN_LINK = /^(?:[-*•]\s*)?\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)[。.]?$/i;

function omitArticleSourceBlocks(html: string): string {
  let inSourceList = false;
  return html.replace(/<(p|h[2-6])>([^<>]*)<\/\1>|<figure\b[^>]*>[\s\S]*?<\/figure>/gi, (block, _tag, text) => {
    if (typeof text !== "string") {
      inSourceList = false;
      return block;
    }
    const line = text.trim().replace(/^[#*【（(]+\s*|[】）)*]+$/g, "");
    const judgmentReference = officialJudgmentReference(line);
    if (judgmentReference) { inSourceList = false; return judgmentReference; }
    const label = line.match(ARTICLE_SOURCE_LABEL);
    if (label) {
      const rest = line.slice(label[0].length).replace(/^[\s：:]+/, "");
      inSourceList = !rest || ARTICLE_SOURCE_LINK.test(rest) || /^(?:补充资料|裁判资料)$/.test(label[0]);
      if (label[0] === "数据来源" && /。.+/.test(rest)) {
        return "<p>" + rest.slice(rest.indexOf("。") + 1) + "</p>";
      }
      return "";
    }
    if (ARTICLE_CREDIT.test(line)) return block;
    if (ARTICLE_SERVICE_LINK.test(line)) {
      inSourceList = false;
      return block;
    }
    if (inSourceList && /^(?:[-*•]\s+|\d+[.)、]\s*)/.test(line)) return "";
    if (ARTICLE_SOURCE_LINK.test(line)) {
      if (!inSourceList && !/^(?:完整报道|【?媒体】?|\[媒体\]|https?:\/\/)/i.test(line) && /\shttps?:\/\/t\.co\/\S+$/i.test(text)) {
        return block.replace(text, text.replace(/\shttps?:\/\/t\.co\/\S+$/i, ""));
      }
      return "";
    }
    if (ARTICLE_STANDALONE_MARKDOWN_LINK.test(line)) return "";
    let withoutInlineSource = text.replace(ARTICLE_INLINE_SOURCE, "").replace(ARTICLE_MARKDOWN_SOURCE, "");
    if (text.startsWith("【官方依据与核验范围】")) {
      withoutInlineSource = withoutInlineSource.replace(/(?:完整原文|先例索引)[：:]\s*https?:\/\/[^\s。]+[ \t]*。?/gi, "");
    }
    if (withoutInlineSource !== text) return block.replace(text, withoutInlineSource);
    inSourceList = false;
    return block;
  });
}

const ARTICLE_SELECT = "publication_path,publication_html,publication_revision,publication_updated_at,id,title,slug,summary,content,category_id,category_name,topic_key,cover_image,image_alt,source_url,seo_keywords,author,status,visibility,published_at,created_at,metadata";

async function getArticleById(id: string) {
  const { base, key } = supabaseConfig();
  if (!base || !key || !id) return null;
  const url = new URL(`${base}/rest/v1/articles`);
  url.searchParams.set("select", ARTICLE_SELECT);
  url.searchParams.set("id", `eq.${id}`);
  url.searchParams.set("status", "eq.published");
  url.searchParams.set("visibility", "eq.public");
  url.searchParams.set("hidden_at", "is.null");
  url.searchParams.set("archived_at", "is.null");
  url.searchParams.set("published_at", `lte.${new Date().toISOString()}`);
  url.searchParams.set("limit", "1");
  const rows = await fetchSupabaseRows(url, key, "Supabase article id");
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

async function getArticleBySlug(slug: string) {
  const { base, key } = supabaseConfig();
  if (!base || !key || !slug) return null;
  const url = new URL(`${base}/rest/v1/articles`);
  url.searchParams.set("select", ARTICLE_SELECT);
  url.searchParams.set("slug", `eq.${slug}`);
  url.searchParams.set("status", "eq.published");
  url.searchParams.set("visibility", "eq.public");
  url.searchParams.set("hidden_at", "is.null");
  url.searchParams.set("archived_at", "is.null");
  url.searchParams.set("published_at", `lte.${new Date().toISOString()}`);
  url.searchParams.set("order", "published_at.desc.nullslast,created_at.desc");
  url.searchParams.set("limit", "1");
  const rows = await fetchSupabaseRows(url, key, "Supabase article slug");
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

let archiveIndexPromise: Promise<string | null> | null = null;
async function archiveIndex(request: Request): Promise<string | null> {
  if (!archiveIndexPromise) {
    archiveIndexPromise = fetch(new URL("/articles-home-index.js", request.url), { headers: { Accept: "application/javascript,text/plain,*/*" } })
      .then(async (response) => response.ok ? await response.text() : null)
      .catch(() => null);
  }
  return archiveIndexPromise;
}
async function archiveHasId(request: Request, id: string): Promise<boolean | null> {
  if (!/^\d+$/.test(id)) return false;
  const source = await archiveIndex(request);
  if (source == null) return null;
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`"id"\\s*:\\s*"${escaped}"`).test(source);
}

async function getCategorySlug(article: any): Promise<string> {
  const topic = clean(article?.topic_key).toLowerCase();
  if (topic === "trump") return "trump";
  if (topic === "ice") return "ice";

  const fallback = FALLBACK_CATEGORY_SLUGS[clean(article?.category_name)] || "";
  const { base, key } = supabaseConfig();
  if (!base || !key) return canonicalSection(fallback || "news");

  const url = new URL(`${base}/rest/v1/categories`);
  url.searchParams.set("select", "slug");
  if (article?.category_id) url.searchParams.set("id", `eq.${article.category_id}`);
  else if (article?.category_name) url.searchParams.set("name", `eq.${article.category_name}`);
  else return canonicalSection(fallback || "news");
  url.searchParams.set("is_active", "eq.true");
  url.searchParams.set("limit", "1");

  try {
    const rows = await fetchSupabaseRows(url, key, "Article category unavailable:");
    const slug = clean(Array.isArray(rows) && rows[0] ? rows[0].slug : "");
    return canonicalSection(slug || fallback || "news");
  } catch (error) {
    throw error;
  }
}

async function canonicalFor(article: any): Promise<string> {
  const pinned = publicationUrl(article);
  if (pinned) return pinned;
  const section = canonicalSection(await getCategorySlug(article));
  const slug = clean(article?.slug) || clean(article?.id);
  return `${SITE}/${encodeURIComponent(section)}/${encodeURIComponent(slug)}`;
}

function sectionPresentation(article: any, canonical: string) {
  const current = clean(article.category_name);
  if (current === '移民美国知识库' || current.startsWith('移民美国·')) return {href: '/immigrate/#editorial-reading', label: '移民美国知识库'};
  if (!current && !article.category_id || current === '重要新闻') return {href:'/', label:'新闻'};
  if (['ICE与警情','美国执法与警情','ICE执法追踪','ICE新闻'].includes(current)) return {href:'/iceandpolice', label:'ICE执法与警情'};
  if (current === 'ICE执法与警情') return {href: '/iceandpolice', label: 'ICE执法与警情'};
  // Editorial category controls presentation; pinned URLs remain stable for SEO.
  const categoryRoutes: Record<string, string> = {
    "中国热门头条": "hot-headlines", "热门头条": "hot-headlines",
    "美国时政": "us-politics", "中国政治": "china-politics",
    "重要新闻": "important-news", "ICE": "iceandpolice",
    "ICE执法动态": "iceandpolice", "ICE执法": "iceandpolice",
    "美国警情": "iceandpolice", "驱逐快报": "iceandpolice"
  };
  const editorialRoute = categoryRoutes[current];
  if (editorialRoute) return { href: `/${editorialRoute}`, label: editorialRoute === "iceandpolice" ? "ICE执法与警情" : current === "热门头条" ? "中国热门头条" : current };
  const slug = decodeURIComponent(new URL(canonical).pathname.split("/").filter(Boolean)[0] || "news");
  const labels: Record<string, string> = {
    "hot-headlines": "中国热门头条", "us-politics": "美国时政",
    "iceandpolice": "ICE执法与警情", "china-politics": "中国政治",
    "trump": "特朗普实时动态", "ice": "ICE执法动态",
    "important-news": "重要新闻", "us-crime": "美国警情",
    "china-officialdom": "中国官场", "immigration": "移民美国",
    "asylum": "庇护百科", "deport": "驱逐快报", "news": "新闻"
  };
  const category = clean(article.category_name) || "新闻";
  return { href: `/${encodeURIComponent(slug)}`, label: labels[slug] || (category === "热门头条" ? "中国热门头条" : category) };
}

function authorSchema(value: unknown) {
  const name = clean(value) || "唐人日报编辑部";
  const editorial = /^(?:唐人日报(?:编辑部)?|编辑部|Tang Ren Daily)$/i.test(name);
  const organization = editorial || /编辑部|日报|新闻社|通讯社|工作室|团队|美国之音|路透社|新华社|央视|\b(?:news|daily|Reuters|Associated Press|VOA|AFP|CNN|BBC)\b/i.test(name);
  // Do not invent an author biography URL for a contributor without one.
  return editorial ? { "@type": "Organization", name, url: `${SITE}/#about` }
    : { "@type": organization ? "Organization" : "Person", name };
}

function coverUrl(article:any) {
  const raw=clean(article.cover_image);
  if (!raw) return "";
  try {
    const u=new URL(raw,SITE);
    return /^https?:$/.test(u.protocol)&&!u.username&&!u.password ? u.href : "";
  } catch {return ""}
}
function injectHead(html: string, article: any, canonical: string, prettyRoute: boolean, indexable: boolean) {
  const title = clean(article.title) || "唐人日报新闻";
  const summary = buildDescription(article);
  const section = sectionPresentation(article, canonical);
  const category = section.label;
  const displayCategory = section.label;
  const published = isoDate(article.published_at || article.created_at);
  const image = coverUrl(article) || `${SITE}/trrb-logo-cropped.webp`;
  const socialImage = image.startsWith("https://pbs.twimg.com/")
    ? `${SITE}/.netlify/images?url=${encodeURIComponent(image)}&w=1200&h=630&fit=cover&fm=jpg`
    : image;
  const keywords = clean(article.seo_keywords) || [category, title, "唐人日报", "美国华人"].join(",");
  const robots = indexable
    ? "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"
    : "noindex,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": `${canonical}#article`,
    headline: title,
    description: summary,
    ...(coverUrl(article) ? { image: [image], thumbnailUrl: image } : {}),
    url: canonical,
    isAccessibleForFree: true,
    ...(article.seo_keywords ? {keywords:clean(article.seo_keywords)} : {}),
    datePublished: published,
    dateModified: isoDate(article.publication_updated_at || article.published_at || article.created_at),
    articleSection: category,
    inLanguage: "zh-CN",
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    author: authorSchema(article.author),
    publisher: {
      "@type": "NewsMediaOrganization",
      name: "唐人日报",
      url: SITE,
      logo: { "@type": "ImageObject", url: `${SITE}/trrb-logo-cropped.webp` }
    }
  };
  const sectionUrl = `${SITE}${section.href}`;
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "唐人日报", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: category, item: sectionUrl },
      { "@type": "ListItem", position: 3, name: title, item: canonical }
    ]
  };
  const seo = `
    ${prettyRoute ? '<base href="/" />' : ""}
    <title>${esc(title)}｜唐人日报</title>
    <meta name="description" content="${esc(summary)}" />
    <meta name="keywords" content="${esc(keywords)}" />
    <meta name="robots" content="${robots}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <link rel="alternate" type="application/rss+xml" title="唐人日报 RSS" href="${SITE}/feed.xml" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="唐人日报" />
    <meta property="og:title" content="${esc(title)}｜唐人日报" />
    <meta property="og:description" content="${esc(summary)}" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:image" content="${esc(socialImage)}" />
    <meta property="article:published_time" content="${published}" />
    <meta property="article:modified_time" content="${esc(schema.dateModified)}" />
    <meta property="og:image:alt" content="${esc(clean(article.image_alt)||title)}" />
    <meta property="article:section" content="${esc(displayCategory)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@tangrenribao" />
    <meta name="twitter:title" content="${esc(title)}｜唐人日报" />
    <meta name="twitter:description" content="${esc(summary)}" />
    <meta name="twitter:image" content="${esc(socialImage)}" />
    <script type="application/ld+json" data-trrb-edge-schema>${escJson(schema)}</script>
    <script type="application/ld+json" data-trrb-edge-breadcrumb>${escJson(breadcrumb)}</script>`;

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name=["']description["'][^>]*>/i, "")
    .replace(/<meta\s+name=["']robots["'][^>]*>/i, "")
    .replace(/<link\s+rel=["']canonical["'][^>]*>/i, "")
    .replace(/<link\s+rel=["']alternate["'][^>]*>/i, "")
    .replace(/<base\s+href=["'][^"']*["'][^>]*>/i, "")
    .replace(/<\/head>/i, `${seo}\n  </head>`);
}

// Rank within the already-public archive, keeping recent section links as fallback.
function terms(value:string) {
  const words=new Set<string>();
  for (const part of value.toLowerCase().match(/[a-z][a-z0-9-]{2,}|[\u3400-\u9fff]{2,}/g)||[]) {
    if (/^[a-z]/.test(part)) words.add(part);
    else for(let i=0;i<part.length-1;i++) {
      const pair=part.slice(i,i+2);
      if(!/^(网友|美国|中国|表示|发布|男子|女子|当地|警方|一名|消息|根据|事件|报道)$/.test(pair)) words.add(pair);
      if(i+3<=part.length) words.add(part.slice(i,i+3));
    }
  }
  return words;
}
export function directoryStories(canonical: string, groups: Record<string, any[]> = sectionLinks, title="", lead="") {
  const current = new URL(canonical);
  const section = current.pathname.split('/')[1];
  const seen = new Set([current.href]);
  const keys=terms(title);
  const prefix=visibleArticleText(lead).slice(0,165).replace(/^唐人日报\d+月\d+日讯[：:]/,'');
  const contextKeys=terms(prefix);

  return (Object.hasOwn(groups,section) ? groups[section] : []).filter(row => {
    try {
      const target = new URL(row.canonical_url);
      if (target.origin !== SITE || target.username || target.password || target.hash || target.search ||
          target.pathname.split('/')[1] !== section || (title && row.title===title) || !row.title || seen.has(target.href)) return false;
      seen.add(target.href);
      return true;
    } catch {return false}
  }).map(row=>{
    let score=0;
    for(const k of terms(row.title)){
      if(keys.has(k))score+=k.length>2?4:1;
      if(contextKeys.has(k))score+=k.length>2?3:0.4;
    }
    if(row.pair===current.pathname||row.pairs?.includes(current.pathname))score+=1000;
    return {row,score};
  }).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.row);
}

// Deterministic archive neighbors without a per-page database query.
let positions: Map<string,number> | undefined;
export function neighborLinks(canonical:string, rows:string[][]=chronological) {
  let route = new URL(canonical).pathname;
  try { route=decodeURI(route); } catch {}
  if (rows===chronological && !positions) positions=new Map(rows.map(([slug],i)=>[slug,i]));
  const index=rows===chronological ? positions?.get(route) : rows.findIndex(r=>r[0]===route);
  if (index==null || index<0) return "";
  const link=(i:number,rel:string,label:string)=>{
    if (!rows[i]) return "";
    const [path,title]=rows[i];
    if (!/^\/[a-z0-9-]+\/[^/?#\\]+$/.test(path) || path===route) return "";
    const target=new URL(path,SITE);
    if (target.origin!==SITE) return "";
    return `<a class="article-neighbor" rel="${rel}" href="${esc(target.href)}"><span>${label}</span><strong>${esc(title)}</strong></a>`;
  };
  return link(index-1,"prev","上一篇")+link(index+1,"next","下一篇");
}

function storyGallery(article: any): string {
  const meta = article?.metadata && typeof article.metadata === "object" ? article.metadata : {};
  const rows = Array.isArray(meta.gallery) ? meta.gallery : [];
  const captions = Array.isArray(meta.gallery_captions) ? meta.gallery_captions : [];
  const cover = clean(article?.cover_image);
  const allowed = /^https:\/\/(?:pbs\.twimg\.com\/media\/[A-Za-z0-9_-]+\.jpg|ci\.xiaohongshu\.com\/(?:oss-ae\/)?notes_pre_post\/[A-Za-z0-9_-]+\?imageView2\/2\/w\/1100\/format\/jpg|fwiznbpsqkfgkvyznebz\.supabase\.co\/storage\/v1\/object\/public\/article-images\/[A-Za-z0-9._~%-]+)$/;
  const publisherImage = /^https:\/\/(?:np-newspic\.dfcfw\.com\/download\/D\d+_w\d+h\d+\.jpg|oss-kbw\.hbjt\.com\.cn\/(?:front-upload\/image\/jpeg|article\/\d{4}\/\d{2})\/[a-f0-9-]{36}\.jpg\?\d+\*\d+&x-oss-process=style\/tb_720)$/;
  return rows.map((src: string, index: number) => {
    if (typeof src !== "string" || src === cover || (!allowed.test(src) && !publisherImage.test(src))) return "";
    const caption = clean(captions[index]).slice(0, 80);
    return `<figure class="article-shot"><img class="article-image" src="${esc(src)}" alt="${esc(caption || clean(article.title))}" loading="lazy" decoding="async" /><figcaption>${esc(caption)}</figcaption></figure>`;
  }).join("");
}

function injectBody(html: string, article: any, canonical: string, stories: any[] = []) {
  const title = clean(article.title) || "唐人日报新闻";
  const section = sectionPresentation(article, canonical);
  const displayCategory = section.label;
  const author = clean(article.author) || "唐人日报编辑部";
  const sectionHref = section.href;
  const published = isoDate(article.published_at || article.created_at);
  const publishedLabel = new Intl.DateTimeFormat("zh-CN", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(published));
  const content = String(visibleArticleText(article.content) ? article.content : article.summary || "").trim();
  const paragraphs = content.split(/\n{2,}|\r?\n/).map((p) => clean(p)).filter(Boolean);
  const image = coverUrl(article);
  const topic = clean(article.topic_key).toLowerCase();
  const topicTimeline = topic === "ren-zhengfei"
    ? `<aside class="article-topic-timeline"><a href="/ren-zhengfei"><b>任正非新闻时间线</b><span>按时间查看全部相关新闻 →</span></a></aside>`
    : "";
  const inlineCover = image && article.publication_revision &&
    article.publication_html?.includes('<img src="' + esc(clean(article.cover_image)) + '"');
  const prerender = `<a class="back-link" href="/">返回首页</a>
      <header class="article-header">
        <a class="tag" href="${esc(sectionHref)}">${esc(displayCategory)}</a>
        <h1>${esc(title)}</h1>
        <div class="story-meta">${esc(author)} · <time datetime="${published}">${esc(publishedLabel)}（纽约时间）</time></div>
      </header>
      ${topicTimeline}
      ${image && !inlineCover ? `<img class="article-image" src="${esc(image)}" loading="eager" fetchpriority="high" alt="${esc(title)}" />` : ""}
      ${image && article.metadata?.news_style === "net-photo-v1" && !/^网图/.test(clean(article.content)) ? `<div class="article-photo-credit">网图</div>` : ""}
      ${storyGallery(article)}
      <div class="article-body">${omitArticleSourceBlocks(article.publication_revision && article.publication_html != null ? article.publication_html : paragraphs.map((p) => `<p>${esc(p)}</p>`).join(""))}</div>
      ${renderArticleTags(article.seo_keywords, esc)}
      ${stories.length ? `<nav class="article-section-stories" aria-label="同栏目报道"><h2>同栏目延伸阅读</h2><ul>${stories.map((row) => `<li><a href="${esc(row.canonical_url)}">${esc(row.title)}</a></li>`).join("")}</ul></nav>` : ""}
      <p class="archive-browse"><a href="/archive/news/">按月份浏览往期新闻</a></p>
      <nav class="article-neighbors" aria-label="上一篇和下一篇">${neighborLinks(canonical)}</nav>
      <section class="related-news" hidden><h2>延伸阅读</h2><div class="related-carousel" aria-label="延伸阅读文章"><div class="related-track"></div></div></section>`;
  const data = `<script id="trrb-prerendered-article" type="application/json">${escJson(publicArticleData(article))}</script>`;
  return html
    .replace(/<article class="container article-page" id="article-root">[\s\S]*?<\/article>/i,
      ()=>`<article class="container article-page" id="article-root" data-prerendered="true" data-article-id="${esc(article.id)}">${prerender}</article>${data}`)
    .replace(/<body>/i, `<body data-canonical="${esc(canonical)}">`);
}

function disableLegacyClientLoaders(html: string): string {
  return html
    .replace(/<script\s+src=["'](?:\.\/|\/)articles-home-index\.js[^"']*["'][^>]*><\/script>/i, "")
    .replace(/<script\s+src=["'](?:\.\/|\/)article\.js[^"']*["'][^>]*><\/script>/i, "")
    .replace(/<script\s+src=["'](?:\.\/|\/)article-index-guard\.js[^"']*["'][^>]*><\/script>/i, "")
    .replace(/<script\s+src=["'](?:\.\/|\/)article-seo\.js[^"']*["'][^>]*><\/script>/i, "");
}

function notFoundHtml() {
  return `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>文章不存在 - 唐人日报</title><meta name="robots" content="noindex,nofollow,noarchive"></head><body><main><h1>文章不存在</h1><p>该文章已删除、下线或链接无效。</p><p><a href="${SITE}/">返回唐人日报首页</a></p></main></body></html>`;
}

function goneHtml(id: string) {
  return `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>旧文章已下线 - 唐人日报</title><meta name="robots" content="noindex,nofollow,noarchive"></head><body><main><h1>旧文章已下线</h1><p>旧版文章 ${esc(id)} 未找到可恢复的正文或新网址，该链接已停止提供。</p><p><a href="${SITE}/">返回唐人日报首页</a></p></main></body></html>`;
}

function gone(id: string, reason: string) {
  return new Response(goneHtml(id), {
    status: 410,
    headers: {
      "content-type": "text/html; charset=UTF-8",
      "cache-control": "public, max-age=300",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "x-trrb-retired-article": reason
    }
  });
}

function redirect(destination: string, reason: string) {
  return new Response(null, {
    status: 301,
    headers: {
      Location: destination,
      "Cache-Control": "public, max-age=300",
      "X-TRRB-Article-Redirect": reason
    }
  });
}

function routeParts(pathname: string) {
  let decoded = pathname;
  try { decoded = decodeURIComponent(pathname); } catch {}
  const parts = decoded.split("/").filter(Boolean);
  if (parts.length !== 2) return null;
  const [section, slug] = parts;
  if (!section || !slug || slug === "feed" || RESERVED_SECTIONS.has(section.toLowerCase())) return null;
  if (section.toLowerCase() === "ice" && slug.toLowerCase() === "news") return null;
  if (/\.[a-z0-9]{1,8}$/i.test(slug)) return null;
  return { section, slug };
}

function temporaryArticleFailure(request: Request): Response {
  return new Response(request.method === "HEAD" ? null : "Article temporarily unavailable. Please retry.", {
    status: 503,
    headers: {"Content-Type":"text/plain; charset=utf-8", "Cache-Control":"no-store", "Retry-After":"120", "X-TRRB-Prerender":"lookup-unavailable"}
  });
}

export default async (request: Request, context: any) => {
  if (request.method !== "GET" && request.method !== "HEAD") return context.next();

  const url = new URL(request.url);
  if (url.pathname === "/article.html" && url.searchParams.get("__trrb_article_template") === "1") {
    return context.next();
  }

  // WordPress archive/system routes belong to 01-wordpress-archive-retire.
  // Never reinterpret their trailing page number as a historical article ID.
  if (/^\/(?:page|author|tag|search|category)(?:\/|$)/i.test(url.pathname)
    || /^\/20\d{2}(?:\/|$)/i.test(url.pathname)
    || /^\/feed\/?$/i.test(url.pathname)) {
    return context.next();
  }

  try {
    if (url.pathname === "/article.html") {
      const id = clean(url.searchParams.get("id"));
      if (!id) {
        return new Response(notFoundHtml(), {
          status: 404,
          headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "x-robots-tag": "noindex" }
        });
      }

      // The dedicated legacy query guard resolves WordPress IDs and archives.
      // Never send numeric IDs to the UUID column or retire them before that guard.
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id)) return context.next();

      const article = await getArticleById(id);
      if (article) {
        const canonical = await canonicalFor(article);
        return redirect(canonical, "legacy-query-to-pretty");
      }

      return new Response(notFoundHtml(), {
        status: 404,
        headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "x-robots-tag": "noindex" }
      });
    }

    const parts = routeParts(url.pathname);
    if (!parts) return context.next();

    if(parts.section==="chinese-community") return context.next();
    const shortRoute = parts.section === 'a';
    if (shortRoute && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(parts.slug)) {
      return new Response(notFoundHtml(), {status: 404, headers: {'content-type':'text/html; charset=UTF-8', 'cache-control':'no-store', 'x-robots-tag':'noindex'}});
    }
    let article = shortRoute ? await getArticleById(parts.slug.toLowerCase()) : await getArticleBySlug(parts.slug);
    if (!article && parts.section==='hot-headlines' && parts.slug==='rolling-hot-213511870225331824') article=await getArticleById('9a600a71-77ee-45e6-a2a1-71bbaf9f23fd');
    // Older links used the source account name. Resolve only the same public
    // post after the original slug has missed; never redirect by title similarity.
    const oldPost=!article && parts.section==="hot-headlines" && parts.slug.match(/^li-teacher-x-(\d{17,20})$/);
    if (oldPost) {
      const migrated=await getArticleBySlug("rolling-hot-"+oldPost[1]);
      if (migrated && new RegExp("^https?://(?:www\\.)?(?:x\\.com|twitter\\.com)/whyyoutouzhele/status/"+oldPost[1]+"(?:[/?#]|$)","i").test(migrated.source_url||"")) {
        const destination=await canonicalFor(migrated);
        if (new URL(destination).pathname!==url.pathname.replace(/\/$/,"")) return redirect(destination,"renamed-source-post");
      }
    }
    if (!article && !shortRoute && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(parts.slug)) article = await getArticleById(parts.slug);
    if (!article && /^(?:wp-)?\d+$/i.test(parts.slug)) {
      const legacy = new URL('/article.html', url.origin);
      legacy.searchParams.set('id', parts.slug);
      return redirect(legacy.toString(), 'archived-id-to-legacy-validator');
    }
    if (!article) {
      if (shortRoute) return new Response(notFoundHtml(), {status: 404, headers: {'content-type':'text/html; charset=UTF-8', 'cache-control':'no-store', 'x-robots-tag':'noindex'}});
      return context.next();
    }

    const canonical = await canonicalFor(article);
    const canonicalPath = new URL(canonical).pathname;
    if (!shortRoute && url.pathname.replace(/\/$/, "") !== canonicalPath.replace(/\/$/, "")) {
      return redirect(canonical, "pretty-path-normalize");
    }

    // Use build-time public links, never a same-section query during a page view.
    const stories = directoryStories(canonical, sectionLinks, article.title,article.content||article.summary||"");
    const eligibility = articleSearchSubmission(article);
    // Resolve canonical routes and editorial eligibility against the stored row.
    // Use the same reader-facing copy for markup, schema and page hydration.
    const display = readerArticle(article);
    let html = articleTemplate.replace(/article-live-neighbors\.js\?v=[\w.-]+/g,'article-live-neighbors.js?v=20261228-archive');
    html = injectHead(html, display, canonical, true, eligibility.submit);
    html = injectBody(html, display, canonical, stories.map(readerArticle));
    html = disableLegacyClientLoaders(html);

    const headers = new Headers();
    headers.set("content-type", "text/html; charset=UTF-8");
    headers.delete("content-length");
    headers.delete("etag");
    headers.delete("last-modified");
    headers.set("cache-control", "public, max-age=0, must-revalidate");
    headers.set("netlify-cdn-cache-control", "no-store");
    headers.set("cdn-cache-control", "no-store");
    headers.set("x-trrb-publication-revision", article.publication_revision || "legacy");
    headers.set("x-trrb-prerender", "article-edge-v4-archive-410-ice-safe");
    headers.set("link", `<${canonical}>; rel=\"canonical\"`);
    headers.set("x-trrb-indexability-policy", ARTICLE_SEARCH_SUBMISSION_POLICY);
    headers.set("x-trrb-indexability", eligibility.reason || "eligible");
    if (!eligibility.submit) headers.set("x-robots-tag", "noindex, follow");
    else headers.delete("x-robots-tag");

    return new Response(request.method === "HEAD" ? null : html, { status: 200, headers });
  } catch (error) {
    console.error("article prerender failed", error);
    return temporaryArticleFailure(request);
  }
};
