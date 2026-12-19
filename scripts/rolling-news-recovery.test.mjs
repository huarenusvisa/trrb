import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatchdog} from '../netlify/functions/rolling-news-watchdog.mjs';
import {needsExpansion,requireCompleted,optionalSection,checkedJson,visionImage,imageInputFailure} from './rolling-news.mjs';
import budget from '../netlify/functions/_shared/paid-api-budget.cjs';

const flagRows=[{control_key:'global',enabled:true},{control_key:'china_hot',enabled:true},{control_key:'us_news',enabled:true}];
function fixture({flags=flagRows,heartbeats=[],cycle=[],incidents=[]}={}){
 const calls=[],records=[];
 const wake=createWatchdog({now:()=>Date.parse('2026-12-18T17:00:00Z'),log:()=>{},getEnv:()=>'',rest:async(table,options)=>{
  calls.push({table,options});
  if(table==='automation_controls')return flags;
  if(options.method==='POST'){records.push(options.body);return;}
  if(options.query.pipeline==='eq.rolling-cycle')return cycle;
  if(options.query.pipeline==='eq.rolling-watchdog')return incidents;
  return heartbeats;
 }});
 return {wake,calls,records};
}
test('production monitor works with deploy context and no external credential',async()=>{
 const f=fixture({heartbeats:['hot','regular','us'].map(x=>({pipeline:'rolling-'+x}))});assert.equal((await f.wake(null,{deploy:{context:'production'}})).status,204);assert.equal(f.records.length,0);
});
test('healthy China lanes do not hide a stale US lane; one incident covers all lanes',async()=>{
 const f=fixture({heartbeats:[{pipeline:'rolling-hot-collect'},{pipeline:'rolling-regular-collect'}]});
 await f.wake(null,{deploy:{context:'production'}});assert.equal(f.records.length,1);assert.equal(f.records[0].failed,1);
 assert.deepEqual(f.records[0].details.lanes,['hot','regular','us']);
 const healthy=fixture({heartbeats:['hot','regular','us'].map(x=>({pipeline:'rolling-'+x+'-collect'}))});
 await healthy.wake(null,{deploy:{context:'production'}});assert.equal(healthy.records.length,0);
});
test('monitor deduplicates incidents and respects paused switches and previews',async()=>{
 for(const options of [{incidents:[{run_at:'now'}]},{flags:flagRows.map(x=>({...x,enabled:false}))}]){
  const f=fixture(options);await f.wake(null,{deploy:{context:'production'}});assert.equal(f.records.length,0);
 }
 const f=fixture();await f.wake(null,{deploy:{context:'deploy-preview'}});assert.equal(f.calls.length,0);
});
test('nested OpenAI 400 errors preserve diagnostic code and parameter without leaking URLs or keys',async()=>{
 await assert.rejects(checkedJson({ok:false,status:400,url:'https://api.openai.com/v1/responses',json:async()=>({error:{message:'Cannot download https://cdn.example/a?secret=x Bearer token-value sk-test-value',code:'invalid_image_url',param:'input[0].content[1].image_url'}})}),e=>e.providerCode==='invalid_image_url'&&imageInputFailure(e)&&!e.message.includes('token-value')&&!e.message.includes('cdn.example')&&!e.message.includes('sk-test-value'));
 assert.equal(imageInputFailure(Object.assign(new Error('invalid max_output_tokens'),{statusCode:400})),false);
});
test('vision binds bounded original image bytes instead of asking OpenAI to fetch a remote URL',async()=>{
 const png=Buffer.from([137,80,78,71,13,10,26,10,0]);
 let n=0;const encoded=await visionImage('https://pbs.twimg.com/media/photo.png',{fetcher:async()=>{n++;return new Response(png,{headers:{'content-type':'image/png'}})}});
 assert.equal(encoded,'data:image/png;base64,'+png.toString('base64'));assert.equal(n,1);
 for(const src of ['https://127.0.0.1/photo.png','https://pbs.twimg.com.evil.test/photo.png','http://pbs.twimg.com/photo.png'])await assert.rejects(visionImage(src,{fetcher:()=>assert.fail()}));
 await assert.rejects(visionImage('https://pbs.twimg.com/photo.png',{fetcher:async()=>new Response('bad',{headers:{'content-type':'image/png'}})}),/格式/);
 await assert.rejects(visionImage('https://pbs.twimg.com/photo.png',{maxBytes:8,fetcher:async()=>new Response(png,{headers:{'content-type':'image/png'}})}),/大小/);
});
test('inline image budget still reserves image tokens but does not charge base64 characters as text',()=>{
 const request=image_url=>({model:'gpt-4.1-mini',max_output_tokens:500,input:[{role:'user',content:[{type:'input_text',text:'JSON image review'},{type:'input_image',detail:'low',image_url}]}]});
 const small=budget.estimatePaidRequest('https://api.openai.com/v1/responses',request('data:image/png;base64,'+'A'.repeat(100)));
 const large=budget.estimatePaidRequest('https://api.openai.com/v1/responses',request('data:image/png;base64,'+'A'.repeat(4000000)));
 assert.equal(small.micros,large.micros);assert(small.micros>3000);
 assert.throws(()=>budget.estimatePaidRequest('https://api.openai.com/v1/responses',request('data:image/svg+xml;base64,AAAA')),/unpriced_inline_image/);
});

