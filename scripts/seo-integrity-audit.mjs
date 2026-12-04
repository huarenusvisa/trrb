#!/usr/bin/env node
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SKIP_DIRS = new Set([".git", "node_modules", ".netlify"]);
const SKIP_HTML_PREFIXES = ["admin/", "trrb_admin_v1/"];
const EXTERNAL_PRODUCT_PREFIXES = ["asylumjudge/", "immigration-judge-approval-rate/", "jobs/", "huarengongzuo/"];
// ACCOUNT_PROFILE_SHELLS_NOINDEX_V1: session/private center and query-dependent profile shells.
const ACCOUNT_PROFILE_SHELLS = new Set(["user/index.html", "user/center/index.html"]);
const INTENTIONAL_NOINDEX_HTML = new Set([
  ...ACCOUNT_PROFILE_SHELLS,
  "404.html", "delete-account.html", "expose.html", "health.html", "thanks.html", "reset-password/index.html"
]);
const DYNAMIC_SEO_HTML = new Set(["article.html", "listing.html", "legal/detail.html"]);
const STRICT_INDEXABLE_SEO_GATE = "STRICT_INDEXABLE_SEO_GATE_V2";
// These exact routes are served by a registered Edge collection renderer.
// Validate the handler below rather than treating every /topic/* path as valid.
const EDGE_COLLECTION_ROUTES = new Set(["bia", "xijinping", "china-politics", "iceandpolice", "midterm-elections"]);
const ROUTE_PREFIXES = new Set([
  "ice", "iceandpolice", "trump", "immigrate", "important-news", "hot-headlines", "us-politics", "compare",
  "china-politics", "chinese-community", "us-crime", "china-officialdom", "asylum", "asylumjudge", "immigration", "deport", "expose", "community", "jobs", "niulai", "ershou", "news"
]);
const FORBIDDEN_SITEMAP_ROUTES = [
  /https:\/\/trrb\.net\/user(?:\/|[?<]|$)/i,
  /https:\/\/trrb\.net\/niulai(?:\/|[?<]|$)/i,
  /https:\/\/trrb\.net\/people(?:\/|[?<]|$)/i,
  /https:\/\/trrb\.net\/expose(?:\/|\?|<|$)/i,
  /https:\/\/trrb\.net\/(?:thanks|delete-account)\.html(?:\?|<|$)/i,
  /https:\/\/trrb\.net\/(?:uscis|dhs|cbp|visa|world)(?:\/|\?|<|$)/i
];
const errors = [];
const warnings = [];
const checked = { html: 0, links: 0, images: 0, scripts: 0, styles: 0 };

async function walk(dir = ROOT) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else out.push(full);
  }
  return out;
}

function rel(file) { return path.relative(ROOT, file).replaceAll(path.sep, "/"); }
function cleanUrl(value) {
  return String(value || "").trim().replace(/&amp;/g, "&").split("#")[0].split("?")[0];
}
function isExternal(value) {
  return /^(?:https?:|mailto:|tel:|data:|javascript:|blob:|\/\/)/i.test(value);
}
function localTarget(fromFile, raw) {
  // Netlify Image CDN is a runtime endpoint, not a file in the publish directory.
  // Keep validating its local source so a missing original still fails the gate.
  if (cleanUrl(raw) === "/.netlify/images") {
    const source = new URL(String(raw).replace(/&amp;/g, "&"), "https://trrb.net").searchParams.get("url");
    if (!source || cleanUrl(source) === "/.netlify/images") return ".netlify/invalid-image-source";
    if (/^https:\/\//i.test(source)) return null;
    if (!source.startsWith("/") || source.startsWith("//")) return ".netlify/invalid-image-source";
    return localTarget(fromFile, source);
  }
  const clean = cleanUrl(raw);
  if (!clean || isExternal(clean)) return null;
  if (clean === "/") return "index.html";
  let target = clean.startsWith("/") ? clean.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(rel(fromFile)), clean));
  if (target.endsWith("/")) target += "index.html";
  return target.replace(/^\.\//, "");
}
async function exists(target) {
  try { return (await stat(path.join(ROOT, target))).isFile(); }
  catch { return false; }
}
function tagValues(html, tag, attr) {
  const values = [];
  const tagRe = new RegExp(`<${tag}\\b[^>]*>`, "gi");
  for (const match of html.matchAll(tagRe)) {
    const attrRe = new RegExp(`\\b${attr}\\s*=\\s*["']([^"']+)["']`, "i");
    const found = match[0].match(attrRe);
    if (found) values.push(found[1]);
  }
  return values;
}
function has(html, re) { return re.test(html); }
function isCleanRouteTarget(target) {
  if (!target) return false;
  const route = target.endsWith("/index.html") ? target.slice(0, -"/index.html".length) : target;
  if (path.posix.extname(route)) return false;
  const first = route.split("/").filter(Boolean)[0] || "";
  return ROUTE_PREFIXES.has(first) || EDGE_COLLECTION_ROUTES.has(route);
}

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function redirectRoutePattern(route) {
  const parts = route.split("/");
  const body = parts.map((part) => {
    if (part === "*" || /^:[A-Za-z][\w-]*$/.test(part)) return "[^?]*";
    return escapeRegex(part);
  }).join("/");
  return new RegExp(`^${body}/?$`);
}
async function loadInternalRedirectMatchers() {
  try {
    const source = await readFile(path.join(ROOT, "_redirects"), "utf8");
    const routes = [];
    for (const rawLine of source.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const tokens = line.split(/\s+/);
      if (tokens.length < 3) continue;
      const status = tokens[tokens.length - 1];
      const target = tokens[tokens.length - 2];
      if (!/^(?:200|301)!?$/.test(status) || !target.startsWith("/")) continue;
      let sourceRoute = tokens[0];
      if (/^https?:\/\//i.test(sourceRoute)) {
        try { sourceRoute = new URL(sourceRoute).pathname; } catch { continue; }
      }
      sourceRoute = cleanUrl(sourceRoute);
      if (!sourceRoute.startsWith("/")) continue;
      routes.push(redirectRoutePattern(sourceRoute));
    }
    return routes;
  } catch {
    return [];
  }
}
function isRedirectBacked(raw, matchers) {
  const route = cleanUrl(raw);
  return route.startsWith("/") && matchers.some((pattern) => pattern.test(route));
}

