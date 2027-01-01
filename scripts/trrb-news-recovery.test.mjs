import test from 'node:test';
import assert from 'node:assert/strict';
import legacy from '../netlify/edge-functions/legacy-url-redirect.ts';
import rescue from '../netlify/edge-functions/article-stale-route-rescue.ts';
import {directoryStories} from '../netlify/edge-functions/article-prerender.ts';
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://fixture.test':'dummy'}};
const next=async()=>new Response('missing',{status:404});
for(const path of ['/chinese-community/post-2129398041069396216','/往期新闻标题/']) {
 for(const visible of [true,false]) test('verified alias '+path+' public='+visible, async t=>{
 t.mock.method(globalThis,'fetch',async u=>{
  const q=new URL(u).searchParams;
  assert.equal(q.get('articles.status'),'eq.published');
  assert.equal(q.get('articles.visibility'),'eq.public');
  assert.equal(q.get('articles.hidden_at'),'is.null');
  assert.equal(q.get('articles.archived_at'),'is.null');
  assert.match(q.get('articles.published_at'),/^lte\./);
  return Response.json([{new_path:'/old/leak',articles:visible?{publication_path:'/hot-headlines/new'}:null}]);
 });
 const r=await legacy(new Request('https://trrb.net'+path),{next});
 assert.equal(r.status,visible?301:410);
 assert.equal(r.headers.get('location'),visible?'https://trrb.net/hot-headlines/new':null);
 });
}
test('stale suffix cannot access hidden or future rows',async t=>{
 t.mock.method(globalThis,'fetch',async u=>{
 const q=new URL(u).searchParams;
 for (const [k,v] of Object.entries({status:'eq.published',visibility:'eq.public',archived_at:'is.null',hidden_at:'is.null'})) assert.equal(q.get(k),v);
 assert.match(q.get('published_at'),/^lte\./);
 return Response.json([]);
 });
 assert.equal((await rescue(new Request('https://trrb.net/news/old-wp123456'),{next})).status,404);
 assert.equal(fetch.mock.callCount(),1);
});
test('rank the same case before recency, never link self or off-site',()=>{
 const rows=['海南','台风','病房','地震','暴雨','西安出租车案件进展','西安出租车事故'].map((title,i)=>({title,canonical_url:'https://trrb.net/news/'+i}));
 const result=directoryStories(rows[6].canonical_url,{news:[...rows,{title:'西安出租车',canonical_url:'https://example.org/news/foo'}]},rows[6].title);
 assert.equal(result.length,5);assert.equal(result[0].title,rows[5].title);
 assert.ok(result.every(r=>rows.slice(0,6).includes(r)));
});
