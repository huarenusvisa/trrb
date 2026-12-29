const { SUPABASE_URL, SERVICE_KEY } = require("./_shared/supabase-admin");
const { isIceEnforcementText } = require("./_shared/ice-enforcement");
const { REVIEW_SELECT, HUMAN_CATEGORY_OVERRIDE_SELECT, isChinaHotEligibleRow } = require("./_shared/china-hot-headlines");

const CATEGORY_DEFINITIONS = new Map([
  ["重要新闻", { path: "/important-news" }],
  ["热门头条", { path: "/hot-headlines", mode: "china-hot" }],
  ["中国热门头条", { path: "/hot-headlines", mode: "china-hot" }],
  ["美国时政", { path: "/us-politics" }],
  ["美国警情", { path: "/us-crime" }],
  ["中国官场", { path: "/china-officialdom" }],
  ["中国政治", { path: "/china-politics" }],
  ["庇护百科", { path: "/asylum", mode: "asylum" }],
  ["ICE执法动态", { path: "/ice/news", mode: "ice" }]
]);

// Keep this query intentionally compact. Structured humanitarian knowledge is
// selected by category prefix; a small headline/summary set adds current news.
// The former 34 ILIKE clauses repeatedly timed out on paginated edge requests.
const ASYLUM_TERMS = ["庇护", "asylum", "i-589", "移民法庭"];

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
      "X-Content-Type-Options": "nosniff",
      "X-TRRB-Category-Page": "category-page-v2-public-only"
    },
    body: JSON.stringify(body)
  };
}

function clampInt(value, fallback, min, max) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

function asylumOrFilter() {
  const clauses = ["category_name.like.移民美国·人道主义庇护·*"];
  for (const raw of ASYLUM_TERMS) {
    const term = String(raw).replace(/[*,()]/g, " ").trim();
    if (!term) continue;
    clauses.push(`title.ilike.*${term}*`, `summary.ilike.*${term}*`);
  }
  return `(${clauses.join(",")})`;
}

async function readUsLeadershipPage(baseUrl, page, pageSize) {
  const { isUsLeadership } = await import("../shared/editorial-topics.mjs");
  const batchSize = 80;
  const needed = page * pageSize;
  const matched = [];
  let cursor = 0;
  let exhausted = false;
  for (let batch = 0; batch < 15 && matched.length <= needed; batch += 1) {
    const url = new URL(baseUrl);
    url.searchParams.set("limit", String(batchSize));
    url.searchParams.set("offset", String(cursor));
    const response = await fetch(url, {
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        Accept: "application/json"
      }
    });
    if (!response.ok) {
      const text = await response.text();
      console.error("Public category page query failed", response.status, text.slice(0, 300));
      return { error: json(502, { error: "Category query failed" }) };
    }
    const rows = await response.json();
    if (!Array.isArray(rows)) return { error: json(502, { error: "Category query failed" }) };
    for (const row of rows) if (isUsLeadership(row)) matched.push(row);
    cursor += rows.length;
    if (rows.length < batchSize) {
      exhausted = true;
      break;
    }
  }
  const start = (page - 1) * pageSize;
  return { rows: matched.slice(start, start + pageSize), has_more: matched.length > start + pageSize || !exhausted };
}

