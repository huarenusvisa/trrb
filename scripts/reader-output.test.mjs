import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the rendering paths with a legacy row. No production requests.
process.env.SUPABASE_URL='https://database.test';
process.env.SUPABASE_SERVICE_ROLE_KEY='fixture';
globalThis.Deno={env:{get:key=>process.env[key]}};
await import('../netlify/functions/_shared/supabase-admin.js');
const id='0f8fad5b-d9cb-469f-a165-70867728950e';
const now=new Date(Date.now()-60000).toISOString();
const title='特朗普政府经X账号“SampleDesk”发布雪中接单画面';
const summary='据该帖，订单基础费用为2.2元，另含0.4元红包。';
const row={
 id, title, summary, content:'唐人日报12月24日讯：李老师不是你老师发布了视频。'+summary+'正文'.repeat(820),
 slug:'rolling-us-123',publication_path:'/us-politics/rolling-us-123',
 publication_revision:'v1',publication_html:'<p>唐人日报12月24日讯：订单金额为2.6元。</p>',
 category_name:'美国时政',author:'唐人日报编辑部',seo_keywords:'雪天,外卖,@SampleDesk',
 status:'published',visibility:'public',published_at:now,created_at:now,updated_at:now,
 source_account:'@SampleDesk',source_name:'SampleDesk',source_url:'https://x.com/SampleDesk/status/123',
 metadata:{research_urls:['https://x.com/SampleDesk/status/123'],editorial_depth:'standard'}
};
function fixture(t){
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  assert.equal(opts?.method??'GET','GET');
  const u=new URL(url);
  assert.equal(u.origin,'https://database.test');
  if(u.pathname.endsWith('/categories'))return Response.json([]);
  if(u.pathname.endsWith('/china_political_people'))return Response.json([{name:'测试',person_key:'fixture',aliases:[],scope_enabled:true}]);
  if(u.pathname.endsWith('/article_translations'))return Response.json([{article_id:id,title,source_article_updated_at:now}]);
  assert.equal(u.pathname,'/rest/v1/articles');
  return Response.json([row]);
 });
}
function check(text){
 assert.match(text,/雪中接单画面/);
 assert.doesNotMatch(text,/SampleDesk|李老师不是你老师|据该帖|source_account|source_name|research_urls|x\.com\//i);
 assert.equal(row.source_account,'@SampleDesk');
}

test('long and short URLs render the same reader copy in HTML, SEO, hydration and feeds',async t=>{
 fixture(t);
 for(const [module,path] of [['article-prerender',row.publication_path],['article-prerender','/a/'+id],['feed-live','/feed.xml'],['news-sitemap-live','/news-sitemap.xml']]){
  const {default:handler}=await import('../netlify/edge-functions/'+module+'.ts');
  const response=await handler(new Request('https://trrb.net'+path),{next:assert.fail});
  assert.equal(response.status,200);
  const markup=await response.text();
  check(markup);
  if(module==='article-prerender'){
   assert.match(markup,/订单金额为2\.6元/);
   assert.match(markup,/NewsArticle/);
   assert.ok(response.headers.get('link').includes(row.publication_path));
  }
 }
});

test('reader APIs filter old text while retaining membership, IDs and translation revisions',async t=>{
 fixture(t);
 for(const [name,params] of [['public-article',{id}],['public-articles',{}],['public-articles',{view:'neighbors',term:'雪天'}],['public-articles',{view:'neighbors',id}],['public-articles',{view:'neighbors',limit:'180',offset:'540'}],['public-articles',{q:id}],['public-category-page',{category:'美国时政'}],['public-article-translation',{id,locale:'en'}],['public-article-translation',{ids:id,locale:'zh-TW'}]]){
  const {handler}=await import('../netlify/functions/'+name+'.js');
  const res=await handler({httpMethod:'GET',queryStringParameters:params});
  assert.equal(res.statusCode,200);
  check(res.body);
  assert.ok(res.body.includes(id));
  if(name==='public-article-translation')assert.ok(res.body.includes(now));
 }
 for(const [name,params] of [['public-reading-articles',{}],['public-knowledge-archive',{}],['public-home-articles',{}],['public-home-bundle',{}],['public-home-focus',{}],['public-editorial-articles',{category:'美国执法与警情'}],['public-article-search',{q:id}]]){
  const {default:handler}=await import('../netlify/functions/'+name+'.ts');
  const res=await handler(new Request('https://trrb.net/.netlify/functions/'+name+'?'+new URLSearchParams(params)));
  assert.equal(res.status,200);
  const payload=await res.json();
  assert.equal(payload.articles[0].id,id);
  check(JSON.stringify(payload));
 }
});

test('the related-reading API rejects malformed filter input',async()=>{
 const {handler}=await import('../netlify/functions/public-articles.js');
 for(const invalid of [{id:'abc'},{term:'x*,title.ilike.*'},{offset:'-1'},{limit:'10000'}]){
  const res=await handler({httpMethod:'GET',queryStringParameters:{view:'neighbors',...invalid}});
  assert.equal(res.statusCode,400);
 }
});
