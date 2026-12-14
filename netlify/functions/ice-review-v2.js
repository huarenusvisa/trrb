const writingStandard = require('./_shared/news-writing-standard');
const {routeOfficialContent} = require('./_shared/official-content-routing');
const {manualEditorialMetadata} = require('./_shared/news-editorial-policy');
const crypto = require("node:crypto");
const { authenticateStaff, rest, safeText } = require("./_shared/supabase-admin");
const { buildPeopleCountMetadata } = require("./_shared/ice-people-count");
const { isIceEnforcementText } = require("./_shared/ice-enforcement");

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff"
    },
    body: JSON.stringify(body)
  };
}

function nowIso() {
  return new Date().toISOString();
}

async function listStories() {
  const rows = await rest("ice_stories", {
    query: {
      select: [
        "id","event_fingerprint","event_type","title","summary","content","cover_image",
        "last_seen_at","independent_source_count","official_source_count","media_source_count",
        "organization_source_count","individual_source_count","total_score","ai_confidence",
        "conflict_detected","legal_risk","privacy_risk","fabrication_risk","decision_reason",
        "status","human_review_status","scheduled_at","article_id","published_at","reviewed_at",
        "reviewer_email","editor_notes","updated_at","ai_payload"
      ].join(","),
      status: "in.(pending_review,pending_corroboration,approved,published,rejected,failed)",
      order: "updated_at.desc",
      limit: "250"
    }
  });
  return Array.isArray(rows) ? rows : [];
}

async function getStory(id) {
  const rows = await rest("ice_stories", {
    query: { select: "*", id: `eq.${safeText(id, 80)}`, limit: "1" }
  });
  const story = Array.isArray(rows) ? rows[0] : null;
  if (!story) {
    const error = new Error("没有找到这条ICE候选新闻");
    error.statusCode = 404;
    throw error;
  }
  return story;
}

async function leadPost(story) {
  const preferred = story.ai_payload?.lead_source_post_id;
  if (preferred) {
    const rows = await rest("ice_posts", {
      query: { select: "*", x_post_id: `eq.${safeText(preferred, 100)}`, limit: "1" }
    });
    if (Array.isArray(rows) && rows[0]) return rows[0];
  }

  const rows = await rest("ice_posts", {
    query: {
      select: "*",
      event_fingerprint: `eq.${story.event_fingerprint}`,
      order: "trust_tier.asc,source_created_at.asc",
      limit: "1"
    }
  });
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function evidenceFor(storyId) {
  const rows = await rest("ice_story_evidence", {
    query: { select: "*", story_id: `eq.${storyId}`, order: "created_at.asc", limit: "100" }
  });
  return Array.isArray(rows) ? rows : [];
}

async function patchStory(id, patch) {
  const rows = await rest("ice_stories", {
    method: "PATCH",
    query: { id: `eq.${id}` },
    body: { ...patch, updated_at: nowIso() },
    prefer: "return=representation"
  });
  return Array.isArray(rows) ? rows[0] : rows;
}

async function logReview(story, actor, notes, articleId) {
  await rest("ice_review_logs", {
    method: "POST",
    body: {
      story_id: story.id,
      reviewer_user_id: actor.user.id,
      reviewer_email: actor.user.email || actor.admin.email || "",
      action: "manual_publish_override",
      from_status: story.status,
      to_status: "published",
      notes: safeText(notes, 4000),
      changes: {
        article_id: articleId,
        manual_override: true,
        risk_flags: {
          conflict_detected: Boolean(story.conflict_detected),
          legal_risk: Boolean(story.legal_risk),
          privacy_risk: Boolean(story.privacy_risk),
          fabrication_risk: Boolean(story.fabrication_risk)
        }
      }
    },
    prefer: "return=minimal"
  });
}

async function existingArticle(platform, sourceId) {
  const rows = await rest("articles", {
    query: {
      select: "id",
      source_platform: `eq.${platform}`,
      source_post_id: `eq.${sourceId}`,
      limit: "1"
    }
  });
  return Array.isArray(rows) ? rows[0] || null : null;
}

function chinese(value) { return /[\u3400-\u9fff]/u.test(String(value || "")); }
function shingles(value) { const text = String(value || "").toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g, ""); const set = new Set(); for (let index = 0; index < text.length - 1; index += 1) set.add(text.slice(index, index + 2)); return set; }
function similarity(a, b) { const left = shingles(a), right = shingles(b); if (!left.size || !right.size) return 0; let common = 0; for (const token of left) if (right.has(token)) common += 1; return common / (left.size + right.size - common); }
function assertEditorialReady(story, title, content, input = {}) {
  writingStandard.assertPublishTitle(title, { existingTitle: story.article_id ? story.title : '', existingStatus: story.article_id ? 'published' : '' });
  try {writingStandard.assertEditedContent({title,content});} catch(error) {error.statusCode=400;throw error;}
  const payload = story.ai_payload && typeof story.ai_payload === "object" ? story.ai_payload : {};
  if (!routeOfficialContent(title,story.summary,content)) throw Object.assign(new Error("该内容不是明确的ICE执法或已批准时政、法院、警情选题，不能发布"), { statusCode: 400 });
  if (!chinese(title) || !chinese(content)) throw Object.assign(new Error("标题和正文必须是中文，禁止直接发布英文原文"), { statusCode: 400 });
  if (payload.manual_old_news_confirmation !== true && input.not_old_news_confirmed !== true) throw Object.assign(new Error("必须由编辑人工确认不是旧闻，不能发布"), { statusCode: 400 });
  if (payload.appears_old_news === true) throw Object.assign(new Error("系统识别为旧闻，不能发布"), { statusCode: 400 });
  if (Number(payload.image_count || 0) > 0 && payload.image_grounding_used !== true && input.image_reviewed !== true) throw Object.assign(new Error("原帖含图片但尚未完成读图核验，不能发布"), { statusCode: 400 });
}
async function recentSimilarArticle(title, summary, content) {
  const route = routeOfficialContent(title,summary,content);
  const cutoff = new Date(Date.now() - 730 * 86400000).toISOString();
  const rows = await rest("articles", { query: { select: "id,title,summary,content", category_name: `eq.${route?.categoryName || "ICE执法动态"}`, status: "eq.published", published_at: `gte.${cutoff}`, order: "published_at.desc", limit: "1000" } });
  const source = `${title}${summary}${content}`;
  return (Array.isArray(rows) ? rows : []).find((article) => similarity(source, `${article.title || ""}${article.summary || ""}${article.content || ""}`) >= 0.72) || null;
}

