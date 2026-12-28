import test from 'node:test';
import assert from 'node:assert/strict';
import {changedPages,runIndexNow} from '../netlify/functions/trrb-indexnow.mjs';
import retire from '../netlify/edge-functions/01-wordpress-archive-retire.ts';

const xml='<urlset><url><loc>https://trrb.net/us-politics/test</loc></url><url><loc>https://example.org/test/skip</loc></url></urlset>';
const snapshot=[['https://trrb.net/legal/detail.html?id=aa11','1'],['https://trrb.net/legal/','1']];
test('new, unchanged, revised, duplicate and off-site notifications',()=>{
  const first=changedPages(xml,{},snapshot);
  assert.deepEqual(first.counts,{legal:1,news:1,directory:1});
  assert.equal(first.urls.length,5);
  assert.equal(changedPages(xml,first.next,snapshot).urls.length,0);
  const next=changedPages(xml,first.next,[...snapshot,[snapshot[0][0],'2'],['https://trrb.net/us-politics/test','3']]);
  assert.deepEqual(next.urls,[snapshot[0][0]]);
  assert.throws(()=>changedPages('<html></html>',{},[]));
});
test('independent pause, retry on HTTP error, acknowledgement, then no duplicate',async()=>{
  let state={delivered:{}},enabled=false,code=429,posted=0;
  const rest=async(table,opts)=>{
    if(table==='automation_controls')return ['global','seo_indexnow'].map(control_key=>({control_key,enabled}));
    Object.assign(state,opts.body);
    return [state];
  };
  const send=async(url,opts)=>{
    if(url.endsWith('.xml'))return new Response(xml);
    if(url.endsWith('.txt'))return new Response(url.split('/').pop().slice(0,-4));
    assert.equal(url,'https://api.indexnow.org/indexnow');
    assert.equal(JSON.parse(opts.body).urlList.length,5);
    posted++;
    return new Response(null,{status:code});
  };
  assert.equal(await runIndexNow(rest,send,snapshot),'paused');
  enabled=true;
  await assert.rejects(runIndexNow(rest,send,snapshot),/429/);
  assert.deepEqual(state.delivered,{});
  code=200;
  assert.equal(await runIndexNow(rest,send,snapshot),'submitted');
  assert.equal(state.submitted,5);
  assert.equal(await runIndexNow(rest,send,snapshot),'no_changes');
  assert.equal(posted,2);
});
test('legacy redirects and permanent removals preserve working or transient assets',async()=>{
  const visit=(path,status=404)=>retire(new Request('https://trrb.net'+path),{next:async()=>new Response('',{status})});
  assert.equal((await visit('/feed/')).headers.get('location'),'https://trrb.net/feed.xml');
  assert.equal((await visit('/index.php/post-sitemap2.xml')).status,301);
  assert.equal((await visit('/comments/feed/')).status,410);
  for (const code of [200,404,503])assert.equal((await visit('/wp-content/uploads/2025/01/image.webp',code)).status,code===404?410:code);
});
