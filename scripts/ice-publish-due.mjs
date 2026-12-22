#!/usr/bin/env node
import {sameCoveredIncident} from './news-covered-incidents.mjs';
import {preferredPublicationSource} from './news-attributed-report-policy.mjs';
import { reviewedSourceReady } from './ice-reviewed-publication.mjs';
import {forwardQuery} from './news-forward-policy.mjs';
import { publicEvidence } from '../netlify/shared/publication.mjs';
import { readDatabaseQuery } from "./paged-read.mjs";
import crypto from "node:crypto";
import process from "node:process";
import {articleUpdateBody,verifyArticleUpdate} from "./news-article-updates.mjs";
import {ICE_TRANSLATION_VERSION, reviewedStoryReady, countChinese, manualEditorialMetadata,sourceWithinCollectionWindow} from "./news-editorial-policy.mjs";
import { fileURLToPath } from "node:url";
import peopleCountModule from "../netlify/functions/_shared/ice-people-count.js";
import iceClassifier from "../netlify/functions/_shared/ice-enforcement.js";
import officialRouting from "../netlify/functions/_shared/official-content-routing.js";
import writingStandard from "../netlify/functions/_shared/news-writing-standard.js";

const { buildPeopleCountMetadata } = peopleCountModule;
const { isIceEnforcementText, isIceEnforcementEvidence } = iceClassifier;
const { routeOfficialContent } = officialRouting;
const OFFICIAL_TYPES = /^(official|government|agency)$/i;
const OFFICIAL_HANDLES = /^(icegov|dhsgov|hsi_hq|cbp|usbpchief|uscis|dojcrimdiv|usmarshalshq|fbi|ero[a-z0-9_]*|ice[a-z0-9_]*|dhs[a-z0-9_]*|cbp[a-z0-9_]*|usbp[a-z0-9_]*|uscis[a-z0-9_]*)$/i;
const ACCEPTED_EDITORIAL_VERSIONS = new Set([ICE_TRANSLATION_VERSION, "zh-title-body-v10-official-context-flex-300-1500", "zh-title-body-v9-official-context-300-1500", "zh-title-body-v8-source-led", "zh-title-body-v7-300-600-800-context-image"]);

