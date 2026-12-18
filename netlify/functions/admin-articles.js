const {
  safeText,
  rest,
  authenticateAdmin
} = require("./_shared/supabase-admin");
const {
  makeSlug,
  generateSummary,
  generateSeoKeywords
} = require("./_shared/article-seo");
const {
  suggestTitles,
  TITLE_MODEL,
  uploadManualCover,
  generateCover
} = require("./_shared/article-ai");
const { isIceEnforcementText } = require("./_shared/ice-enforcement");
const { routeOfficialContent } = require("./_shared/official-content-routing");
const { CHINA_HOT_CATEGORY, isChinaHotCategory, isChinaHotHeadline } = require("./_shared/china-hot-headlines");
const { listManagedArticles, setManagedArticlePin } = require("./_shared/article-admin-actions");
const { publicDatabaseError } = require("./_shared/article-list-reader");
const writingStandard = require("./_shared/news-writing-standard");

const {saveManualArticle,lookupManualPublication}=require('./_shared/manual-article-save');
const {firstPublication}=require('./_shared/first-publication');
const { republishArticle } = require("./_shared/republish-article");
const ALLOWED_STATUS = new Set(["draft", "published", "hidden"]);
const ADMIN_ACTIONS = new Set(["bootstrap", "list", "pin", "status", "suggest_titles", "upload_cover", "generate_cover", "save_article", "republish_article", "publication_status"]);
const ICE_CATEGORIES = new Set(["ICE执法动态", "ICE执法", "驱逐快报"]);
const IMMIGRATION_CATEGORY = "移民美国";

const IMMIGRATION_PROCESS_TERMS = [
  "签证", "绿卡", "入籍", "公民申请", "移民申请", "移民签证", "身份转换", "调整身份", "排期", "签证公告",
  "移民局", "移民法庭", "移民法官", "赴美", "入境美国", "庇护", "临时保护身份",
  "uscis", "美国公民及移民服务局", "nvc", "领事馆面签", "移民签证",
  "f-1", "f1学生", "j-1", "m-1", "cpt", "opt", "stem opt", "i-20", "sevis",
  "h-1b", "l-1", "o-1", "h-2a", "h-2b", "tn签证", "e-1", "e-2", "r-1",
  "eb-1", "eb1", "eb-2", "eb2", "niw", "perm", "eb-3", "eb3", "eb-4", "eb4", "eb-5", "eb5",
  "婚姻绿卡", "婚绿", "f2a", "k-1", "cr-1", "ir-1", "i-130", "i-485", "i-864", "ds-260",
  "政治庇护", "庇护申请", "庇护面谈", "庇护时钟", "i-589", "vawa", "u签证", "t签证", "sijs", "tps",
  "n-400", "n400", "n-600", "n600", "工卡", "ead", "advance parole", "回美证"
];

const GENERAL_CRIME_TERMS = [
  "警方", "警察", "警局", "枪击", "刺伤", "命案", "抢劫", "盗窃", "诈骗", "纵火",
  "酒驾", "醉驾", "肇事", "刑事指控", "嫌疑人", "法院判刑"
];

const US_POLITICS_TERMS = [
  "白宫", "国会", "参议院", "众议院", "总统", "州长", "行政命令", "最高法院",
  "上诉法院", "联邦法院", "法案", "听证会", "政府政策"
];

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      "X-Editorial-Standard": writingStandard.VERSION,
      "X-Editorial-AI-Configured": process.env.OPENAI_API_KEY ? "true" : "false",
      "X-Editorial-Title-Model": TITLE_MODEL,
      "X-AI-Budget-Guard": "mandatory-reservation-v1"
    },
    body: JSON.stringify(body)
  };
}

function nowIso() {
  return new Date().toISOString();
}

async function loadAdminBootstrap(actor) {
  const rows = await rest("categories", {
    query: {
      select: "id,name,slug,sort_order",
      is_active: "eq.true",
      order: "sort_order.asc,name.asc"
    },
    timeoutMs: 8000
  });
  return {
    admin: actor.admin,
    categories: Array.isArray(rows) ? rows : []
  };
}

function normalizeTitle(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\p{P}\p{S}\s]+/gu, "")
    .trim();
}

