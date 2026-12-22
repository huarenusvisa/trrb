#!/usr/bin/env node
import { reviewedSourceReady } from './ice-reviewed-publication.mjs';
import {forwardQuery} from './news-forward-policy.mjs';
import { readDatabaseQuery } from "./paged-read.mjs";
import process from "node:process";
import {ICE_TRANSLATION_VERSION, reviewedStoryReady, countChinese} from "./news-editorial-policy.mjs";
import { fileURLToPath } from "node:url";
import iceClassifier from "../netlify/functions/_shared/ice-enforcement.js";
import officialRouting from "../netlify/functions/_shared/official-content-routing.js";
import writingStandard from "../netlify/functions/_shared/news-writing-standard.js";

const { isIceEnforcementText, isIceEnforcementEvidence } = iceClassifier;
const { routeOfficialContent } = officialRouting;
const REQUIRED = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
const OFFICIAL_TYPES = /^(official|government|agency)$/i;
const OFFICIAL_HANDLES = /^(icegov|dhsgov|hsi_hq|cbp|usbpchief|uscis|dojcrimdiv|usmarshalshq|fbi|ero[a-z0-9_]*|ice[a-z0-9_]*|dhs[a-z0-9_]*|cbp[a-z0-9_]*|usbp[a-z0-9_]*|uscis[a-z0-9_]*)$/i;
const TRUSTED_MEDIA_TYPES = /^(major_media|specialist_media|local_media)$/i;
const TRUSTED_MEDIA_HANDLES = new Set([
  "reuters","ap","nytimes","washingtonpost","wsj","cnn","nbcnews","abc","cbsnews","foxnews","npr",
  "bloomberg","politico","axios","thehill","usatoday","newsnation","scrippsnews","propublica","marshallproj",
  "texastribune","borderreportcom","documentedny","citylimitsnews","nypost","nbcnewyork","cbsnewyork",
  "abc7ny","fox5ny","pix11news","gothamist","thecityny","latimes","nbcla","abc7","ktla","cbsla",
  "chicagotribune","abc7chicago","wgnnews"
]);
const AUTO_PUBLISH_SCORE = Number(process.env.ICE_AUTO_PUBLISH_SCORE || 80);
const MAX_AGE_MINUTES = Math.min(1440, Number(process.env.ICE_TRUSTED_MAX_AGE_MINUTES || 120));
const ACCEPTED_EDITORIAL_VERSIONS = new Set([ICE_TRANSLATION_VERSION, "zh-title-body-v10-official-context-flex-300-1500", "zh-title-body-v9-official-context-300-1500", "zh-title-body-v8-source-led", "zh-title-body-v7-300-600-800-context-image"]);

