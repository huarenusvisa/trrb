import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatchdog} from '../netlify/functions/rolling-news-watchdog.mjs';
import {checkedJson,visionImage,imageInputFailure} from './rolling-news.mjs';
import budget from '../netlify/functions/_shared/paid-api-budget.cjs';

const flagRows=[{control_key:'global',enabled:true},{control_key:'china_hot',enabled:true},{control_key:'us_news',enabled:true}];
function fixture({flags=flagRows,heartbeats=[],runs=[],token='offline-token',status=204,cooldown=[]}={}){
 const calls=[],records=[];
 const wake=createWatchdog({now:()=>Date.parse('2026-12-18T17:00:00Z'),log:()=>{},getEnv:k=>k==='GITHUB_AUTOMATION_TOKEN'?token:'',rest:async(table,options)=>{
  calls.push({table,options});
  if(table==='automation_controls')return flags;
  if(options.method==='POST'){records.push(options.body);return;}
  return options.query.pipeline==='eq.rolling-watchdog'?cooldown:heartbeats;
 },fetcher:async(url,options)=>{
  calls.push({url,options});
  return url.endsWith('/dispatches')?new Response(null,{status}):Response.json({workflow_runs:runs});
 }});
 return {wake,calls,records};
}

test('production deploy context wakes all enabled lanes without a build CONTEXT variable',async()=>{
 const f=fixture();assert.equal((await f.wake(null,{deploy:{context:'production'}})).status,204);
 const dispatched=f.calls.filter(c=>c.url?.endsWith('/dispatches'));
 assert.equal(dispatched.length,1);assert.deepEqual(JSON.parse(dispatched[0].options.body),{ref:'main'});
 assert.deepEqual(f.records[0].details.lanes,['hot','regular','us']);assert.equal(f.records[0].failed,0);
});
test('healthy China lanes do not hide a stale US lane',async()=>{
 const f=fixture({heartbeats:[{pipeline:'rolling-hot-collect'},{pipeline:'rolling-regular-collect'}]});
 await f.wake(null,{deploy:{context:'production'}});assert.equal(f.records.length,1);
 const healthy=fixture({heartbeats:['hot','regular','us'].map(x=>({pipeline:'rolling-'+x+'-collect'}))});
 await healthy.wake(null,{deploy:{context:'production'}});assert(!healthy.calls.some(c=>c.url));
});
test('active or queued batches, cooldowns, paused switches and previews never dispatch duplicates',async()=>{
 for(const options of [{runs:[{status:'in_progress'}]},{runs:[{status:'queued'}]},{cooldown:[{run_at:'now'}]},{flags:flagRows.map(x=>({...x,enabled:false}))}]){
  const f=fixture(options);await f.wake(null,{deploy:{context:'production'}});assert(!f.calls.some(c=>c.url?.endsWith('/dispatches')));
 }
 const f=fixture();await f.wake(null,{deploy:{context:'deploy-preview'}});assert.equal(f.calls.length,0);
});
test('credential and dispatch failures are recorded and are not automatically retried',async()=>{
 const missing=fixture({token:''});await assert.rejects(missing.wake(null,{deploy:{context:'production'}}),/credential/);assert.equal(missing.records[0].failed,1);
 const denied=fixture({status:403});await assert.rejects(denied.wake(null,{deploy:{context:'production'}}),/403/);assert.equal(denied.calls.filter(c=>c.url?.endsWith('/dispatches')).length,1);assert.equal(denied.records[0].failed,1);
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
