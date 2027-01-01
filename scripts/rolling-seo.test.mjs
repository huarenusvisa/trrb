import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectArticlePage} from './rolling-seo.mjs';

const url='https://trrb.net/hot-headlines/rolling-hot-2134861416741937301';
const title='安庆骑手展示雪天接单价，一单2.6元';
const body='12月19日，安徽安庆一名骑手在雪中拍下了接单画面。视频在美东时间20日发布。';
const cover='https://pbs.twimg.com/media/scene.jpg?a=1&b=2';
const published='2026-12-21T04:12:03.000Z';
const schema={
 '@context':'https://schema.org','@type':'NewsArticle',mainEntityOfPage:{'@id':url},
 headline:title,image:[cover],author:{'@type':'Organization',name:'唐人日报编辑部'},
 datePublished:published,dateModified:published
};
const canonical='<link href="'+url+'" rel="canonical" />';
function page(json=schema){
 return `<html><head><title>${title}｜唐人日报</title>
 ${canonical}<meta name="robots" content="index,follow,max-image-preview:large" />
 <script type="application/ld+json" data-trrb-edge-schema>${JSON.stringify(json)}</script>
 <script type="application/ld+json" data-trrb-edge-breadcrumb>{"@type":"BreadcrumbList"}</script>
 </head><body><article class="container article-page" id="article-root" data-prerendered="true">
 <header><h1>${title}</h1><time datetime="${published}">纽约时间</time></header>
 <img class="article-image" src="${cover.replace('&','&amp;')}" />
 <div class="article-body"><p>图为原帖画面</p><p>${body}</p></div>
 <nav><a>${body}</a></nav></article><script type="application/json">${JSON.stringify({title,body})}</script></body></html>`;
}
function response(html,headers={}){
 return new Response(html,{headers:{'content-type':'text/html; charset=utf-8',Link:'<'+url+'>; rel="canonical"',...headers}});
}
const read=(html,headers={})=>inspectArticlePage(url,title,async()=>response(html,headers),body,published);

test('one production GET checks the visible story and both matching canonical declarations',async()=>{
 let calls=0;
 const result=await inspectArticlePage(url,title,async (u,options)=>{
  calls++;
  assert.equal(u.href,url);
  assert.equal(options.redirect,'error');
  assert(options.signal);
  return response(page());
 },body,'2026-12-20T23:12:03-05:00');
 assert.equal(calls,1);
 assert.deepEqual(result,{live:true,seoOk:true,issues:[]});
 assert((await read(page({'@graph':[{...schema,image:{url:cover}}]}))).seoOk);
});
test('metadata problems are observable without marking a readable article offline',async()=>{
 for(const [html,headers,issue] of [
  [page().replace(canonical,''),{},'canonical'],
  [page().replace(canonical,canonical+canonical),{},'canonical'],
  [page().replace(canonical,canonical.replace(url,url+'9')),{},'canonical'],
  [page(),{Link:'<https://trrb.net/>; rel="canonical"'},'canonical'],
  [page(),{'X-Robots-Tag':'googlebot: noindex, follow'},'noindex'],
  [page().replace('index,follow','noindex,follow'),{},'noindex'],
  [page().replace('index,follow','none'),{},'noindex'],
  [page().replace('<title>'+title,'<title>旧标题'),{},'title'],
  [page().replace(JSON.stringify(schema),'invalid'),{},'invalid-json-ld'],
  [page([schema,schema]),{},'news-article-count'],
  [page({...schema,headline:'旧标题'}),{},'headline'],
  [page({...schema,author:{}}),{},'author'],
  [page({...schema,image:['https://trrb.net/trrb-logo-cropped.webp']}),{},'image'],
  [page({...schema,datePublished:'2026-12-19T04:00:00Z'}),{},'date-published'],
  [page({...schema,dateModified:'2026-12-19T04:00:00Z'}),{},'date-modified'],
  [page({...schema,datePublished:'2026-02-30T10:11:00Z'}),{},'date-published'],
  [page().replace('<time datetime="'+published,'<time datetime="2026-12-20T04:00:00Z'),{},'byline-date']
 ]){
  const check=await read(html,headers);
  assert.equal(check.live,true,issue);
  assert.equal(check.seoOk,false,issue);
  assert(check.issues.includes(issue),JSON.stringify(check));
 }
});
test('links, scripts, metadata or old cached articles cannot stand in for a live report',async()=>{
 for(const html of [page().replace('<p>'+body+'</p>','<p>此前新闻</p>'),
  page().replace('<h1>'+title,'<h1>另一则新闻'),page().replace(/<article[\s\S]*?<\/article>/,''),
  '<script>'+JSON.stringify({title,body})+'</script>',page().replace('<p>'+body+'</p>','<!--'+body+'-->')]){
  assert.equal((await read(html)).live,false);
 }
});
test('unsafe URLs, redirects, timeouts, oversized responses and non-HTML responses fail closed',async()=>{
 let calls=0;
 for(const u of [url.replace('trrb.net','trrb.net.example'),url.replace('https:','http:'),url+'?preview=1',url.replace('trrb.net','me@trrb.net')]){
  assert.equal((await inspectArticlePage(u,title,async()=>{calls++;})).live,false);
 }
 assert.equal(calls,0);
 for(const fetcher of [async()=>{throw new Error('timeout');},async()=>new Response(null,{status:302}),async()=>response('x'.repeat(600001)),async()=>new Response(page())]){
  const check=await inspectArticlePage(url,title,fetcher,body);
  assert(!check.live && !check.seoOk && check.issues.length);
 }
});

test('verify current and legacy public sections while restricting external destinations',async()=>{
 for(const section of ['trump','important-news']){
  const target=url.replace('hot-headlines',section);
  assert.equal((await inspectArticlePage(target,title,async()=>response(page().replaceAll(url,target)),body,published)).live,true);
  assert.deepEqual((await inspectArticlePage(target.replace('trrb.net','example.org'),title,async()=>response(page()),body)).live,false);
 }
});
