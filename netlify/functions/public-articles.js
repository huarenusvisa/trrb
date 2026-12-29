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
    const { readerArticle } = await import('../shared/reader-copy.mjs');
    // Keep the same related-reading pool and ranking inputs as the old
    // browser query. Project only published cards, never the source row.
    if (event.queryStringParameters?.view === 'neighbors') {
      const {id='',term='',limit='180',offset='0'} = event.queryStringParameters;
      if ((id && !/^[\da-f]{8}-[\da-f]{4}-[1-5][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)) ||
          (term && !/^[\p{L}\p{N}-]{1,64}$/u.test(term)) ||
          !/^(60|180)$/.test(limit) || !/^(0|180|360|540)$/.test(offset)) return json(400,{error:'Invalid related article query'});
      const query = {
        select:'id,title,slug,summary,category_id,category_name,topic_key,cover_image,published_at,created_at',
        status:'eq.published',visibility:'eq.public',hidden_at:'is.null',archived_at:'is.null',
        published_at:'lte.'+new Date().toISOString(),order:'published_at.desc.nullslast,created_at.desc',
        offset,limit:id?'1':term?'60':limit
      };
      if(id)query.id='eq.'+id;
      if(term)query.or='(title.ilike.*'+term+'*,summary.ilike.*'+term+'*)';
      const cards = await rest('articles',{query,timeoutMs:9500});
      return json(200,{articles:cards.map(readerArticle)});
    }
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
      return json(200,{...result,articles:result.articles.map(readerArticle),generated_at:new Date().toISOString(),count:result.articles.length,offset,limit:result.page_size,next_offset:result.has_more?offset+result.page_size:null,category:category||null,q});
    }
    const query = {
      select: "id,title,slug,publication_path,summary,content,category_name,cover_image,author,status,visibility,published_at,created_at,source_url,source_name,source_account,source_platform" + (category === "中国政治" ? ",politics_editor_pick:metadata->politics_editor_pick" : "")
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
    const topics = category === '中国政治' || category === '美国时政' ? await import('../shared/editorial-topics.mjs') : null;
    const political = category === '中国政治' ? topics.isChinaPolitical : category === '美国时政' ? topics.isUsLeadership : null;
    const articles = rawArticles
      .filter(row=>!political || political(row))
      .filter((row) => !isIceCategory || isIceEnforcementText(row.title, row.summary))
      .filter((row) => !isChinaHotCategory(category) || isChinaHotEligibleRow(row))
      .map(({ content: _content, section_review: _review, review_title: _title, human_category_override: _override, metadata: _metadata, ...row }) => readerArticle(row));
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