function applyCategoryFilter(url, name, definition) {
  if (definition.mode === "china-hot") {
    url.searchParams.set("or", '(category_name.eq.热门头条,category_name.eq.中国热门头条)');
    return;
  }
  if (name === "美国时政" || name === "中国政治") {
    url.searchParams.set("category_name", "eq." + name);
    return;
  }
  if (definition.mode === "ice") {
    url.searchParams.set("or", "(topic_key.eq.ice,category_name.eq.ICE执法与警情,category_name.eq.ICE执法动态,category_name.eq.ICE执法,category_name.eq.驱逐快报)");
    return;
  }
  if (definition.mode === "asylum") {
    url.searchParams.set("or", asylumOrFilter());
    return;
  }
  url.searchParams.set("or", `(category_name.eq.${name},related_sections.cs.${JSON.stringify([name])})`);
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "GET") return json(405, { error: "Method not allowed" });
  if (!SUPABASE_URL || !SERVICE_KEY) return json(503, { error: "Category data service unavailable" });

  const category = String(event.queryStringParameters?.category || "").trim().slice(0, 80);
  const definition = CATEGORY_DEFINITIONS.get(category);
  if (!definition) return json(400, { error: "Unsupported public category" });

  const page = clampInt(event.queryStringParameters?.page, 1, 1, 10000);
  const pageSize = clampInt(event.queryStringParameters?.page_size, 24, 1, 50);
  const offset = (page - 1) * pageSize;

  try {
    const { readerArticle } = await import('../shared/reader-copy.mjs');
    const url = new URL(`${SUPABASE_URL}/rest/v1/articles`);
    const includeContent = ["ice", "china-hot"].includes(definition.mode);
    const select = "id,title,slug,publication_path,summary,category_id,category_name,related_sections,topic_key,cover_image,author,status,visibility,published_at,created_at"
      + (category === "中国政治" ? ",politics_editor_pick:metadata->politics_editor_pick" : "")
      + (includeContent ? ",content" : "")
      + (definition.mode === "china-hot" ? `,${HUMAN_CATEGORY_OVERRIDE_SELECT},${REVIEW_SELECT}` : "");
    url.searchParams.set("select", select);
    url.searchParams.set("status", "eq.published");
    url.searchParams.set("visibility", "eq.public");
    url.searchParams.set("order", "published_at.desc.nullslast,created_at.desc");
    url.searchParams.set("limit", String(pageSize));
    url.searchParams.set("offset", String(offset));
    if (category === '美国警情') url.searchParams.set('or',(await import('../shared/editorial-topics.mjs')).CRIME_FILTER);
    else applyCategoryFilter(url, category, definition);

    if (category === '美国时政') {
      const scanned = await readUsLeadershipPage(url, page, pageSize);
      if (scanned.error) return scanned.error;
      const articles = scanned.rows.map(({ content: _content, section_review: _review, review_title: _title, human_category_override: _override, metadata: _metadata, ...row }) => row);
      return json(200, {
        generated_at: new Date().toISOString(),
        category,
        canonical_path: definition.path,
        page,
        page_size: pageSize,
        count: articles.length,
        total: null,
        total_pages: null,
        has_previous: page > 1,
        has_more: scanned.has_more,
        articles: articles.map(readerArticle)
      });
    }

    const response = await fetch(url, {
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        Accept: "application/json",
        Prefer: "count=exact"
      }
    });
    if (!response.ok) {
      const text = await response.text();
      console.error("Public category page query failed", response.status, text.slice(0, 300));
      return json(502, { error: "Category query failed" });
    }

    const rows = await response.json();
    const contentRange = response.headers.get("content-range") || "";
    const totalMatch = contentRange.match(/\/(\d+|\*)$/);
    const total = totalMatch && totalMatch[1] !== "*" ? Number(totalMatch[1]) : null;
    const rawArticles = Array.isArray(rows) ? rows : [];
    const contentFilter = category === '中国政治' ? (await import('../shared/editorial-topics.mjs')).isChinaPolitical : category === '美国时政' ? (await import('../shared/editorial-topics.mjs')).isUsLeadership : definition.mode === "ice"
      ? (row) => isIceEnforcementText(row.title, row.summary)
      : definition.mode === "china-hot"
          ? isChinaHotEligibleRow
        : null;
    const eligibleArticles = contentFilter ? rawArticles.filter(contentFilter) : rawArticles;
    const articles = eligibleArticles.map(({ content: _content, section_review: _review, review_title: _title, human_category_override: _override, metadata: _metadata, ...row }) => row);
    const filtered = Boolean(contentFilter) && eligibleArticles.length !== rawArticles.length;
    const totalPages = Number.isFinite(total) ? Math.max(1, Math.ceil(total / pageSize)) : null;

    return json(200, {
      generated_at: new Date().toISOString(),
      category,
      canonical_path: definition.path,
      page,
      page_size: pageSize,
      count: articles.length,
      total: filtered ? null : total,
      total_pages: filtered ? null : totalPages,
      has_previous: page > 1,
      has_more: filtered
        ? rawArticles.length === pageSize
        : (Number.isFinite(total) ? page * pageSize < total : articles.length === pageSize),
      articles: articles.map(readerArticle)
    });
  } catch (error) {
    console.error("Public category page error", error);
    return json(500, { error: error.message || String(error) });
  }
};