// Category must be established by the headline and opening lead, not by incidental
// words buried later in the article.
function normalizedArticleText(title, content) {
  return `${String(title || "")} ${String(content || "").slice(0, 1200)}`
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function containsAny(text, terms) {
  return terms.some((term) => text.includes(String(term).toLowerCase()));
}

function enforceImmigrationCategory(title, content, categoryName) {
  if (categoryName !== IMMIGRATION_CATEGORY) {
    return { categoryName, corrected: false, reason: "" };
  }

  const route = routeOfficialContent(title, "", content, []);
  if (route) return { categoryName: route.categoryName, corrected: true, reason: route.reason };

  const error = new Error("“移民美国”旧项目已删除。请将稿件发布到移民美国知识库的具体表格或签证模块；ICE、刑事案件和政府政策请分别选择ICE执法动态、美国警情或美国时政。");
  error.statusCode = 400;
  throw error;
}

function enforceChinaHotCategory(title, content, categoryName) {
  if (!isChinaHotCategory(categoryName)) return;
  if (isChinaHotHeadline(title, content)) return;
  const error = new Error("该稿不属于“中国热门头条”。该栏目只收录以中国大陆事件、地点、机构或社会议题为主体的新闻；美国新闻请发布到美国时政或美国警情。");
  error.statusCode = 400;
  throw error;
}

async function assertNoPublishedDuplicate(title, excludeId = "") {
  const wanted = normalizeTitle(title);
  if (wanted.length < 8) return;
  const rows = await rest("articles", {
    query: {
      select: "id,title,published_at,status",
      status: "eq.published",
      order: "published_at.desc.nullslast,created_at.desc",
      limit: "500"
    }
  });
  const duplicate = (Array.isArray(rows) ? rows : []).find((row) =>
    String(row?.id || "") !== String(excludeId || "") && normalizeTitle(row?.title) === wanted
  );
  if (duplicate) {
    const error = new Error(`检测到重复稿：已有已发布文章「${duplicate.title}」`);
    error.statusCode = 409;
    error.existingArticleId = duplicate.id;
    throw error;
  }
}

async function listArticles(input) {
  return listManagedArticles(input,rest);
}

function assertPublishInput(title, content, options = {}) {
  try {
    writingStandard.assertPublishTitle(title, options);
    writingStandard.assertReaderBody(content);
  } catch (error) {
    if (!Number(error?.statusCode)) error.statusCode = 400;
    throw error;
  }
}

async function updateStatus(input) {
  const id = safeText(input.article_id, 100);
  const status = safeText(input.status, 30);
  if (!id || !ALLOWED_STATUS.has(status)) {
    const error = new Error("文章ID或状态无效");
    error.statusCode = 400;
    throw error;
  }

  let publicationArticle;
  if (status === "published") {
    const existing = await rest("articles", {
      query: { select: "id,title,content,status,published_at,created_at,metadata,automation_source", id: `eq.${id}`, limit: "1" }
    });
    const article = Array.isArray(existing) ? existing[0] : null;
    if (!article?.title) {
      const error = new Error("找不到待发布文章");
      error.statusCode = 404;
      throw error;
    }
    assertPublishInput(article.title, article.content, { existingTitle: article.title, existingStatus: article.status, designatedTitle: article.metadata?.designated_title });
    await assertNoPublishedDuplicate(article.title, id);
    publicationArticle = article;
  }

  const patch = {
    status,
    visibility: status === "published" ? "public" : "private"
  };
  if (status === "published") {
    patch.published_at = await firstPublication(publicationArticle, rest, nowIso());
    patch.metadata = {...publicationArticle.metadata, first_published_at: patch.published_at};
  }
  const rows = await rest("articles", {
    method: "PATCH",
    query: { id: `eq.${id}` },
    body: patch,
    prefer: "return=representation"
  });
  return Array.isArray(rows) ? rows[0] : rows;
}

function validateExternalCover(value) {
  const url = safeText(value, 2000);
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
    return parsed.toString();
  } catch {
    const error = new Error("封面图片链接格式无效");
    error.statusCode = 400;
    throw error;
  }
}