async function patchPublishedArticle(articleId, fields, story = {}) {
  const route = routeOfficialContent(fields.title,fields.summary,fields.content);
  const prior = await rest("articles",{query:{select:"metadata",id:`eq.${articleId}`,limit:"1"}});
  await rest("articles", {
    method: "PATCH",
    query: { id: `eq.${articleId}` },
    body: {
      title: fields.title,
      summary: fields.summary,
      content: fields.content,
      cover_image: fields.coverImage,
      seo_title: fields.title,
      seo_description: fields.summary || fields.content.slice(0, 160),
      status: "published",
      visibility: "public",
      topic_key: route?.topicKey || null,category_name:route.categoryName,
      metadata:{...(prior?.[0]?.metadata || {}),...manualEditorialMetadata(story,fields.title,fields.content),official_content_route:route,manual_override:true},
      updated_at: nowIso()
    },
    prefer: "return=minimal"
  });
}

async function updatePublishedArticle(story, actor, fields, input = {}) {
  const time = nowIso();
  const payload = story.ai_payload && typeof story.ai_payload === "object" ? story.ai_payload : {};
  const storyPatch = {
    title: fields.title,
    summary: fields.summary,
    content: fields.content,
    cover_image: fields.coverImage,
    final_title: fields.title,
    final_summary: fields.summary,
    final_content: fields.content,
    final_cover_image: fields.coverImage,
    status: "published",
    human_review_status: "approved",
    editor_notes: fields.notes,
    reviewed_by: actor.user.id,
    reviewer_email: actor.user.email || actor.admin.email || "",
    reviewed_at: time,
    ai_payload: {
      ...payload,
      old_news_checked: payload.manual_old_news_confirmation === true || input.not_old_news_confirmed === true,
      manual_old_news_confirmation: payload.manual_old_news_confirmation === true || input.not_old_news_confirmed === true,
      image_grounding_used: payload.image_grounding_used === true || input.image_reviewed === true,
      manual_image_confirmation: input.image_reviewed === true
    }
  };
  const [, updated] = await Promise.all([
    patchPublishedArticle(story.article_id, fields, story),
    patchStory(story.id, storyPatch)
  ]);
  await logReview(story, actor, fields.notes, story.article_id);
  return { story: updated, article_id: story.article_id, already_published: true, editorial_persisted: true };
}