function nowIso() { return new Date().toISOString(); }
function requireEnv() { const missing = REQUIRED.filter((name) => !process.env[name]); if (missing.length) throw new Error(`缺少 GitHub Secret：${missing.join(", ")}`); }
function headers(prefer = "") { return { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) }; }
async function readJson(response) { const text = await response.text(); if (!text) return null; try { return JSON.parse(text); } catch { return { raw: text }; } }
async function request(url, options = {}) { const response = await fetch(url, options); const body = await readJson(response); if (!response.ok) throw new Error(body?.message || body?.details || body?.error || body?.raw || `请求失败（${response.status}）`); return body; }
async function sb(table, { method = "GET", query = {}, body, prefer = "" } = {}) {
  if(method === 'GET' && table === 'ice_stories' && /approved/.test(query.status || '') && !/published/.test(query.status || '')) query = {...query,...forwardQuery()};
  const execute = async (pageQuery) => {
    const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    const url = new URL(`${base}/rest/v1/${table}`);
    for (const [key, value] of Object.entries(pageQuery)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return request(url, { method, headers: headers(prefer), body: body === undefined ? undefined : JSON.stringify(body) });
  };
  return method === "GET" ? readDatabaseQuery(query, execute) : execute(query);
}
async function evidenceFor(story) {
  const select = "id,x_post_id,x_url,source_type,source_username,source_display_name,source_text,trust_tier,source_created_at,media";
  const links = await sb("ice_story_evidence", { query: { select: "post_id", story_id: `eq.${story.id}`, limit: "100" } });
  const ids = (Array.isArray(links) ? links : []).map((row) => row.post_id).filter(Boolean);
  const linked = ids.length ? await sb("ice_posts", { query: { select, id: `in.(${ids.join(",")})`, limit: "100" } }) : [];
  const fingerprintPosts = story.event_fingerprint ? await sb("ice_posts", { query: { select, event_fingerprint: `eq.${story.event_fingerprint}`, limit: "100" } }) : [];
  return [...new Map([...(Array.isArray(linked) ? linked : []), ...(Array.isArray(fingerprintPosts) ? fingerprintPosts : [])].map((post) => [post.id, post])).values()];
}
function official(post) { const type = String(post?.source_type || ""); const username = String(post?.source_username || "").replace(/^@/, ""); return Number(post?.trust_tier) === 1 && (OFFICIAL_TYPES.test(type) || OFFICIAL_HANDLES.test(username)); }
function trustedMedia(post) {
  const type = String(post?.source_type || "");
  const username = String(post?.source_username || "").replace(/^@/, "").toLowerCase();
  return (TRUSTED_MEDIA_TYPES.test(type) || TRUSTED_MEDIA_HANDLES.has(username)) && Number(post?.trust_tier || 9) <= 4;
}
function recentEnough(story) { const time = new Date(story.last_seen_at || story.first_seen_at || story.created_at || 0).getTime(); return Number.isFinite(time) && Date.now() - time <= MAX_AGE_MINUTES * 60000; }
function hasChinese(value) { return /[\u3400-\u9fff]/.test(String(value || "")); }
function mediaCount(evidence) { return evidence.reduce((count, post) => { const media = Array.isArray(post.media) ? post.media : []; return count + media.filter((item) => item?.url || item?.preview_image_url).length; }, 0); }
function editorialReady(story, evidence) { if(writingStandard.titleStyleErrors(story.title).length)return false; if(countChinese(story.content)<400)return false; if (evidence.some(post => reviewedSourceReady(story, post))) return true; const payload = story.ai_payload && typeof story.ai_payload === "object" ? story.ai_payload : {}; const officialAutoCheck = evidence.some(official) && payload.automatic_old_news_check_passed === true; const oldNewsConfirmed = payload.manual_old_news_confirmation === true || officialAutoCheck; const count = (String(story.content || "").match(/[\u3400-\u9fff]/gu) || []).length; return ACCEPTED_EDITORIAL_VERSIONS.has(payload.translation_version) && payload.translated_to_chinese === true && payload.old_news_checked === true && oldNewsConfirmed && payload.appears_old_news !== true && (payload.translation_version === ICE_TRANSLATION_VERSION ? reviewedStoryReady(story) : story.human_review_status === "approved" && Boolean(story.reviewed_by) && count >= 300 && count <= 1500) && hasChinese(story.title) && hasChinese(story.content) && (mediaCount(evidence) === 0 || payload.image_grounding_used === true); }
export function candidateRoutes(story,evidence) {
  const trusted = evidence.filter(official);
  return {candidate:routeOfficialContent(story.title,story.summary,story.content,evidence),official:trusted.length ? routeOfficialContent(story.title,story.summary,story.content,trusted) : null};
}
function blocksAutomaticPublish(story, payload, isOfficial) {
  if (payload.appears_old_news === true) return true;
  // A Tier-1 agency post is the primary evidence. Generic conflict/privacy/model-risk
  // flags remain in the audit record but must not silently defeat official direct publish.
  if (isOfficial) return !reviewedStoryReady(story);
  const hasUnconfirmedClaims = Array.isArray(payload.unconfirmed_claims) && payload.unconfirmed_claims.length > 0;
  return Boolean(story.conflict_detected || story.privacy_risk || story.fabrication_risk || hasUnconfirmedClaims);
}

// Prefetch only read operations in bounded batches. Decisions and conditional
// writes still run in the original story order, with all review gates intact.
export async function* promotionEvidenceBatches(rows, loadEvidence = evidenceFor) {
  for (let offset = 0; offset < rows.length; offset += 8) {
    const batch = await Promise.all(rows.slice(offset, offset + 8).map(async (story) => ({
      story,
      evidence: ["editing", "approved", "rejected"].includes(story.human_review_status) || story.reviewed_by
        ? null : await loadEvidence(story)
    })));
    for (const item of batch) yield item;
  }
}

export function promotionQuery(now = Date.now()) {
  const since = new Date(now - 24 * 3600000).toISOString();
  return {select:"*", status:"in.(collecting,pending_review,pending_corroboration,approved)", order:"updated_at.desc", limit:"1000",
    or:`(status.eq.approved,last_seen_at.gte.${since},first_seen_at.gte.${since},created_at.gte.${since},ai_payload->>lead_source_created_at.gte.${since})`};
}

async function main() {
  requireEnv();
  const rows = await sb("ice_stories", { query: promotionQuery() });
  let reviewedApproved = 0, autoApproved = 0, trustedMediaApproved = 0, manual = 0, incomplete = 0, stale = 0, riskBlocked = 0, rejectedNonIce = 0;
  for await (const {story, evidence} of promotionEvidenceBatches(Array.isArray(rows) ? rows : [])) {
    if (["editing","approved","rejected"].includes(story.human_review_status) || story.reviewed_by) { manual += 1; continue; }
    const reviewedPost = evidence.find(post => reviewedSourceReady(story, post));
    if (!reviewedPost && !recentEnough(story)) {
      if (story.status === "approved" && story.human_review_status !== "approved") {
        await sb("ice_stories", { method: "PATCH", query: { id: `eq.${story.id}`,human_review_status:"not.in.(editing,approved,rejected)",...(story.updated_at ? {updated_at:`eq.${story.updated_at}`} : {}) }, body: {
          status: "rejected", human_review_status: "rejected", scheduled_at: null,
          decision_reason: `${story.decision_reason || ""}；超过官方自动发布新鲜度窗口，禁止作为新内容发布`,
          updated_at: nowIso()
        }, prefer: "return=minimal" });
      }
      stale += 1;
      continue;
    }
    const payload = story.ai_payload && typeof story.ai_payload === "object" ? story.ai_payload : {};
    const allOfficialEvidence = evidence.filter(official);
    const routes = candidateRoutes(story,evidence);
    const officialRoute = routes.official;
    const iceStory = isIceEnforcementText(story.title, story.summary, story.content);
    if (!iceStory && !routes.candidate) {
      await sb("ice_stories", { method: "PATCH", query: { id: `eq.${story.id}`,human_review_status:"not.in.(editing,approved,rejected)",...(story.updated_at ? {updated_at:`eq.${story.updated_at}`} : {}) }, body: {
        status: "rejected", human_review_status: "rejected", scheduled_at: null,
        decision_reason: `${story.decision_reason || ""}；官方内容分流未命中美国时政、美国警情、ICE执法或移民知识库，禁止自动发布`,
        updated_at: nowIso()
      }, prefer: "return=minimal" });
      rejectedNonIce += 1;
      continue;
    }
    if (reviewedPost && routes.candidate) {
      await sb("ice_stories", { method: "PATCH", query: {
        id: `eq.${story.id}`, reviewed_by: "is.null", human_review_status: "not.in.(editing,approved,rejected)",
        ...(story.updated_at ? {updated_at: `eq.${story.updated_at}`} : {})
      }, body: {
        status: "approved", human_review_status: "not_required_reviewed", scheduled_at: nowIso(),
        ai_payload: {...payload, reviewed_source_auto: true, reviewed_source_verified_at: nowIso()},
        decision_reason: "内容审核通过且原始来源完整，直接发布，无需重复人工审核",
        updated_at: nowIso()
      }, prefer: "return=minimal" });
      reviewedApproved += 1;
      continue;
    }
    if (!editorialReady(story, evidence)) { incomplete += 1; continue; }
    const officialEvidence = officialRoute
      ? allOfficialEvidence.filter((post) => officialRoute.key !== "ice" || isIceEnforcementEvidence(post.source_text, post.source_username))
      : [];
    const trustedMediaEvidence = iceStory ? evidence.filter((post) => trustedMedia(post) && isIceEnforcementEvidence(post.source_text, post.source_username)) : [];
    const mediaScoreReady = Number(story.total_score || 0) >= AUTO_PUBLISH_SCORE;
    const trustedEvidence = officialEvidence; // Only verified official sources may bypass human review.
    if (!trustedEvidence.length) {
      await sb("ice_stories", { method: "PATCH", query: { id: `eq.${story.id}`,human_review_status:"not.in.(editing,approved,rejected)",...(story.updated_at ? {updated_at:`eq.${story.updated_at}`} : {}) }, body: {
        status: "pending_review", human_review_status: "required", scheduled_at: null,
        decision_reason: `${story.decision_reason || ""}；${trustedMediaEvidence.length ? `可信媒体评分未达到自动发布门槛${AUTO_PUBLISH_SCORE}` : "非官方单一来源，保留人工审核"}`,
        updated_at: nowIso()
      }, prefer: "return=minimal" });
      manual += 1;
      continue;
    }
    const isOfficial = officialEvidence.length > 0;
    const sources = [...new Set(trustedEvidence.map((post) => post.source_username).filter(Boolean))];
    const blockedByRisk = blocksAutomaticPublish(story, payload, isOfficial);
    await sb("ice_stories", { method: "PATCH", query: { id: `eq.${story.id}`,human_review_status:"not.in.(editing,approved,rejected)",...(story.updated_at ? {updated_at:`eq.${story.updated_at}`} : {}) }, body: {
      status: blockedByRisk ? "pending_review" : "approved",
      human_review_status: blockedByRisk ? "required" : (isOfficial ? "not_required_official" : "not_required_trusted_media"),
      scheduled_at: blockedByRisk ? null : nowIso(),
      total_score: isOfficial ? Math.max(100, Number(story.total_score || 0)) : Number(story.total_score || 0),
      ai_payload: {
        ...payload,
        official_source_auto: isOfficial && !blockedByRisk,
        trusted_media_auto: !isOfficial && !blockedByRisk,
        trusted_source_auto: !blockedByRisk,
        official_direct_publish: isOfficial && !blockedByRisk,
        official_source_candidate: isOfficial,
        trusted_source_candidate: true,
        trusted_source_types: [...new Set(trustedEvidence.map((post) => post.source_type))],
        trusted_source_accounts: sources,
        official_content_route: officialRoute,
        trusted_source_verified_at: nowIso(),
        trusted_source_risk_blocked: blockedByRisk
      },
      decision_reason: `${story.decision_reason || ""}；${blockedByRisk ? (isOfficial ? "官方来源但存在风险标记，转人工审核" : "可信媒体内容存在未确认或风险标记，转人工审核") : (isOfficial ? `已核验一级官方来源，自动分流至${officialRoute?.categoryName || "ICE执法动态"}` : `可信媒体且评分达到${AUTO_PUBLISH_SCORE}，允许自动发布`)}`,
      updated_at: nowIso()
    }, prefer: "return=minimal" });
    if (blockedByRisk) riskBlocked += 1;
    else if (isOfficial) autoApproved += 1;
    else trustedMediaApproved += 1;
  }
  console.log(JSON.stringify({ stage: "reviewed-source-auto-routing-v10", reviewed_source_approved: reviewedApproved, checked: Array.isArray(rows) ? rows.length : 0, official_auto_approved: autoApproved, trusted_media_auto_approved: trustedMediaApproved, official_risk_blocked: riskBlocked, rejected_unroutable: rejectedNonIce, manual_non_official: manual, incomplete_or_not_chinese: incomplete, stale }, null, 2));
}

export { editorialReady, blocksAutomaticPublish, main };
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((error) => { console.error("ICE官方信源自动发布分流失败：", error); process.exitCode = 1; });