const collectionHandler = await readFile(path.join(ROOT, "netlify/edge-functions/xi-topic.ts"), "utf8");
for (const route of EDGE_COLLECTION_ROUTES) {
  if (!collectionHandler.includes(`"/${route}":`) || !collectionHandler.includes("export const config") || !collectionHandler.match(/export const config\s*=\s*\{ path:\s*\[([^\]]+)\]/)?.[1]?.includes(`"/${route}"`)) {
    errors.push(`Edge collection route has no registered handler: /${route}`);
  }
}
const files = await walk();
const internalRedirectMatchers = await loadInternalRedirectMatchers();
const htmlFiles = files.filter((f) => f.endsWith(".html") && !/(?:^|\/)google[a-z0-9]+\.html$/i.test(rel(f)));

for (const file of htmlFiles) {
  const name = rel(file);
  const html = await readFile(file, "utf8");
  checked.html++;
  const publicPage = !SKIP_HTML_PREFIXES.some((prefix) => name.startsWith(prefix));
  const is404 = name === "404.html";

  if (publicPage) {
    if (!has(html, /<html\b[^>]*\blang=["'][^"']+["']/i)) errors.push(`${name}: 缺少 html lang`);
    if (!has(html, /<title>[^<]{3,}<\/title>/i)) errors.push(`${name}: 缺少有效 title`);
    const dynamicSeo = DYNAMIC_SEO_HTML.has(name) || /article-seo\.js|listing-seo\.js/.test(html);
    const externalProduct = EXTERNAL_PRODUCT_PREFIXES.some((prefix) => name.startsWith(prefix));
    const intentionallyNoindex = is404 || INTENTIONAL_NOINDEX_HTML.has(name);
    const indexableStaticPage = !dynamicSeo && !externalProduct && !intentionallyNoindex;

    if (ACCOUNT_PROFILE_SHELLS.has(name) && !/name=["']robots["'][^>]*noindex/i.test(html)) {
      errors.push(`${name}: 账号与动态个人主页壳必须保留 noindex`);
    }
    if (is404) {
      if (!/noindex/i.test(html)) errors.push(`${name}: 404页面必须 noindex`);
    } else if (indexableStaticPage && /name=["']robots["'][^>]*noindex/i.test(html)) {
      errors.push(`${name}: 应索引公共页面被设置为 noindex`);
    }
    if (indexableStaticPage && !has(html, /<meta\b[^>]*name=["']description["'][^>]*content=["'][^"']{20,}["']/i) && !has(html, /<meta\b[^>]*content=["'][^"']{20,}["'][^>]*name=["']description["']/i)) {
      errors.push(`${name}: 缺少或过短 meta description`);
    }
    if (indexableStaticPage && !has(html, /<h1\b[^>]*>[\s\S]*?<\/h1>/i)) errors.push(`${name}: 缺少 H1`);
    const imageTags = html.match(/<img\b[^>]*>/gi) || [];
    for (const imageTag of imageTags) {
      if (!/(?:^|\s)alt\s*=\s*["'][^"']*["']/i.test(imageTag)) errors.push(`${name}: img 缺少 alt 属性`);
    }
    if (indexableStaticPage && !has(html, /<link\b[^>]*rel=["']canonical["']/i)) errors.push(`${name}: 缺少 canonical`);
    if (indexableStaticPage && !has(html, /property=["']og:title["']/i)) errors.push(`${name}: 缺少 Open Graph title`);
  }

  const checks = [
    ["a", "href", "links"], ["img", "src", "images"], ["script", "src", "scripts"], ["link", "href", "styles"]
  ];
  for (const [tag, attr, bucket] of checks) {
    for (const raw of tagValues(html, tag, attr)) {
      const target = localTarget(file, raw);
      if (!target) continue;
      checked[bucket]++;
      if (raw.includes(":")) continue;
      if (!(await exists(target)) && !isCleanRouteTarget(target) && !isRedirectBacked(raw, internalRedirectMatchers)) {
        errors.push(`${name}: ${tag}[${attr}] 指向不存在文件 ${raw} -> ${target}`);
      }
    }
  }
}

for (const item of ["robots.txt", "sitemap.xml", "news-sitemap.xml", "feed.xml", "404.html"]) {
  if (!(await exists(item))) errors.push(`缺少 ${item}`);
}

try {
  const robots = await readFile(path.join(ROOT, "robots.txt"), "utf8");
  if (!/User-agent:\s*\*/i.test(robots)) errors.push("robots.txt 缺少 User-agent: *");
  if (!/Sitemap:\s*https:\/\/trrb\.net\/sitemap\.xml/i.test(robots)) errors.push("robots.txt 缺少主 sitemap 声明");
  if (!/Sitemap:\s*https:\/\/trrb\.net\/news-sitemap\.xml/i.test(robots)) errors.push("robots.txt 缺少 news sitemap 声明");
  if (/Sitemap:\s*https:\/\/www\.trrb\.net\//i.test(robots)) errors.push("robots.txt 仍包含 www.trrb.net sitemap 声明");
  if (!/Disallow:\s*\/admin\//i.test(robots)) errors.push("robots.txt 未屏蔽后台目录");
} catch {}

try {
  const sitemap = await readFile(path.join(ROOT, "sitemap.xml"), "utf8");
  if (!/<(?:sitemapindex|urlset)\b/i.test(sitemap)) errors.push("sitemap.xml 结构无效");
  if (/http:\/\/trrb\.net/i.test(sitemap)) errors.push("sitemap.xml 包含非HTTPS地址");
} catch {}

for (const file of files.filter((item) => /(?:^|\/)sitemap[^/]*\.xml$/i.test(rel(item)))) {
  const name = rel(file);
  const xml = await readFile(file, "utf8");
  for (const pattern of FORBIDDEN_SITEMAP_ROUTES) {
    if (pattern.test(xml)) errors.push(`${name}: 包含 noindex、预发布或已退役路由`);
  }
  if (/https:\/\/www\.trrb\.net\//i.test(xml)) errors.push(`${name}: 包含 www.trrb.net URL`);
  if (/\/article\.html\?id=/i.test(xml)) errors.push(`${name}: 包含旧 article.html?id= URL`);
}

// Recruitment now uses huarengongzuo.com as its canonical host. The trrb.net
// sitemap must not manufacture an indexable /jobs/ URL for a permanent redirect.
try {
  const liveSitemap = await readFile(path.join(ROOT, "netlify/edge-functions/sitemap-live.ts"), "utf8");
  if (/jobsLoc\s*=\s*`\$\{SITE\}\/jobs\/`/.test(liveSitemap)) errors.push("live sitemap 仍在加入已跳转的 /jobs/");
  if (!/live-supabase-v10-uncapped-diagnostic/.test(liveSitemap)) errors.push("live sitemap 诊断端点未取消全局数量上限");
  if (!/_internal\/sitemap-live\.xml/.test(liveSitemap)) errors.push("live sitemap 仍覆盖公开 sitemap index");
} catch (error) {
  errors.push(`无法读取 live sitemap edge: ${error.message}`);
}

const report = {
  generatedAt: new Date().toISOString(),
  gate: STRICT_INDEXABLE_SEO_GATE,
  checked,
  errors,
  warnings,
  status: errors.length ? "failed" : "passed"
};
await writeFile(path.join(ROOT, "seo-audit-report.json"), JSON.stringify(report, null, 2) + "\n");

console.log(`SEO审计完成：HTML ${checked.html}，内部链接 ${checked.links}，图片 ${checked.images}，脚本 ${checked.scripts}，样式 ${checked.styles}`);
if (warnings.length) console.warn(`SEO警告 ${warnings.length} 条:\n- ${warnings.slice(0, 80).join("\n- ")}`);
if (errors.length) {
  console.error(`SEO/404错误 ${errors.length} 条:\n- ${errors.slice(0, 120).join("\n- ")}`);
  const isNetlify = process.env.NETLIFY === "true";
  if (!isNetlify) process.exit(1);
  console.warn("Netlify deploy will continue; strict SEO/404 auditing remains enforced in GitHub Actions.");
}
console.log(errors.length ? "SEO与内部404审计完成，Netlify 以非阻断警告继续。" : "SEO与内部404审计通过。");
