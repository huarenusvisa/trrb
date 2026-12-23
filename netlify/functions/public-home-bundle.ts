import { readerArticle } from "../shared/reader-copy.mjs";
import {readPoliticalPage} from '../shared/political-page.mjs';
import {loadChinaPeople,CHINA_PEOPLE_QUERY} from '../shared/china-person-registry.mjs';
import policy from "../../article-editorial-policy.js";
import { rest } from "./_shared/supabase-admin.js";
import { isChinaHotCategory, isChinaHotEligibleRow, HUMAN_CATEGORY_OVERRIDE_SELECT, REVIEW_SELECT } from "./_shared/china-hot-headlines.js";
import { CRIME_FILTER, ENFORCEMENT_FILTER, US_LEADERSHIP_FILTER } from "../shared/editorial-topics.mjs";
import { nyEditionStartIso } from "./_shared/ny-edition.js";

const CORE_CATEGORIES = ["中国热门头条", "美国时政", "美国警情", "ICE执法与警情"];
const ENFORCEMENT_CATEGORIES = new Set(["美国执法与警情", "ICE与警情", "ICE执法与警情", "美国警情", "ICE", "ICE执法动态", "ICE执法", "ICE执法追踪", "ICE新闻", "驱逐快报"]);
const RETIRED_HOME_CATEGORIES = new Set(["重要新闻", "中国官场", "庇护百科", "移民美国"]);

function response(statusCode, body) {
  return new Response(statusCode === 204 ? null : JSON.stringify(body), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      ...(statusCode === 200 ? { "Netlify-CDN-Cache-Control": "public, durable, max-age=30, stale-while-revalidate=60" } : {}),
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function timeOf(row) {
  const time = Date.parse(row?.published_at || row?.created_at || "");
  return Number.isFinite(time) ? time : 0;
}

function homeCutoffIso() {
  return nyEditionStartIso();
}

async function fetchArticles(limit, category = "") {
  const leadership = category === "美国时政";
  const query = {
    select: "id,title,slug,publication_path,summary,content,category_id,category_name,primary_section,topic_key,cover_image,author,status,visibility,published_at,created_at,is_breaking,rank_score,publication_scope:metadata->>publication_scope," + HUMAN_CATEGORY_OVERRIDE_SELECT + "," + REVIEW_SELECT,
    status: "eq.published",
    visibility: "eq.public",
    published_at: `gte.${leadership ? new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString() : homeCutoffIso()}`,
    order: "published_at.desc.nullslast,created_at.desc",
    limit: String(limit)
  };
  if (category === "ICE执法与警情") query.or = ENFORCEMENT_FILTER;
  else if (category === "美国警情") query.or = CRIME_FILTER;
  else if (leadership) {
    query.category_name = "eq.美国时政";
    query.or = US_LEADERSHIP_FILTER;
  } else if (category) query.category_name = `eq.${category}`;
  const rows = await rest("articles", { query, timeoutMs: 8000 });
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => leadership || timeOf(row) >= Date.parse(homeCutoffIso()))
    .filter((row) => !isChinaHotCategory(row?.category_name) || isChinaHotEligibleRow(row))
    .filter((row) => !RETIRED_HOME_CATEGORIES.has(String(row?.category_name || "").trim()));
}

function categoryCounts(rows) {
  const counts = new Map();
  for (const row of rows) {
    const category = row.primary_section === "us-crime" && row.category_name === "ICE执法与警情" ? "美国警情" : String(row.category_name || "").trim();
    if (!category) continue;
    counts.set(category, (counts.get(category) || 0) + 1);
    if (category !== "ICE执法与警情" && (ENFORCEMENT_CATEGORIES.has(category) || row.topic_key === "ice")) {
      counts.set("ICE执法与警情", (counts.get("ICE执法与警情") || 0) + 1);
    }
  }
  return counts;
}

export default async (event: Request) => {
  if (event.method === "OPTIONS") return response(204, {});
  if (event.method !== "GET") return response(405, { error: "Method not allowed" });

  try {
    await loadChinaPeople(()=>rest('china_political_people',{query:CHINA_PEOPLE_QUERY}));
    const globalLimit = Math.min(Math.max(Number(new URL(event.url).searchParams.get("limit") || 200), 20), 200);
    const perCategory = Math.min(Math.max(Number(new URL(event.url).searchParams.get("per_category") || 12), 3), 20);

    const { isChinaPolitical, isUsLeadership, editorialTopics, POLITICS_FILTER } = await import("../shared/editorial-topics.mjs");
    // Start independent reads together; the old serial scan blocked all news.
    const globalTask = fetchArticles(globalLimit);
    const politicalTask = readPoliticalPage(({offset,limit})=>rest("articles", {query: {
      select: "id,title,slug,publication_path,summary,content,category_name,primary_section,topic_key,cover_image,author,status,visibility,published_at,created_at,publication_scope:metadata->>publication_scope",
      status: "eq.published", visibility: "eq.public", published_at: `gte.${new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()}`,
      or: POLITICS_FILTER, order: "published_at.desc.nullslast,created_at.desc", limit: String(limit), offset: String(offset)
    }, timeoutMs: 5000}),{limit:perCategory,maxBatches:2}).catch(() => ({rows:[]}));
    const globalRows = await globalTask;
    const counts = categoryCounts(globalRows);
    const sparseCategories = CORE_CATEGORIES.filter((category) => (counts.get(category) || 0) < perCategory);
    const [politicalPage, supplements] = await Promise.all([
      politicalTask,
      Promise.all(sparseCategories.map((category) => fetchArticles(perCategory, category).catch(() => [])))
    ]);
    const politicalRows = politicalPage.rows;

    const seen = new Set();
    const articles = [globalRows, politicalRows, ...supplements].flat()
      .filter((row) => {
        if (row.category_name === "中国政治" && !isChinaPolitical(row) && row.human_category_override !== "中国政治") return false;
        if (row.category_name === "美国时政" && !isUsLeadership(row)) return false;
        const id = String(row?.id || "").trim();
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .sort((a, b) => timeOf(b) - timeOf(a))
      .map(row => {
        // Classification and eligibility use the full server-side body; cards only need a summary.
        const { content, section_review, review_title, human_category_override, ...card } = readerArticle(row);
        // Installed mobile readers group police cards by their original subtype.
        if (card.category_name === "ICE执法与警情" && card.primary_section === "us-crime" && card.topic_key !== "ice") card.category_name = "美国警情";
        return { ...card, summary: card.summary || String(content || "").replace(/\s+/g, " ").slice(0, 160), body_character_count: policy.bodyCharacterCount(row.content), editorial_policy_version: policy.VERSION, editorial_topics: editorialTopics(row) };
      });

    return response(200, {
      mode: "homepage",
      freshness_hours: Math.max(1, Math.round((Date.now() - Date.parse(homeCutoffIso())) / 3600000)),
      generated_at: new Date().toISOString(),
      count: articles.length,
      database_queries: 2 + sparseCategories.length,
      supplemented_categories: sparseCategories,
      retired_home_categories: [...RETIRED_HOME_CATEGORIES],
      articles
    });
  } catch (error) {
    console.error("Public homepage bundle error:", error);
    return response(error.statusCode || 500, { error: error.message || String(error) });
  }
};

export const config = {};

