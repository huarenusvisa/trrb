import { readerArticle } from "../shared/reader-copy.mjs";
import { publicArticleData } from "../shared/publication.mjs";
import policy from "../../article-editorial-policy.js";
import pins from "../../article-pin-policy.js";
import { rest } from "./_shared/supabase-admin.js";
import { isIceEnforcementText } from "./_shared/ice-enforcement.js";

const HOME_MAX_AGE_HOURS = 96;
const HOME_MAX_AGE_MS = HOME_MAX_AGE_HOURS * 60 * 60 * 1000;
const MIN_LONGFORM_CHARS = 1500;
const PREFERRED_LONGFORM_CHARS = 2200;
const MANUAL_FORCE = "force";
const MANUAL_EXCLUDE = "exclude";

const HIGH_IMPACT_RULES = [
  [/特朗普|川普|白宫|总统|国会|参议院|众议院|最高法院|大法官|州长|行政令|弹劾|大选|中期选举|选举/, 40],
  [/ICE|移民与海关执法局|移民及海关执法局|国土安全部|DHS|遣返|驱逐|移民执法/, 30],
  [/法案|预算|关税|外交|国家安全|联邦政府|内阁|国务卿|国防部长|司法部长|财政部长/, 26],
  [/突发|宣布|通过|否决|裁定|判决|重大|紧急|禁令|新规|政策/, 20]
];

