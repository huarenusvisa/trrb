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

import legalPage from '../netlify/edge-functions/legal-detail-prerender.ts';
import {neighborLinks} from '../netlify/edge-functions/article-prerender.ts';
test('postprocessed legal links retain the exact sitemap address and shortened aliases redirect',async()=>{
  const sample='<a href=\'/legal/detail?id=001\'>A</a><a href="https://trrb.net/legal/detail?id=002">B</a><a href="/legal/detail.html?id=003">C</a>';
  const context={next:()=>new Response(sample,{headers:{'content-type':'text/html'}})};
  const page=await legalPage(new Request('https://trrb.net/legal/records/2/'),context);
  const html=await page.text();
  assert.equal(html.match(/detail\.html\?id=/g)?.length,3);
  const redirect=await legalPage(new Request('https://trrb.net/legal/detail?id=001'),context);
  assert.equal(redirect.status,301);
  assert.equal(redirect.headers.get('location'),'https://trrb.net/legal/detail.html?id=001');
});
test('raw article navigation uses adjacent canonical articles, including Chinese slugs',()=>{
  const rows=[['/us-politics/a','A <B>'],['/china-politics/国际','B'],['/hot-headlines/c','C']];
  const links=neighborLinks('https://trrb.net/china-politics/'+encodeURIComponent('国际'),rows);
  assert.match(links,/rel="prev" href="https:\/\/trrb.net\/us-politics\/a"/);
  assert.match(links,/rel="next" href="https:\/\/trrb.net\/hot-headlines\/c"/);
  assert.match(links,/A &lt;B&gt;/);
  assert.equal(neighborLinks('https://trrb.net/other/test',rows),'');
});

import {legalDirectory} from './search-directories.mjs';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
test('all generated legal details and directories survive real IndexNow filtering exactly once',async t=>{
  const root=mkdtempSync(join(tmpdir(),'trrb-notify-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,'legal'));
  writeFileSync(join(root,'legal/index.html'),'<main><section id="legal-list"></section></main>');
  const rows=Array.from({length:43},(_,i)=>({id:'case-'+i}));
  legalDirectory(root,rows,new Map(rows.map(({id})=>[id,{chineseTitle:id,summary:id}])));
  const batch=(await import(pathToFileURL(join(root,'netlify/shared/indexnow-legal.mjs')))).default;
  const first=changedPages(xml,{},batch);
  assert.deepEqual(first.counts,{legal:43,directory:3,news:1});
  const saved=changedPages(xml,{},batch.slice(43));
  const retry=changedPages(xml,saved.next,batch);
  assert.equal(retry.urls.length,43);
  assert.ok(retry.urls.every(url=>url.startsWith('https://trrb.net/legal/detail.html?id=case-')));
  assert.equal(changedPages(xml,retry.next,batch).urls.length,0);
});