async function saveArticle(input, actor) {
  const title = safeText(input.title, Infinity);
  const content = safeText(input.content, Infinity);
  let categoryId = safeText(input.category_id, 100) || null;
  let categoryName = safeText(input.category_name, 80) || "美国时政";
  const requestedStatus = safeText(input.status, 30) || "draft";
  const author = safeText(input.author, 120) || "Tang Ren Daily";
  const autoAiCover = Boolean(input.auto_ai_cover);
  const categoryPolicy = enforceImmigrationCategory(title, content, categoryName);
  categoryName = categoryPolicy.categoryName;
  enforceChinaHotCategory(title, content, categoryName);
  if (isChinaHotCategory(categoryName)) categoryName = CHINA_HOT_CATEGORY;
  if (categoryPolicy.corrected) categoryId = null;
  const isIceBrief = ICE_CATEGORIES.has(categoryName);

  if (!title) {
    const error = new Error("标题不能为空");
    error.statusCode = 400;
    throw error;
  }
  if (!content.trim()) {
    const error = new Error("正文不能为空");
    error.statusCode = 400;
    throw error;
  }
  if (!ALLOWED_STATUS.has(requestedStatus)) {
    const error = new Error("文章状态无效");
    error.statusCode = 400;
    throw error;
  }
  if (requestedStatus === "published") {
    assertPublishInput(title, content, { designatedTitle: input.designated_title });
  }
  // The indexed database trigger remains authoritative for title deduplication.
  // Do not scan 500 unrelated articles before every manual write.

  const summary = generateSummary(content, title);
  const seoKeywords = generateSeoKeywords(title, categoryName, content);
  const coverImage = validateExternalCover(input.cover_image);
  // A cover is optional. Publishing must never wait for image generation.
  const storedStatus = requestedStatus;
  const time = nowIso();

  const payload = {
    title,
    slug: makeSlug(title),
    summary,
    content,
    category_id: categoryId,
    category_name: categoryName,
    cover_image: coverImage,
    seo_keywords: seoKeywords,
    author,
    status: storedStatus,
    visibility: storedStatus === "published" ? "public" : "private",
    published_at: storedStatus === "published" ? time : null,
    created_at: time,
    topic_key: isIceBrief ? "ice" : null,
    metadata: {
      publisher_version: "admin-publisher-v2",
      ...(input.designated_title === title ? { designated_title: title } : {}),
      seo_automatic: true,
      summary_automatic: true,
      ai_cover_requested: autoAiCover,
      ai_cover_generated: false,
      ai_cover_processing: false,
      requested_status: requestedStatus,
      published_by: actor.user.email || actor.admin.email || "",
      // A category selected in the manual publisher is an explicit editorial
      // decision. Persist it so the database applies the same category after
      // all automatic topic triggers have run.
      human_category_override: categoryName,
      human_category_override_updated_at: time,
      ice_length_policy: isIceBrief ? "news-value-not-character-count" : undefined,
      category_policy: categoryPolicy.reason || undefined,
      category_auto_corrected: categoryPolicy.corrected || undefined
    }
  };

  const receipt=await saveManualArticle(payload,input,actor,rest);
  const article=receipt.article;

  return {
    ...receipt,
    article,
    seo_keywords: seoKeywords,
    summary,
    cover_image: coverImage,
    ai_cover_generated: false,
    background_required: false,
    background_article_id: null
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  let operation = "authenticate";
  try {
    const actor = await authenticateAdmin(event);
    let input;
    try {
      input = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "请求内容不是有效的 JSON" });
    }
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return json(400, { error: "请求内容必须是 JSON 对象" });
    }
    if (typeof input.action !== "string") return json(400, { error: "未知操作" });
    const action = safeText(input.action, 60);
    if (!ADMIN_ACTIONS.has(action)) return json(400, { error: "未知操作" });
    operation = action;

    if (action === "bootstrap") return json(200, await loadAdminBootstrap(actor));
    if (action === "list") return json(200, await listArticles(input));
    if (action === "pin") return json(200, await setManagedArticlePin(input,actor,rest));
    if (action === "status") return json(200, { article: await updateStatus(input) });
    if (action === "suggest_titles") return json(200, { titles: await suggestTitles(input) });
    if (action === "upload_cover") return json(200, { url: await uploadManualCover(input) });
    if (action === "generate_cover") return json(200, { url: await generateCover(input), ai_generated: true });
    if (action === "republish_article") return json(200, { article: await republishArticle(input, actor, rest, { validateExternalCover, assertNoPublishedDuplicate }) });
    if (action === "save_article") return json(200, await saveArticle(input, actor));
    if (action === "publication_status") return json(200, await lookupManualPublication(input,actor,rest));
    return json(400, { error: "未知操作" });
  } catch (error) {
    const databaseError=publicDatabaseError(error);
    const status = databaseError?.status || error.statusCode || 500;
    console.error("Admin article API error:", {
      operation,
      requestId: event.headers?.["x-nf-request-id"],
      upstreamRequestId: error.requestId,
      status,
      code: databaseError?.code || error.code,
      name: error.name
    });
    if(databaseError)return json(databaseError.status,{error:databaseError.message,code:databaseError.code});
    const payload = { error: error.message || String(error), code:error.code || undefined, request_id:error.requestId || undefined };
    if (error.existingArticleId) payload.existing_article_id = error.existingArticleId;
    return json(error.statusCode || 500, payload);
  }
};
