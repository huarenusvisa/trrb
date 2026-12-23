import { readerArticle } from "../shared/reader-copy.mjs";
import {loadChinaPeople,CHINA_PEOPLE_QUERY} from '../shared/china-person-registry.mjs';
import policy from "../../article-editorial-policy.js";
import { rest } from "./_shared/supabase-admin.js";
import { isIceEnforcementText } from "./_shared/ice-enforcement.js";
import { CRIME_FILTER } from "../shared/editorial-topics.mjs";
import { nyEditionStartIso } from "./_shared/ny-edition.js";

import { isChinaHotCategory, isChinaHotEligibleRow, REVIEW_SELECT, HUMAN_CATEGORY_OVERRIDE_SELECT } from "./_shared/china-hot-headlines.js";

function json(statusCode, body) {
  return new Response(statusCode === 204 ? null : JSON.stringify(body), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function articleTime(row) {
  const time = Date.parse(row?.published_at || row?.created_at || "");
  return Number.isFinite(time) ? time : 0;
}

export default async (event: Request) => {
  if (event.method === "OPTIONS") return json(204, {});
  if (event.method !== "GET") return json(405, { error: "Method not allowed" });

  try {
    await loadChinaPeople(()=>rest('china_political_people',{query:CHINA_PEOPLE_QUERY}));
    const { isChinaPolitical, isUsLeadership, editorialTopics } = await import("../shared/editorial-topics.mjs");
    const requested = Number(new URL(event.url).searchParams.get("limit") || 120);
    const limit = Math.min(Math.max(Number.isFinite(requested) ? requested : 120, 1), 200);
    const category = String(new URL(event.url).searchParams.get("category") || "").trim().slice(0, 80);
    const cutoffMs = Date.parse(nyEditionStartIso());
    const query = {
      select: "id,title,slug,publication_path,summary,content,category_id,category_name,topic_key,cover_image,author,status,visibility,published_at,created_at,publication_scope:metadata->>publication_scope," + HUMAN_CATEGORY_OVERRIDE_SELECT + "," + REVIEW_SELECT,
      status: "eq.published",
      visibility: "eq.public",
      published_at: `gte.${new Date(cutoffMs).toISOString()}`,
      order: "published_at.desc.nullslast,created_at.desc",
      limit: String(limit)
    };
    if (category === "ICE执法动态") {
      query.or = "(topic_key.eq.ice,category_name.eq.ICE执法与警情,category_name.eq.ICE执法动态,category_name.eq.ICE执法,category_name.eq.驱逐快报)";
    } else if (category === "美国警情") {
      query.or = CRIME_FILTER;
    } else if (category) {
      query.category_name = "eq." + category;
    }
    const rows = await rest("articles", { query });

    const articles = (Array.isArray(rows) ? rows : []).filter((row) => {
        if (row.category_name === "中国政治" && !isChinaPolitical(row)) return false;
      if (row.category_name === "美国时政" && !isUsLeadership(row)) return false;
      if (articleTime(row) < cutoffMs) return false;
      if (category === "ICE执法动态") return isIceEnforcementText(row.title, row.summary);
      if (isChinaHotCategory(category) || isChinaHotCategory(row.category_name)) {
        return isChinaHotEligibleRow(row);
      }
      return true;
    });
    return json(200, {
      freshness_hours: Math.max(1, Math.round((Date.now() - cutoffMs) / 3600000)),
      generated_at: new Date().toISOString(),
      count: articles.length,
      articles: articles.map(({human_category_override,section_review,review_title,...row}) => ({...row, body_character_count: policy.bodyCharacterCount(row.content), editorial_policy_version: policy.VERSION, editorial_topics: editorialTopics(row)})).map(readerArticle)
    });
  } catch (error) {
    console.error("Public home articles error:", error);
    return json(error.statusCode || 500, { error: error.message || String(error) });
  }
};

export const config = {};
