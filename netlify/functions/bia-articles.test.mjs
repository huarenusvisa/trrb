import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SUPABASE_URL='https://test.example';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-key';
const {handler}=await import('./bia-articles.mjs');
test('BIA API rejects invalid pagination without touching the database',async t=>{
 t.mock.method(globalThis,'fetch',()=>{throw new Error('unexpected database access');});
 assert.equal((await handler({httpMethod:'GET',queryStringParameters:{page:'-1'}})).statusCode,400);
 assert.equal((await handler({httpMethod:'POST'})).statusCode,405);
});
test('BIA API returns the same published articles with original URLs, no full content or drafts',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
  const q=new URL(url).searchParams;assert.equal(q.get('status'),'eq.published');assert.equal(q.get('visibility'),'eq.public');
  return Response.json([{id:'1',title:'BIA反腐裁决',status:'published',visibility:'public',publication_path:'/immigration/original',content:'裁决全文'},{id:'2',title:'BIA草稿',status:'draft',visibility:'public'}]);
 });
 const response=await handler({httpMethod:'GET',queryStringParameters:{}}),body=JSON.parse(response.body);
 assert.equal(response.statusCode,200);assert.equal(body.articles.length,1);
 assert.equal(body.articles[0].url,'/immigration/original');assert.equal('content' in body.articles[0],false);
});
test('database failures are visible errors, not an empty successful collection',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response('unavailable',{status:503}));
 assert.equal((await handler({httpMethod:'GET',queryStringParameters:{}})).statusCode,503);
});