function intEnv(name, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback;
}
function nowIso() { return new Date().toISOString(); }
function boolEnv(name, fallback = false) {
  const value = process.env[name];
  if (value == null || value === "") return fallback;
  return /^(1|true|yes|on)$/i.test(value);
}
function safeJson(value, fallback = null) {
  try { return typeof value === "string" ? JSON.parse(value) : value; }
  catch { return fallback; }
}
function hasChinese(value) { return /[\u3400-\u9fff]/u.test(String(value || "")); }
function chineseRatio(value) { const text = String(value || "").replace(/\s+/g, ""); return text ? (text.match(/[\u3400-\u9fff]/gu) || []).length / Array.from(text).length : 0; }
function hasVisualMedia(post) { const media = safeJson(post?.media, post?.media || []); return (Array.isArray(media) ? media : []).some((item) => item?.url || item?.preview_image_url); }
function editorialReady(story, post) { if(writingStandard.titleStyleErrors(story.title).length)return false; if(countChinese(story.content)<400)return false; if (reviewedSourceReady(story, post)) return true; const payload = safeJson(story?.ai_payload, story?.ai_payload || {}); const officialAutoCheck = officialPost(post) && payload?.automatic_old_news_check_passed === true; const oldNewsConfirmed = payload?.manual_old_news_confirmation === true || officialAutoCheck; const count = (String(story.content || "").match(/[\u3400-\u9fff]/gu) || []).length; return (ACCEPTED_EDITORIAL_VERSIONS.has(payload?.translation_version) || story.human_review_status === "approved" && Boolean(story.reviewed_by)) && (payload?.translated_to_chinese === true || story.human_review_status === "approved" && Boolean(story.reviewed_by)) && payload?.old_news_checked === true && oldNewsConfirmed && payload?.appears_old_news !== true && (story.human_review_status === "approved" && Boolean(story.reviewed_by) ? count > 0 : payload.translation_version === ICE_TRANSLATION_VERSION && reviewedStoryReady(story)) && hasChinese(story.title) && hasChinese(story.content) && chineseRatio(story.content) >= 0.45 && (!hasVisualMedia(post) || payload?.image_grounding_used === true); }
function shingles(value) { const text = String(value || "").toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g, ""); const out = new Set(); for (let i = 0; i < text.length - 1; i += 1) out.add(text.slice(i, i + 2)); return out; }
function similarity(a, b) { const left = shingles(a), right = shingles(b); if (!left.size || !right.size) return 0; let common = 0; for (const token of left) if (right.has(token)) common += 1; return common / (left.size + right.size - common); }
function isOfficialUrgent(story) {
  const payload = safeJson(story?.ai_payload, story?.ai_payload || {});
  return Boolean(payload?.official_urgent);
}
async function requestJson(url, options = {}) {
  const response = await fetch(url, {...options,signal:options.signal || AbortSignal.timeout(90000)});
  const text = await response.text();
  const body = text ? safeJson(text, { raw: text }) : null;
  if (!response.ok) throw new Error(`${options.method || "GET"} ${url} → ${response.status}: ${body?.message || body?.detail || text.slice(0, 500)}`);
  return body;
}
function requireEnvironment() {
  const missing = ["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY"].filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`缺少GitHub Secret：${missing.join(", ")}`);
}
function headers(prefer = "") {
  return { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) };
}
async function sb(table, { method = "GET", query = {}, body, prefer = "" } = {}) {
  if(method === 'GET' && table === 'ice_stories' && /approved/.test(query.status || '') && !/published/.test(query.status || '')) query = {...query,...forwardQuery()};
  const execute = async (pageQuery) => {
    const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    const url = new URL(`${base}/rest/v1/${table}`);
    for (const [key, value] of Object.entries(pageQuery)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return requestJson(url, { method, headers: headers(prefer), body: body === undefined ? undefined : JSON.stringify(body) });
  };
  return method === "GET" ? readDatabaseQuery(query, execute) : execute(query);
}
function bestVideo(post) {
  const media = safeJson(post?.media, post?.media || []);
  const items = Array.isArray(media) ? media : [];
  for (const item of items) {
    if (!/video|animated_gif/i.test(String(item?.type || ""))) continue;
    const variants = Array.isArray(item?.variants) ? item.variants.filter((variant) => /^https?:/i.test(String(variant?.url || ""))) : [];
    const mp4 = variants.filter((variant) => /video\/mp4/i.test(String(variant?.content_type || "")) || /\.mp4(?:\?|$)/i.test(String(variant?.url || ""))).sort((a, b) => Number(b?.bit_rate || 0) - Number(a?.bit_rate || 0))[0];
    const url = mp4?.url || variants[0]?.url || item?.url || "";
    if (url) return { url, poster: item?.preview_image_url || "" };
  }
  return null;
}
async function dueStories(limit) {
  const query = {
    select: "*",
    status: "eq.approved",
    order: "scheduled_at.asc.nullslast,created_at.asc",
    limit: String(Math.max(100, limit * 3))
  };
  if (!boolEnv("ICE_FORCE_FIRST_PUBLISH", false)) query.scheduled_at = `lte.${nowIso()}`;
  const rows = await sb("ice_stories", { query });
  const stories = (Array.isArray(rows) ? rows : []).filter((story) => {
    const payload = safeJson(story?.ai_payload, story?.ai_payload || {});
    const humanApproved = story.human_review_status === "approved" && Boolean(story.reviewed_by);
    const officialApproved = story.human_review_status === "not_required_official" && payload?.official_direct_publish === true;
    const reviewedApproved = story.human_review_status === "not_required_reviewed" && payload.reviewed_source_auto === true && reviewedStoryReady(story);
    return humanApproved || officialApproved || reviewedApproved;
  });
  const urgentCap = intEnv("ICE_URGENT_MAX_PER_RUN", 20, 1, 50);
  const urgent = stories.filter(isOfficialUrgent).slice(0, urgentCap);
  const urgentIds = new Set(urgent.map((story) => story.id));
  const normal = stories.filter((story) => !urgentIds.has(story.id)).slice(0, limit);
  return [...urgent, ...normal];
}
async function storyEvidence(storyId) {
  const rows = await sb("ice_story_evidence", { query: { select: "*", story_id: `eq.${storyId}`, order: "created_at.asc", limit: "100" } });
  return Array.isArray(rows) ? rows : [];
}
function officialPost(post) {
  const type = String(post?.source_type || "");
  const username = String(post?.source_username || "").replace(/^@/, "");
  return Number(post?.trust_tier) === 1 && (OFFICIAL_TYPES.test(type) || OFFICIAL_HANDLES.test(username));
}
async function officialEvidence(story) {
  const links = await storyEvidence(story.id);
  const ids = links.map((row) => row.post_id).filter(Boolean);
  const linked = ids.length ? await sb("ice_posts", { query: { select: "*", id: `in.(${ids.join(",")})`, limit: "100" } }) : [];
  const fingerprintPosts = story.event_fingerprint ? await sb("ice_posts", { query: { select: "*", event_fingerprint: `eq.${story.event_fingerprint}`, limit: "100" } }) : [];
  const posts = [...new Map([...(Array.isArray(linked) ? linked : []), ...(Array.isArray(fingerprintPosts) ? fingerprintPosts : [])].map((post) => [post.id, post])).values()];
  return posts.filter(officialPost);
}
async function leadPost(story) {
  const payload = safeJson(story?.ai_payload, story?.ai_payload || {});
  const preferred = payload?.lead_source_post_id;
  if (preferred) {
    const rows = await sb("ice_posts", { query: { select: "*", x_post_id: `eq.${preferred}`, limit: "1" } });
    if (Array.isArray(rows) && rows[0]) return rows[0];
  }
  const rows = await sb("ice_posts", { query: { select: "*", event_fingerprint: `eq.${story.event_fingerprint}`, order: "trust_tier.asc,source_created_at.asc", limit: "1" } });
  return Array.isArray(rows) ? rows[0] || null : null;
}
async function existingArticle(postId, eventFingerprint, routeKey = "ice") {
  const bySource = await sb("articles", { query: { select: "id", source_post_id: `eq.${postId}`, limit: "1" } });
  if (Array.isArray(bySource) && bySource[0]) return bySource[0];
  const byEvent = await sb("articles", { query: { select: "id", slug: `eq.${routeKey}-${eventFingerprint}`, limit: "1" } });
  return Array.isArray(byEvent) ? byEvent[0] || null : null;
}
async function recentSimilarArticle(story, route) {
  const cutoff = new Date(Date.now() - 730 * 86400_000).toISOString();
  const routeFilter = route?.key === "ice" ? { or: "(topic_key.eq.ice,category_name.in.(ICE,ICE执法与警情,美国警情,美国时政))" } : { category_name: `eq.${route.categoryName}` };
  const rows = await sb("articles", { query: { select: "id,title,summary,content", ...routeFilter, status: "eq.published", visibility: "eq.public", published_at: `gte.${cutoff}`, order: "published_at.desc", limit: "5000" } });
  const source = `${story.title || ""}${story.summary || ""}${story.content || ""}`;
  const articles=Array.isArray(rows)?rows:[];
  return {duplicate:articles.find(article=>sameCoveredIncident(story,article)||similarity(source,`${article.title || ""}${article.summary || ""}${article.content || ""}`)>=.72)||null,
    related:articles.map(article=>({article,score:similarity(`${story.title} ${story.summary}`,`${article.title} ${article.summary}`)})).filter(x=>x.score>=.18).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.article)};
}
async function updateStory(id, patch) {
  await sb("ice_stories", { method: "PATCH", query: { id: `eq.${id}` }, body: patch, prefer: "return=minimal" });
}
async function publish(story) {
  const payload = safeJson(story?.ai_payload, story?.ai_payload || {});
  const humanApproved = story.human_review_status === "approved" && Boolean(story.reviewed_by);
  const officialApproved = story.human_review_status === "not_required_official" && payload?.official_direct_publish === true;
  const reviewedApproved = story.human_review_status === "not_required_reviewed" && payload.reviewed_source_auto === true;
  const officialUrgent = isOfficialUrgent(story);

  if (!humanApproved && !officialApproved && !reviewedApproved) {
    await updateStory(story.id, {
      status: "pending_review",
      human_review_status: "required",
      scheduled_at: null,
      decision_reason: `${story.decision_reason || ""}；发布器拦截：缺少有效内容审核或发布批准`
    });
    return null;
  }
  let verifiedOfficial = [];
  let route = null;
  if (officialApproved) {
    verifiedOfficial = await officialEvidence(story);
    if (!verifiedOfficial.length) {
      await updateStory(story.id, {
        status: "pending_review", human_review_status: "required", scheduled_at: null,
        decision_reason: `${story.decision_reason || ""}；发布边界复核未通过，已转人工审核`
      });
      return null;
    }
    route = routeOfficialContent(story.title, story.summary, story.content, verifiedOfficial);
    if (!route || (route.key === "ice" && !verifiedOfficial.some((post) => isIceEnforcementEvidence(post.source_text, post.source_username)))) {
      await updateStory(story.id, {
        status: "pending_review", human_review_status: "required", scheduled_at: null,
        decision_reason: `${story.decision_reason || ""}；官方内容无法可靠分流，已转人工审核`
      });
      return null;
    }
  } else {
    const reviewedPost = await leadPost(story);
    route = routeOfficialContent(story.title,story.summary,story.content,reviewedPost ? [reviewedPost] : []);
    if (!route) return null;
  }
  if (route.key === "ice" && !isIceEnforcementText(story.title, story.summary, story.content)) {
    await updateStory(story.id, {
      status: "rejected", human_review_status: "rejected", scheduled_at: null,
      decision_reason: `${story.decision_reason || ""}；ICE分类防火墙：不是明确的ICE执法内容，禁止发布到ICE执法动态`
    });
    return null;
  }
  const post = verifiedOfficial[0] || await leadPost(story);
  if (!post) throw new Error(`故事${story.id}没有来源帖子`);
  let targetCategory=null;
  if (!humanApproved && ['中国政治','美国时政'].includes(route.categoryName)) {
    targetCategory=(await sb('categories',{query:{select:'id,is_active,auto_publish',name:`eq.${route.categoryName}`,limit:'1'}}))?.[0];
    if (targetCategory?.is_active !== true || targetCategory?.auto_publish !== true) {
      await updateStory(story.id,{status:'pending_review',human_review_status:'required',scheduled_at:null,decision_reason:`${route.categoryName}目标栏目未开放自动发布，成稿保留待审核`});
      return null;
    }
  }
  if (reviewedApproved && !reviewedSourceReady(story, post)) {
    await updateStory(story.id, {status: "pending_review", human_review_status: "required", scheduled_at: null,
      decision_reason: "发布前校验未通过：稿件、来源、时效或风险状态已变化"});
    return null;
  }
  if (officialApproved && !sourceWithinCollectionWindow(post.source_created_at)) {
    await updateStory(story.id,{status:'pending_review',human_review_status:'required',scheduled_at:null,decision_reason:`${story.decision_reason || ''}；原始来源超过24小时或时间不可核实，禁止自动发布`});
    return null;
  }
  if (!editorialReady(story, post)) {
    await updateStory(story.id, { status: "pending_review", human_review_status: officialApproved ? "required" : story.human_review_status, scheduled_at: null, decision_reason: `${story.decision_reason || ""}；发布器拦截：中文翻译、读图或旧闻检查未通过` });
    return null;
  }
  const eventType = story.event_type || post.event_type || "other";
  const explicitPeopleMetadata = buildPeopleCountMetadata({
    title: story.title,
    summary: story.summary,
    content: story.content,
    event_type: eventType
  });
  const sourcePeopleCount = Number(post.people_count || 0);
  const peopleMetadata = explicitPeopleMetadata.people_count
    ? explicitPeopleMetadata
    : (sourcePeopleCount > 0 && sourcePeopleCount <= 500
      ? { people_count: sourcePeopleCount, people_count_type: "exact", people_count_source: "structured_source" }
      : {});
  async function updateExisting(match) {
    if(!officialApproved)return false;
    const rows=await sb("articles",{query:{select:"*",id:`eq.${match.id}`,limit:"1"}});
    const prior=rows?.[0];if(!prior)return false;
    const next={title:story.title,summary:story.summary,content:story.content,source_url:post.x_url,supporting_sources:payload.context_research?.sources || [],metadata:{editorial_policy_version:payload.editorial_policy_version,editorial_depth:payload.editorial_depth,editorial_depth_reason:payload.editorial_depth_reason,article_format:payload.editorial_depth==='deep'?'deep_analysis':payload.editorial_depth==='brief'?'hot_brief':'report',editorial_review:payload.editorial_review,context_research:payload.context_research,body_character_count:countChinese(story.content)}};
    const reason=await verifyArticleUpdate(prior,next,{request:requestJson});if(!reason)return false;
    const updated=await sb("articles",{method:"PATCH",query:{id:`eq.${prior.id}`,updated_at:`eq.${prior.updated_at}`,status:"eq.published",visibility:"eq.public"},body:articleUpdateBody(prior,next,reason),prefer:"return=representation"});
    if(!updated?.length)throw new Error("更新期间原文被修改，已停止自动覆盖");
    return true;
  }
  const duplicate = await existingArticle(post.x_post_id, story.event_fingerprint, route.key);
  if (duplicate) {
    await updateExisting(duplicate);
    await updateStory(story.id, { status: "published", article_id: String(duplicate.id), published_at: nowIso(), decision_reason: `${story.decision_reason || ""}；同一来源帖子或事件指纹已发布，未重复创建文章` });
    return duplicate.id;
  }
  const comparison = await recentSimilarArticle(story, route);
  const similar = comparison.duplicate;
  if (similar) {
    await updateExisting(similar);
    await updateStory(story.id, { status: "published", article_id: String(similar.id), published_at: nowIso(), decision_reason: `${story.decision_reason || ""}；与近两年同栏目文章高度重复，未重复创建文章` });
    return similar.id;
  }
  for (const related of comparison.related) {
    if(await updateExisting(related)) {
      await updateStory(story.id,{status:"published",article_id:String(related.id),published_at:nowIso(),decision_reason:`${story.decision_reason || ""}；实质进展已更新原网址`});
      return related.id;
    }
  }
  const evidence = await storyEvidence(story.id);
  if (route.key === "ice" && !publicEvidence({source_url:post.x_url,metadata:{evidence:evidence.map(x=>({url:x.x_url}))}}).length) {
    await updateStory(story.id,{status:"pending_review",decision_reason:"ICE来源质量检查：缺少可核对的外部来源链接，请编辑补充后发布"});
    return null;
  }
  const id = crypto.randomUUID();
  const time = nowIso();
  const video = bestVideo(post);
  const temporaryFeatured = Boolean(video && String(post.source_username || "").toLowerCase() === "ericleeatty");
  const primarySource=preferredPublicationSource({editorial_review:payload?.editorial_review},payload?.context_research);
  const featuredUntil = temporaryFeatured ? new Date(Date.now() + 48 * 3600000).toISOString() : null;
  const rows = await sb("articles", {
    method: "POST",
    body: {
      id, title: story.title, slug: `${route.key}-${story.event_fingerprint}`, summary: story.summary, content: story.content,
      category_name: route.categoryName, ...(targetCategory?{category_id:targetCategory.id}:{}), cover_image: story.cover_image || video?.poster || "", seo_keywords: route.seoKeywords || "美国官方信息,移民政策,美国时政,美国警情,ICE执法",
      author: "唐人日报编辑部", status: "published", visibility: "public", published_at: time, created_at: time, topic_key: route.topicKey || null, source_platform: /^official-web-/.test(post.x_post_id) ? "official_web" : "x",
      source_post_id: post.x_post_id, source_url: primarySource?.url || post.x_url, source_name:primarySource?.name || post.source_username, source_account: primarySource ? "" : post.source_username, source_created_at: post.source_created_at,
      ai_confidence: story.ai_confidence,
      review_status: reviewedApproved ? "reviewed_source_auto_published" : officialApproved ? "official_source_auto_published" : "human_approved",
      metadata: {
        freshness_source:payload?.freshness_source,lead_source_url:payload?.lead_source_url,lead_source_created_at:payload?.lead_source_created_at,lead_source_text_original:payload?.lead_source_text_original,
        publication_quality_version: "ice-evidence-v2-unified-research",
        preferred_publication_source:primarySource, collection_source:{name:post.source_username,url:post.x_url},
        editorial_policy_version:payload?.editorial_policy_version,editorial_depth:payload?.editorial_depth || "standard",editorial_depth_reason:payload?.editorial_depth_reason,
        article_format:payload?.editorial_depth === "deep" ? "deep_analysis" : payload?.editorial_depth === "brief" ? "hot_brief" : "report",
        body_character_count:countChinese(story.content),editorial_review:payload?.editorial_review,context_research:payload?.context_research,
        supporting_sources:payload?.context_research?.sources || [],reviewed_content_sha256:payload?.reviewed_content_sha256,
        event_fingerprint: story.event_fingerprint, event_type: eventType, city: post.city || "", state_code: post.state_code || "",
        location_text: post.location_text || [post.city, post.state_code].filter(Boolean).join(", "), ...peopleMetadata, total_score: story.total_score,
        independent_source_count: story.independent_source_count, official_source_count: story.official_source_count, media_source_count: story.media_source_count,
        organization_source_count: story.organization_source_count, decision_reason: story.decision_reason, human_review_status: story.human_review_status,
        reviewed_by: story.reviewed_by || null, reviewed_at: story.reviewed_at || null, editor_notes: story.editor_notes || "", official_urgent: officialUrgent,
        reviewed_source_auto: reviewedApproved,
        official_source_auto: officialApproved, official_direct_publish: officialApproved, translated_to_chinese: true,
        source_character_count: payload?.source_character_count, target_min_chars: payload?.target_min_chars, target_max_chars: payload?.target_max_chars,
        image_grounding_used: payload?.image_grounding_used === true, image_count: payload?.image_count || 0, image_observations: payload?.image_observations || "",
        duplicate_check_days: 730, old_news_checked: true, official_content_route: route,
        distribution_channels: route.key === "ice" ? ["ICE执法动态", "ICE实时追踪"] : [route.categoryName],
        video_url: video?.url || "", video_poster: video?.poster || "", video_featured: temporaryFeatured, video_featured_until: featuredUntil,
        confirmed_facts: payload?.confirmed_facts || [], unconfirmed_claims: payload?.unconfirmed_claims || [],
        ...(humanApproved ? manualEditorialMetadata(story,story.title,story.content) : {}),
        evidence: evidence.map((item) => ({ post_id: item.x_post_id, url: item.x_url, source_type: item.source_type, independence_key: item.independence_key }))
      }
    },
    prefer: "return=representation"
  });
  const article = Array.isArray(rows) ? rows[0] : rows;
  const finalId = String(article?.id || id);
  await updateStory(story.id, { status: "published", article_id: finalId, published_at: time });
  return finalId;
}
async function main() {
  requireEnvironment();
  const max = intEnv("ICE_PUBLISH_MAX_PER_RUN", 10, 1, 50);
  const stories = await dueStories(max);
  if (!stories.length) { console.log("ICE规律发布器：没有到期内容"); return; }
  let published = 0;
  for (const story of stories) {
    try {
      const id = await publish(story);
      if (id) { published += 1; console.log(`已发布：${story.title} → ${id}${isOfficialUrgent(story) ? "（官方重大突发）" : ""}`); }
    } catch (error) {
      await updateStory(story.id, { status: "failed", decision_reason: `${story.decision_reason || ""}；发布失败：${String(error.message || error).slice(0, 500)}` });
      console.error(`发布${story.id}失败：`, error.message);
    }
  }
  console.log(`ICE规律发布器完成：${published}条`);
}
export { editorialReady, publish, dueStories };
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((error) => { console.error("ICE规律发布器失败：", error); process.exitCode = 1; });
