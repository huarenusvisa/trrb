// One live collection for homepage, topic and community. Never duplicate articles.
export const BIA_COVER = 'https://fwiznbpsqkfgkvyznebz.supabase.co/storage/v1/object/public/article-images/manual/2026/12/1796316247823-ef90c69c-a461-49df-91f8-8a8c8d9c10e7.webp';
export const BIA_FILTER = '(title.ilike.*BIA*,summary.ilike.*BIA*,title.ilike.*移民上诉委员会*,summary.ilike.*移民上诉委员会*,title.ilike.*移民上訴委員會*,summary.ilike.*移民上訴委員會*,title.ilike.*Board of Immigration Appeals*,summary.ilike.*Board of Immigration Appeals*)';
export const BIA_FIELDS = 'id,title,summary,content,cover_image,category_name,publication_path,published_at,created_at,status,visibility';
export function isBiaArticle(row) {
  if (row.status !== 'published' || row.visibility !== 'public') return false;
  // Membership must be explicit in the headline or summary. Body-only references pull ordinary ICE and immigration explainers into the BIA feed.
  return /(?:^|[^a-z])BIA(?=$|[^a-z])|移民上诉委员会|移民上訴委員會|Board\s+of\s+Immigration\s+Appeals/i.test([row.title,row.summary].join(' '));
}
export function biaArticleUrl(row) {
  const path = String(row.publication_path || '');
  if (/^\/(?!\/)[^\s<>"']+$/.test(path)) return path;
  return `/a/${encodeURIComponent(row.id)}`;
}
export function publicBiaArticle(row) {
  return {id:row.id,title:row.title,summary:String(row.summary || row.content || '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,240),cover_image:row.cover_image || BIA_COVER,category_name:row.category_name,url:biaArticleUrl(row),published_at:row.published_at || row.created_at};
}
export async function readBiaPage(readBatch,{page=1,limit=20,batchSize=100,maxBatches=100}={}) {
  const rows=[];let skip=(page-1)*limit;
  for(let batch=0;batch<maxBatches;batch++) {
    const candidates=await readBatch({offset:batch*batchSize,limit:batchSize});
    if(!Array.isArray(candidates)) throw new Error('Invalid BIA collection response');
    for(const row of candidates) {
      if(!isBiaArticle(row))continue;
      if(skip>0){skip--;continue;}
      if(rows.length===limit)return {rows,has_more:true};
      rows.push(row);
    }
    if(candidates.length<batchSize)return {rows,has_more:false};
  }
  throw new Error('BIA collection scan limit reached');
}
