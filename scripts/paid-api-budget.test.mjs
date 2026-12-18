import test from 'node:test';
import assert from 'node:assert/strict';
import budget from '../netlify/functions/_shared/paid-api-budget.cjs';
const url='https://api.openai.com/v1/responses';
const body={model:'gpt-4.1-mini',input:'新闻材料',max_output_tokens:1000};
const req=b=>({method:'POST',body:JSON.stringify(b),headers:{'Content-Type':'application/json'}});
test('denied budget, missing service and unpriced requests never reach paid provider',async()=>{
 let calls=0;
 for(const rpc of [async()=>({allowed:false,reason:'monthly_cap'}),async()=>{throw Error('offline')}]){
  const fetch=budget.createPaidFetch({nativeFetch:async()=>{calls++},rpc});
  await assert.rejects(fetch(url,req(body)),e=>e.code==='NEWS_BUDGET_DEFERRED');
 }
 const fetch=budget.createPaidFetch({nativeFetch:async()=>{calls++},rpc:async()=>assert.fail()});
 for(const patch of [{model:'unknown'},{stream:true},{max_output_tokens:null},{tools:[{type:'code_interpreter'}]},{service_tier:'priority'}])await assert.rejects(fetch(url,req({...body,...patch})),e=>e.code==='NEWS_BUDGET_DEFERRED');
 assert.equal(calls,0);
});
test('parallel calls reserve before spending and cannot oversubscribe',async()=>{
 let used=0,calls=0;const ceiling=budget.estimatePaidRequest(url,body).micros;
 const rpc=async(name,p)=>{if(name==='news_budget_reserve'){if(used+p.p_micros>ceiling)return{allowed:false,reason:'daily_cap'};used+=p.p_micros;return{allowed:true};}return{settled:true}};
 const fetch=budget.createPaidFetch({rpc,nativeFetch:async(_url,options)=>{calls++;assert.equal(JSON.parse(options.body).service_tier,'default');return Response.json({usage:{input_tokens:100,output_tokens:20}})}});
 const results=await Promise.allSettled(Array.from({length:6},()=>fetch(url,req(body))));
 assert.equal(calls,1);assert.equal(results.filter(x=>x.status==='rejected').length,5);
});
test('failure, missing usage, image and ambiguous settlement retain reservation',async()=>{
 let settles=0;
 for(const nativeFetch of [async()=>{throw Error('timeout')},async()=>Response.json({error:'failure'},{status:500}),async()=>Response.json({output_text:'ok'})]){
  const fetch=budget.createPaidFetch({nativeFetch,rpc:async n=>{if(n==='news_budget_settle')settles++;return{allowed:true}}});await fetch(url,req(body)).catch(()=>{});
 }
 assert.equal(settles,0);
 const image=budget.estimatePaidRequest('https://api.openai.com/v1/images/generations',{model:'gpt-image-1',size:'1536x1024',quality:'medium',prompt:'news'});
 assert.equal(budget.settledCost(image,{}),null);assert.ok(image.micros>=500000);
});
test('actual reported tokens and web search settle below conservative reservation',()=>{
 for(const model of ['gpt-4.1-mini','gpt-6-luna','gpt-6.2-sol','gpt-6.3-astra']){
  const estimate=budget.estimatePaidRequest(url,{...body,model});
  const cost=budget.settledCost(estimate,{usage:{input_tokens:100,output_tokens:40,input_tokens_details:{cached_tokens:20}}});assert.ok(cost.micros>0&&cost.micros<estimate.micros);
 }
 const b={...body,tools:[{type:'web_search'}],max_tool_calls:4};
 const e=budget.estimatePaidRequest(url,b);assert.ok(e.micros>4*13200);
 assert.equal(budget.settledCost(e,{usage:{input_tokens:10000000,output_tokens:10000000}}),null);
});