test('standard copy already at minimum does not commission another search and expansion',()=>{
 assert.equal(needsExpansion({body:'稿'.repeat(800),level:0},800,1500),false);
 assert.equal(needsExpansion({body:'稿'.repeat(799)+' '.repeat(5),level:0},800,1500),true);
 assert.equal(needsExpansion({body:'文'.repeat(3500),level:2},3500,5500),true);
});
test('an optional truncated section is discarded once, without accepting partial JSON',async()=>{
 let calls=0,notices=0;
 const generate=async()=>{calls++;requireCompleted({status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output:[]},3000);};
 assert.equal(await optionalSection(generate,()=>notices++),null);
 assert.equal(calls,1);assert.equal(notices,1);
 assert.throws(()=>requireCompleted({status:'incomplete',incomplete_details:{reason:'max_output_tokens'}},1200),{code:'OUTPUT_TRUNCATED'});
 assert.deepEqual(await optionalSection(async()=>({paragraphs:['事实']}),assert.fail),{paragraphs:['事实']});
 for(const reason of ['content_filter','other']){
  await assert.rejects(optionalSection(async()=>requireCompleted({status:'incomplete',incomplete_details:{reason}},3000),assert.fail),{code:'INCOMPLETE_RESPONSE'});
 }
 await assert.rejects(optionalSection(async()=>{throw Error('budget denied')},assert.fail),/budget denied/);
});

import {directEvidence,recoverableLookup} from './rolling-news.mjs';
test('only unresolved same-day source retrieval failures can be revisited once',()=>{
 const now=Date.parse('2026-12-19T19:05:00Z');
 const row={decision:'review_required',decision_reason:'两次检索未取得可引用来源',raw_payload:{web:true,created_at:'2026-12-19T05:00:00Z'}};
 assert.ok(recoverableLookup(row,now));
 for(const key of ['manual_editor_lock','editor_rejected','draft','lookup_rechecked_at','backlog_review']){
  assert.equal(recoverableLookup({...row,ai_payload:{[key]:true}},now),false);
 }
 for(const override of [{article_id:'published'},{decision:'retry'},{decision_reason:'不合格'},
  {raw_payload:{...row.raw_payload,web:false}},{raw_payload:{...row.raw_payload,created_at:'2026-12-19T04:59:59Z'}}]){
  assert.equal(recoverableLookup({...row,...override},now),false);
 }
});
test('direct evidence requires dated original page, never a title, other URL or social post',async()=>{
 const url='https://www.ice.gov/news/test',t={web:true,url,text:'12月19日'};
 const page={url,text:'December 19, 2026 '+ 'confirmed facts '.repeat(40)};
 for(const p of [null,{...page,text:'December 19, 2026'}, {...page,text:'no date '.repeat(90)},{...page,url:url+'2'}]){
  assert.equal(await directEvidence(t,async()=>p?[p]:[]),null);
 }
 assert.equal(await directEvidence({...t,web:false},async()=>assert.fail()),null);
 assert.deepEqual(await directEvidence(t,async links=>{assert.deepEqual(links,[url]);return [page]}),
 {text:url+'\n'+page.text,refs:[url],pages:[page]});
});
