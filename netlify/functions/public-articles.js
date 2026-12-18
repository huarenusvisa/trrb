const publicSource = row => /https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/whyyoutouzhele(?:\/|$)/i.test(row?.source_url || '') ? {...row,source_url:''} : row;
const { rest } = require("./_shared/supabase-admin");
const { isIceEnforcementText } = require("./_shared/ice-enforcement");
const { REVIEW_SELECT, HUMAN_CATEGORY_OVERRIDE_SELECT, isChinaHotCategory, isChinaHotEligibleRow } = require("./_shared/china-hot-headlines");

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
      "X-Content-Type-Options": "nosniff"
    },
    body: JSON.stringify(body)
  };
}

const {readArticleList}=require('./_shared/article-list-reader');

function cleanSearch(value) {
  return String(value || "").trim().replace(/[(),]/g, " ").replace(/\s+/g, " ").slice(0, 120);
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "GET") return json(405, { error: "Method not allowed" });

  try {
    const requestedLimit = Number(event.queryStringParameters?.limit || 30);
    const requestedOffset = Number(event.queryStringParameters?.offset || 0);
    const limit = Math.min(Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 30, 1), 60);
    const offset = Math.max(Number.isFinite(requestedOffset) ? requestedOffset : 0, 0);
    const category = String(event.queryStringParameters?.category || "").trim().slice(0, 80);
    const isIceCategory = category === "ICE执法动态";
    const q = cleanSearch(event.queryStringParameters?.q || "");

    const crime = category === '美国警情' ? (await import('../shared/editorial-topics.mjs')).CRIME_FILTER : null;
    if(q){
      const result=await readArticleList({q,category:category||null,offset,page_size:limit}, {publicOnly:true},crime ? (table,options)=>{
        // Apply the subtype to all search partitions and the fallback without
        // replacing the reader's publication clock or full-text predicates.
        const query={...options.query};
        delete query.category_name;
        query.and='('+[query.and?.slice(1,-1),'or'+crime].filter(Boolean).join(',')+')';
        return rest(table,{...options,query});
      } : rest);
      return json(200,{...result,articles:result.articles.map(publicSource),generated_at:new Date().toISOString(),count:result.articles.length,offset,limit:result.page_size,next_offset:result.has_more?offset+result.page_size:null,category:category||null,q});
    }
    const query = {
      select: "id,title,slug,publication_path,summary,content,category_name,cover_image,author,status,visibility,published_at,created_at,source_url,source_name,source_account,source_platform"
        + (isChinaHotCategory(category) ? `,${HUMAN_CATEGORY_OVERRIDE_SELECT},${REVIEW_SELECT}` : ""),
      status: "eq.published",
      visibility: "eq.public",
      hidden_at: "is.null", archived_at: "is.null", published_at: `lte.${new Date().toISOString()}`,
      order: "published_at.desc.nullslast,created_at.desc",
      limit: String(limit),
      offset: String(offset)
    };
    if (crime) query.or = crime;
    else if (isIceCategory) {
      query.or = "(topic_key.eq.ice,category_name.eq.ICE执法与警情,category_name.eq.ICE执法动态,category_name.eq.ICE执法,category_name.eq.驱逐快报)";
    } else if (["热门头条", "中国热门头条"].includes(category)) {
      query.category_name = "in.(热门头条,中国热门头条)";
    } else if (category) query.category_name = "eq." + category;
    if (q) query.or = `(title.ilike.*${q}*,summary.ilike.*${q}*)`;

    const rows = await rest("articles", { query });
    const rawArticles = Array.isArray(rows) ? rows : [];
    const political = category === '中国政治' ? (await import('../shared/editorial-topics.mjs')).isChinaPolitical : null;
    const articles = rawArticles
      .filter(row=>!political || political(row))
      .filter((row) => !isIceCategory || isIceEnforcementText(row.title, row.summary))
      .filter((row) => !isChinaHotCategory(category) || isChinaHotEligibleRow(row))
      .map(({ content: _content, section_review: _review, review_title: _title, human_category_override: _override, metadata: _metadata, ...row }) => publicSource(row));
    return json(200, {
      generated_at: new Date().toISOString(),
      count: articles.length,
      offset,
      limit,
      next_offset: rawArticles.length === limit ? offset + limit : null,
      has_more: rawArticles.length === limit,
      category: category || null,
      q: q || null,
      articles
    });
  } catch (error) {
    console.error("Public articles error:", error);
    return json(error.statusCode || 500, { error: error.message || String(error) });
  }
};