async function publishNow(story, actor, input) {
  const title = safeText(input.title || story.final_title || story.title, Infinity);
  const summary = safeText(input.summary || story.final_summary || story.summary, 1200);
  const content = safeText(input.content || story.final_content || story.content || summary, Infinity);
  const coverImage = safeText(input.cover_image || story.final_cover_image || story.cover_image, 3000);
  const notes = safeText(input.notes, 4000);
  const route = routeOfficialContent(title,summary,content);
  if (!title || !content) {
    const error = new Error("标题和正文不能为空");
    error.statusCode = 400;
    throw error;
  }
  assertEditorialReady(story, title, content, input);

  if (story.article_id) return updatePublishedArticle(story, actor, { title, summary, content, coverImage, notes }, input);

  const post = await leadPost(story);
  const eventType = story.event_type || post?.event_type || "other";
  const peopleMetadata = buildPeopleCountMetadata({ title, summary, content, event_type: eventType });
  const sourcePlatform = post ? (/^official-web-/.test(post.x_post_id) ? "official_web" : "x") : "manual_ice_review";
  const sourceId = safeText(post?.x_post_id || story.id, 200);
  const [duplicate, similarCandidate, evidence] = await Promise.all([
    existingArticle(sourcePlatform, sourceId),
    recentSimilarArticle(title, summary, content),
    evidenceFor(story.id)
  ]);
  const similar = duplicate ? null : similarCandidate;
  if (similar) throw Object.assign(new Error(`与近730天已发布ICE文章重复，已阻止发布（${similar.id}）`), { statusCode: 409 });
  const time = nowIso();
  let articleId = duplicate?.id || null;

  if (!articleId) {
    articleId = crypto.randomUUID();
    const rows = await rest("articles", {
      method: "POST",
      body: {
        id: articleId,
        title,
        slug: `${route.key}-${story.event_fingerprint || story.id}`,
        summary,
        content,
        category_name: route.categoryName,
        cover_image: coverImage,
        seo_keywords: "ICE,移民执法,拘留,遣返,美国移民",
        author: "唐人日报编辑部",
        status: "published",
        visibility: "public",
        published_at: time,
        created_at: time,
        topic_key: route.topicKey || null,
        source_platform: sourcePlatform,
        source_post_id: sourceId,
        source_url: post?.x_url || "https://trrb.net/ice",
        source_account: post?.source_username || "ICE人工审核",
        source_created_at: post?.source_created_at || story.last_seen_at || time,
        ai_confidence: story.ai_confidence,
        review_status: "human_published_override",
        metadata: {
          ...manualEditorialMetadata(story,title,content),official_content_route:route,
          event_fingerprint: story.event_fingerprint,
          event_type: eventType,
          city: story.ai_payload?.city || post?.city || "",
          state_code: story.ai_payload?.state_code || post?.state_code || "",
          location_text: story.ai_payload?.location_text || post?.location_text || "",
          ...peopleMetadata,
          source_language: story.ai_payload?.source_language || "unknown",
          manual_override: true,
          total_score: story.total_score,
          independent_source_count: story.independent_source_count,
          official_source_count: story.official_source_count,
          media_source_count: story.media_source_count,
          organization_source_count: story.organization_source_count,
          decision_reason: story.decision_reason,
          reviewer_email: actor.user.email || actor.admin.email || "",
          reviewed_at: time,
          editor_notes: notes,
          evidence: evidence.map((item) => ({
            post_id: item.x_post_id,
            url: item.x_url,
            source_type: item.source_type,
            independence_key: item.independence_key
          }))
        }
      },
      prefer: "return=representation"
    });
    const article = Array.isArray(rows) ? rows[0] : rows;
    articleId = String(article?.id || articleId);
  } else {
    await patchPublishedArticle(articleId, { title, summary, content, coverImage }, story);
  }

  const storyPatch = {
    title,
    summary,
    content,
    cover_image: coverImage,
    final_title: title,
    final_summary: summary,
    final_content: content,
    final_cover_image: coverImage,
    status: "published",
    human_review_status: "approved",
    article_id: String(articleId),
    published_at: time,
    scheduled_at: null,
    editor_notes: notes,
    reviewed_by: actor.user.id,
    reviewer_email: actor.user.email || actor.admin.email || "",
    reviewed_at: time,
    ai_payload: {
      ...(story.ai_payload && typeof story.ai_payload === "object" ? story.ai_payload : {}),
      old_news_checked: story.ai_payload?.manual_old_news_confirmation === true || input.not_old_news_confirmed === true,
      manual_old_news_confirmation: story.ai_payload?.manual_old_news_confirmation === true || input.not_old_news_confirmed === true,
      image_grounding_used: story.ai_payload?.image_grounding_used === true || input.image_reviewed === true,
      manual_image_confirmation: input.image_reviewed === true
    }
  };

  const [updated] = await Promise.all([
    patchStory(story.id, storyPatch),
    logReview(story, actor, notes, articleId)
  ]);
  return { story: updated, article_id: articleId, already_published: Boolean(duplicate), editorial_persisted: true };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const actor = await authenticateStaff(event, ["owner", "editor"]);
    const input = JSON.parse(event.body || "{}");
    const action = safeText(input.action, 60);

    if (action === "list") return json(200, { stories: await listStories() });
    if (action === "publish_now") {
      const story = await getStory(input.story_id);
      return json(200, await publishNow(story, actor, input));
    }
    return json(400, { error: "V2接口只处理增强列表和人工立即发布" });
  } catch (error) {
    console.error("ICE review v2 error:", error);
    return json(error.statusCode || 500, { error: error.message || String(error) });
  }
};

exports.assertEditorialReady = assertEditorialReady;
