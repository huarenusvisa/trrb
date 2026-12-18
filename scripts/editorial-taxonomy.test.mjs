
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import taxonomy from '../article-taxonomy.js';
import reading from '../netlify/edge-functions/editorial-reading.ts';
import redirect from '../netlify/edge-functions/01-listing-category-canonical.ts';
process.env.SUPABASE_URL='https://example.test';process.env.SUPABASE_SERVICE_ROLE_KEY='test-key';
const {default: collection}=await import('../netlify/functions/public-reading-articles.ts');
const id='f63d8ed2-daa5-4eb4-85cd-56172f9d0579';
test('publishing excludes community, topics, data and duplicate ICE',()=>{
 const rows=[['中国热门头条','hot-headlines'],['美国时政','us-politics'],['中国政治','china-politics'],['ICE执法与警情','iceandpolice'],['华人生活','chinese-community'],['移民美国知识库','immigrate'],['移民社区','community'],['ICE','ice'],['习近平','xijinping'],['特朗普实时动态','trump'],['美国中期选举实时追踪','midterm-elections'],['移民法官通过率','immigration-judge-approval-rate']].map(([name,slug],i)=>({id:String(i),name,slug}));
 assert.deepEqual(taxonomy.categories(rows).map(x=>x.slug),['hot-headlines','us-politics','china-politics','iceandpolice','immigrate']);
 const html=taxonomy.options(rows);assert.ok(html.includes('<optgroup label="新闻栏目">'));assert.ok(html.includes('<optgroup label="移民知识">'));assert.doesNotMatch(html,/特朗普|习近平|移民社区|法官通过率|华人生活/);
 assert.doesNotMatch(taxonomy.options([{id:'" onfocus="bad',name:'<img>',slug:'custom'}]),/<img>| onfocus="bad/);
});
test('invalid reading filters do not reach the database',async t=>{
 t.mock.method(globalThis,'fetch',()=>{throw new Error('should not fetch')});
 for(const suffix of ['?kind=private','?path=humanitarian,visibility.eq.private','?topic=a)&or=(id.neq.x'])assert.equal((await collection(new Request('https://trrb.net/api'+suffix))).status,400);
 assert.equal((await collection(new Request('https://trrb.net/api',{method:'POST'}))).status,405);
});
test('knowledge collections enforce public visibility and strip private fields',async t=>{
 const requests=[];t.mock.method(globalThis,'fetch',async url=>{requests.push(new URL(url));return Response.json([{id,title:'庇护工卡解读',summary:'正文简介',category_name:'移民美国知识库',source_url:'private',metadata:{private:true},content:'not a list field'}]);});
 const data=await(await collection(new Request('https://trrb.net/api?kind=knowledge&path=humanitarian&topic=c08-ead&limit=999'))).json();
 const query=requests[0].searchParams;for(const [key,value] of Object.entries({status:'eq.published',visibility:'eq.public',hidden_at:'is.null',archived_at:'is.null',limit:'50'}))assert.equal(query.get(key),value);
 assert.equal(query.get('category_name'),'eq.移民美国知识库');assert.equal(query.get('or'),null);assert.equal(query.get('metadata->>knowledge_path'),'eq.humanitarian');assert.equal(query.get('metadata->knowledge_topics'),'cs.["c08-ead"]');
 assert.equal(data.articles[0].url,'/a/'+id);assert.equal(data.articles[0].source_url,undefined);assert.equal(data.articles[0].metadata,undefined);assert.equal(data.articles[0].content,undefined);
 assert.equal((await collection(new Request('https://trrb.net/api?kind=life'))).status,410);
 assert.equal(requests.length,1);
});
test('knowledge HTML includes escaped article links without forwarding visitor credentials',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(new URL(url).pathname,'/.netlify/functions/public-reading-articles');assert.deepEqual(Object.keys(options.headers),['Accept']);return Response.json({articles:[{id,title:'<img src=x onerror=bad>',summary:'<script>bad</script>'},{id:'../private',title:'unsafe-id'}]});});
 const response=await reading(new Request('https://trrb.net/immigrate/',{headers:{Cookie:'private',Authorization:'private'}}),{next:async()=>new Response('<html><head></head><body><main></main></body></html>',{headers:{'content-type':'text/html',etag:'old','content-length':'1'}})});
 const html=await response.text();assert.ok(html.includes('href="/a/'+id+'"'));assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img|<script>|unsafe-id/);assert.equal(response.headers.get('etag'),null);assert.equal(response.headers.get('cache-control'),'no-store');
});
test('collection outage preserves the knowledge directory and site search',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw new Error('offline')});
 const response=await reading(new Request('https://trrb.net/immigrate/'),{next:async()=>new Response('<head></head><main>existing-directory</main>',{headers:{'content-type':'text/html'}})});
 const html=await response.text();assert.ok(html.includes('existing-directory'));assert.ok(html.includes('站内搜索'));
});
test('legacy category links resolve to actual public collections',async()=>{
 for(const [name,destination] of [['移民社区','/community/'],['移民美国知识库','/immigrate/#editorial-reading'],['ICE','/iceandpolice']]){
 const response=await redirect(new Request('https://trrb.net/listing.html?category='+encodeURIComponent(name)),{next:()=>{throw new Error('must redirect')}});
 assert.equal(response.status,301);assert.equal(response.headers.get('location'),'https://trrb.net'+destination);
 }
});
test('retired life collection returns 410 without changing article routes', async()=> {
 const next = () => Response.json({next:true});
 for (const path of ['/us-society','/us-society/','/listing.html?category=美国社会','/chinese-community','/chinese-community/','/chinese-community/index.html','/listing.html?category=华人生活']) {
  const result = await redirect(new Request('https://trrb.net'+path),{next});
  assert.equal(result.status,410);
  assert.equal(result.headers.get('x-robots-tag'),'noindex');
 }
 const article = await redirect(new Request('https://trrb.net/chinese-community/article'),{next});
 assert.equal(await article.json().then(data=>data.next),true);
});
test('both admin entry points share the category policy',()=>{
 const html=readFileSync('admin/index.html','utf8');assert.ok(html.indexOf('/article-taxonomy.js')<html.indexOf('./admin.js?'));
 for(const file of ['admin/admin.js','admin/article-edit-manager.js'])assert.ok(readFileSync(file,'utf8').includes('TRRBArticleTaxonomy.options'));
});
