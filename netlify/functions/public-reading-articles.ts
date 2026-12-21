import {readerArticle} from '../shared/reader-copy.mjs';
import {rest} from './_shared/supabase-admin.js';
const PATHS=new Set(['study','work','employment','family','humanitarian','change-status','citizenship']);
function json(status,data){return Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});}
export default async function readingCollection(request){
 if(request.method!=='GET')return json(405,{error:'Method not allowed'});
 const params=new URL(request.url).searchParams,kind=params.get('kind')||'knowledge',path=params.get('path')||'',topic=params.get('topic')||'';
 if(kind==='life')return json(410,{error:'Collection retired'});
 if(kind!=='knowledge')return json(400,{error:'Unknown collection'});
 if((path&&!PATHS.has(path))||(topic&&!/^[a-z0-9-]{1,40}$/.test(topic)))return json(400,{error:'Unknown knowledge topic'});
 const requested=Number(params.get('limit')||24),limit=Math.min(50,Math.max(1,Number.isFinite(requested)?Math.floor(requested):24));
 const query={select:'id,title,summary,publication_path,category_name,published_at',status:'eq.published',visibility:'eq.public',hidden_at:'is.null',archived_at:'is.null',published_at:`lte.${new Date().toISOString()}`,order:'published_at.desc.nullslast,id.desc',limit:String(limit)};
 query.category_name='eq.移民美国知识库';
 if(path)query['metadata->>knowledge_path']=`eq.${path}`;
 if(topic)query['metadata->knowledge_topics']=`cs.${JSON.stringify([topic])}`;
 try{
  const rows=await rest('articles',{query,timeoutMs:6000});
  const articles=(Array.isArray(rows)?rows:[]).map(row=>({id:row.id,title:row.title,summary:row.summary,category_name:row.category_name,published_at:row.published_at,url:`/a/${encodeURIComponent(row.id)}`}));
  return json(200,{kind,articles:articles.map(readerArticle)});
 }catch{return json(503,{error:'Articles temporarily unavailable'});}
}
