const {
  safeText,
  rest,
  authenticateAdmin
} = require("./_shared/supabase-admin");
const { prepareStories } = require("./_shared/ice-review-list");
const { isIceEnforcementText } = require("./_shared/ice-enforcement");

// 采集中心是工作台，不应只显示最近5小时。保留最近72小时，覆盖三小时采集节奏和人工审核周转。
const REVIEW_MAX_AGE_HOURS = 72;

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

function cutoffIso() {
  return new Date(Date.now() - REVIEW_MAX_AGE_HOURS * 3600000).toISOString();
}

function hasChinese(value) {
  return /[\u3400-\u9fff]/u.test(String(value || ""));
}

function chineseReady(story) {
  const title = safeText(story?.title, 300);
  const body = safeText(story?.content || story?.summary, 30000);
  return hasChinese(title) && hasChinese(body);
}

async function loadStories() {
  const rows = await rest("ice_stories", {
    query: {
      select: [
        "id","event_fingerprint","event_type","title","summary","content","cover_image","created_at",
        "first_seen_at","last_seen_at","independent_source_count","official_source_count","media_source_count",
        "organization_source_count","individual_source_count","total_score","ai_confidence",
        "conflict_detected","legal_risk","privacy_risk","fabrication_risk","decision_reason",
        "status","human_review_status","scheduled_at","article_id","published_at","reviewed_at",
        "reviewer_email","editor_notes","updated_at","ai_payload"
      ].join(","),
      status: "in.(collecting,pending_review,pending_corroboration,approved,published,rejected,failed)",
      last_seen_at: `gte.${cutoffIso()}`,
      order: "last_seen_at.desc,updated_at.desc",
      limit: "400"
    }
  });
  return (Array.isArray(rows) ? rows : []).filter((story) => !story?.ai_payload?.filtered_reply_only);
}

async function loadLeadPosts(stories) {
  const fingerprints = [...new Set(stories.map((story) => safeText(story.event_fingerprint, 100)).filter(Boolean))];
  const map = new Map();
  for (let offset = 0; offset < fingerprints.length; offset += 60) {
    const batch = fingerprints.slice(offset, offset + 60);
    const rows = await rest("ice_posts", {
      query: {
        select: "id,event_fingerprint,event_type,event_date,state_code,city,source_text,source_username,source_display_name,source_created_at,media,trust_tier,processing_status,last_error",
        event_fingerprint: `in.(${batch.join(",")})`,
        processing_status: "neq.irrelevant",
        source_created_at: `gte.${cutoffIso()}`,
        order: "trust_tier.asc,source_created_at.desc",
        limit: "2000"
      }
    });
    for (const post of Array.isArray(rows) ? rows : []) {
      const key = String(post.event_fingerprint || "");
      if (key && !map.has(key)) map.set(key, post);
    }
  }
  return map;
}