function response(statusCode, body) {
  return new Response(statusCode === 204 ? null : JSON.stringify(body), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Netlify-CDN-Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function timeOf(row) {
  const value = Date.parse(row?.published_at || row?.created_at || "");
  return Number.isFinite(value) ? value : 0;
}

function overrideOf(row) { return pins.effectiveMode(row); }

const textLength = policy.bodyCharacterCount;

function isManualFocus(row) {
  return overrideOf(row) === MANUAL_FORCE;
}

function isIceFocusCandidate(row) {
  const category = String(row?.category_name || "").trim();
  const topic = String(row?.topic_key || "").trim().toLowerCase();
  if (topic !== "ice" && !["ICE执法与警情", "ICE执法动态", "ICE执法", "驱逐快报"].includes(category)) return false;
  return isIceEnforcementText(row?.title, row?.summary);
}

function isEligibleLongform(row) {
  if (isManualFocus(row)) return !policy.topicOnly(row) && textLength(row?.content) > 0;
  if (!policy.importantEligible(row)) return false;
  return String(row?.category_name || "").trim() === "美国时政" || isIceFocusCandidate(row);
}

function scoreRow(row, now = Date.now()) {
  if (!isEligibleLongform(row)) return -100000;

  const override = overrideOf(row);
  if (override === MANUAL_EXCLUDE) return -100000;

  const published = timeOf(row);
  const ageHours = published ? Math.max(0, (now - published) / 3600000) : HOME_MAX_AGE_HOURS;
  const length = textLength(row?.content);
  let score = Math.max(0, HOME_MAX_AGE_HOURS - ageHours) * 1.25;

  if (override === MANUAL_FORCE) score += 10000;
  if (row?.is_breaking === true) score += 180;
  score += Math.min(120, Math.max(0, Number(row?.rank_score || 0)) * 2);
  score += 55;

  if (length >= PREFERRED_LONGFORM_CHARS) score += 60;
  else score += Math.round(((length - MIN_LONGFORM_CHARS) / Math.max(1, PREFERRED_LONGFORM_CHARS - MIN_LONGFORM_CHARS)) * 40);

  const text = [row?.title, row?.summary, row?.category_name].filter(Boolean).join(" ");
  for (const [rule, weight] of HIGH_IMPACT_RULES) {
    if (rule.test(text)) score += weight;
  }

  if (String(row?.topic_key || "").trim()) score += 10;
  return score;
}

function publicArticle(row) {
  const { content, ...article } = row;
  return {
    ...article,
    longform_chars: textLength(content),
    body_character_count: textLength(content), editorial_policy_version: policy.VERSION,
    publication_scope: row.publication_scope || row.metadata?.publication_scope || "standard",
    homepage_pin: pins.pinState(row),
    homepage_focus_source: isManualFocus(row) ? "editor" : isIceFocusCandidate(row) ? "ICE执法动态" : "美国时政"
  };
}

export default async (event: Request) => {
  if (event.method === "OPTIONS") return response(204, {});
  if (event.method !== "GET") return response(405, { error: "Method not allowed" });

  try {
    const cutoff = new Date(Date.now() - HOME_MAX_AGE_MS).toISOString();
    const select = "id,title,slug,publication_path,summary,content,category_name,topic_key,cover_image,author,status,visibility,published_at,created_at,is_featured,is_breaking,rank_score,metadata,homepage_pinned_at,homepage_pin_expires_at,hidden_at,archived_at";
    const baseQuery = {
      select,
      status: "eq.published",
      visibility: "eq.public",
      hidden_at: "is.null", archived_at: "is.null",
      published_at: `gte.${cutoff}`,
      order: "published_at.desc.nullslast,created_at.desc"
    };
    const [politicsRows, iceRows, editorRows] = await Promise.all([
      rest("articles", {
        timeoutMs: 8000,
        query: {
          ...baseQuery,
          category_name: "eq.美国时政",
          limit: "200"
        }
      }),
      rest("articles", {
        timeoutMs: 8000,
        query: {
          ...baseQuery,
          or: "(topic_key.eq.ice,category_name.eq.ICE执法与警情,category_name.eq.ICE执法动态,category_name.eq.ICE执法,category_name.eq.驱逐快报)",
          limit: "200"
        }
      }),
      rest("articles", {
        timeoutMs: 8000,
        query: {
          ...baseQuery,
          published_at: `lte.${new Date().toISOString()}`,
          metadata: `cs.{"homepage_focus_override":"${MANUAL_FORCE}"}`,
          homepage_pin_expires_at: `gt.${new Date().toISOString()}`,
          order: "homepage_pinned_at.desc,id.asc",
          limit: "200"
        }
      })
    ]);
    const rows = [];
    const seen = new Set();
    for (const row of [...(Array.isArray(politicsRows) ? politicsRows : []), ...(Array.isArray(iceRows) ? iceRows : []), ...(Array.isArray(editorRows) ? editorRows : [])]) {
      const key = String(row?.id || "").trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      rows.push(row);
    }

    const { isUsLeadership } = await import("../shared/editorial-topics.mjs");
    const now = Date.now();
    const eligible = (Array.isArray(rows) ? rows : [])
      .filter((row) => (pins.isPinned(row,now) || timeOf(row) >= now - HOME_MAX_AGE_MS) && timeOf(row) <= now)
      .filter((row) => isManualFocus(row) || String(row?.category_name || "").trim() !== "美国时政" || isUsLeadership(row))
      .filter(isEligibleLongform)
      .map((row) => ({ ...row, homepage_focus_score: Math.round(scoreRow(row, now)) }))
      .filter((row) => row.homepage_focus_score > -1000)
      .sort((a, b) => b.homepage_focus_score - a.homepage_focus_score || timeOf(b) - timeOf(a));
    const activePins = eligible.filter((row) => pins.isPinned(row, now));
    const selected = activePins.length ? activePins.sort((a, b) => Date.parse(pins.pinState(b, now).pinned_at) - Date.parse(pins.pinState(a, now).pinned_at) || String(a.id).localeCompare(String(b.id))) : eligible;
    const articles = selected.slice(0, 5).map(publicArticle).map(row => readerArticle(publicArticleData(row)));

    return response(200, {
      mode: "homepage-focus",
      label: activePins.length ? "首页置顶" : "自动推荐",
      selection: activePins.length ? "manual-pins" : "automatic",
      active_pin_count: activePins.length,
      source_category: "美国时政、ICE执法动态（编辑可手动加入重大新闻）",
      min_longform_chars: activePins.length ? 1 : MIN_LONGFORM_CHARS,
      max_age_hours: HOME_MAX_AGE_HOURS,
      manual_pin_hours: 48,
      sort: "homepage_focus_score.desc,published_at.desc",
      generated_at: new Date().toISOString(),
      count: articles.length,
      candidate_count: rows.length,
      articles
    });
  } catch (error) {
    console.error("Public homepage focus error:", error);
    return response(error.statusCode || 500, { error: error.message || String(error) });
  }
};

export const config = {};