function countBy(rows, key) {
  return rows.reduce((counts, row) => {
    const value = String(row?.[key] || "unknown");
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

function timeValue(value) {
  const time = new Date(value || 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

function withinRun(value, startMs, endMs) {
  const time = timeValue(value);
  return Boolean(startMs && time >= startMs && time <= endMs);
}

async function pipelineStatus(stories) {
  const cutoff = cutoffIso();
  const [posts, states] = await Promise.all([
    rest("ice_posts", {
      query: {
        select: "processing_status,relevant,created_at,source_created_at,last_error",
        source_created_at: `gte.${cutoff}`,
        order: "source_created_at.desc",
        limit: "1000"
      }
    }),
    rest("ice_query_state", {
      query: {
        select: "query_key,last_run_at,last_success_at,last_error,last_result,updated_at",
        order: "updated_at.desc",
        limit: "120"
      }
    })
  ]);
  const postRows = Array.isArray(posts) ? posts : [];
  const stateRows = (Array.isArray(states) ? states : []).filter((row) => {
    const key = String(row?.query_key || "");
    return !/^pipeline:collection-cadence:(china-hot|trump-x)$/.test(key);
  });
  const successful = stateRows.map((row) => row.last_success_at).filter(Boolean).sort().at(-1) || null;
  const latestRun = stateRows.map((row) => row.last_run_at).filter(Boolean).sort().at(-1) || null;
  const collectionState = stateRows.find((row) => row.query_key === "pipeline:parallel-collection-start");
  const completionState = stateRows.find((row) => row.query_key === "pipeline:parallel-pipeline");
  const runStartedAt = collectionState?.last_run_at || null;
  const runStartMs = timeValue(runStartedAt);
  const completionMs = timeValue(completionState?.last_result?.finished_at || completionState?.last_run_at);
  const runFinishedAt = completionMs >= runStartMs ? (completionState.last_result?.finished_at || completionState.last_run_at) : null;
  const runEndMs = runFinishedAt ? completionMs : Date.now();
  const recentPosts = runStartMs
    ? postRows.filter((row) => withinRun(row.created_at, runStartMs, runEndMs))
    : [];
  const recentStories = runStartMs
    ? stories.filter((row) => withinRun(row.created_at || row.first_seen_at, runStartMs, runEndMs))
    : [];
  const keptPosts = recentPosts.filter((row) => row.processing_status !== "irrelevant" && row.relevant !== false);
  const publishedStories = runStartMs
    ? stories.filter((row) => withinRun(row.published_at, runStartMs, runEndMs))
    : [];

  const latestRunMs = timeValue(latestRun);
  const activeWindowStart = latestRunMs ? latestRunMs - 6 * 60 * 60 * 1000 : 0;
  const notices = stateRows
    .filter((row) => {
      if (!row.last_error) return false;
      const updatedMs = timeValue(row.updated_at || row.last_run_at);
      const successMs = timeValue(row.last_success_at);
      if (successMs && updatedMs <= successMs) return false;
      if (activeWindowStart && updatedMs < activeWindowStart) return false;
      return true;
    })
    .map((row) => ({
      query_key: row.query_key,
      error: row.last_error,
      updated_at: row.updated_at
    }));


  // Budget deferrals are waiting states, not technical failures. Split mixed
  // messages so a real error alongside a deferral remains visible.
  const errors = [];
  const deferrals = [];
  const seenErrors = new Set();
  const seenDeferrals = new Set();
  for (const notice of notices) {
    for (const part of String(notice.error || "").split(/;\s*|；\s*|\n+/)) {
      const message = part.trim();
      if (!message) continue;
      const deferred = /^NEWS_BUDGET_DEFERRED(?:\s*:|$)/.test(message);
      const seen = deferred ? seenDeferrals : seenErrors;
      if (seen.has(message)) continue;
      seen.add(message);
      (deferred ? deferrals : errors).push({ ...notice, error: message });
    }
  }

  return {
    last_run_at: latestRun,
    last_success_at: successful,
    freshness_hours: REVIEW_MAX_AGE_HOURS,
    run_summary: {
      started_at: runStartedAt,
      finished_at: runFinishedAt,
      running: Boolean(runStartMs && !runFinishedAt),
      collected: recentPosts.length,
      kept: keptPosts.length,
      filtered: Math.max(0, recentPosts.length - keptPosts.length),
      candidates: recentStories.length,
      published: publishedStories.length
    },
    post_counts: countBy(postRows, "processing_status"),
    story_counts: countBy(stories, "status"),
    recent_errors: errors.slice(0, 5),
    budget_deferrals: deferrals.slice(0, 5),
    sampled_posts: postRows.length,
    query_count: stateRows.length
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  try {
    await authenticateAdmin(event);
    const input = JSON.parse(event.body || "{}");
    if (safeText(input.action, 40) !== "list") return json(400, { error: "只支持list操作" });
    const stories = await loadStories();
    // A pending update does not unpublish the existing article.
    const ids=[...new Set(stories.map(s=>s.article_id).filter(Boolean))];
    const published=new Map();
    for(let offset=0;offset<ids.length;offset+=100){
      const rows=await rest('articles',{query:{select:'id,title,summary,content,published_at',id:`in.(${ids.slice(offset,offset+100).join(',')})`,status:'eq.published',visibility:'eq.public',limit:100}});
      for(const article of rows||[])published.set(String(article.id),article);
    }
    for(const story of stories){
      const article=published.get(String(story.article_id));
      if(article && !['published','rejected','failed'].includes(story.status)){
        story.pending_update=true;
        story.status='published';
        story.title=article.title;story.summary=article.summary;story.content=article.content;
        story.published_at=article.published_at;
        story.decision_reason='文章已发布；新材料仍在处理，不影响现有公开页面。';
      }
    }
    const activeStories = stories.filter((story) => !["rejected", "failed"].includes(String(story.status || "")));
    const postsByFingerprint = await loadLeadPosts(activeStories);
    const prepared = prepareStories(activeStories, postsByFingerprint)
      .filter((story) => timeValue(story.source_created_at || story.last_seen_at || story.updated_at) >= Date.now() - REVIEW_MAX_AGE_HOURS * 3600000)
      .sort((a, b) => timeValue(b.source_created_at || b.last_seen_at || b.updated_at) - timeValue(a.source_created_at || a.last_seen_at || a.updated_at));
    const chinese = prepared.filter(chineseReady);
    // Editors must be able to translate, route or reject every pending candidate.
    // Language and topic restrictions belong to publication, not the work queue.
    const visible = prepared.filter((story) =>
      story.status !== "published"
      || isIceEnforcementText(story.title, story.summary, story.content)
      || (
        story.status === "published"
        && story.human_review_status === "not_required_official"
        && Boolean(story.article_id)
        && Number(story.official_source_count || 0) > 0
      )
    );
    const visibleStories = new Set(visible);
    const pendingTranslation = prepared.filter((story) => !chineseReady(story)).length;
    const pendingRouting = prepared.filter((story) => chineseReady(story) && !visibleStories.has(story)).length;
    return json(200, {
      stories: visible,
      pipeline: { ...(await pipelineStatus(stories)), pending_translation: pendingTranslation, pending_routing: pendingRouting },
      dedupe: {
        scanned: activeStories.length,
        visible: visible.length,
        hidden_archived: stories.length - activeStories.length,
        hidden_duplicates: Math.max(0, activeStories.length - prepared.length),
        hidden_pending_translation: pendingTranslation,
        hidden_non_ice: pendingRouting
      }
    });
  } catch (error) {
    console.error("ICE review list v3 error:", error);
    return json(error.statusCode || 500, { error: error.message || String(error) });
  }
};
