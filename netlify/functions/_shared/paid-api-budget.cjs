// USD micro-units. Official standard prices checked 2026-12-18.
// https://developers.openai.com/api/docs/pricing
const {randomUUID} = require('node:crypto');
class BudgetDeferred extends Error {
 constructor(reason){super('NEWS_BUDGET_DEFERRED: '+reason);this.code='NEWS_BUDGET_DEFERRED';this.statusCode=429;}
}
const rates={
 'gpt-4.1-mini':[.4,1.6,.1], 'gpt-5-mini':[.25,2,.025],
 'gpt-6-luna':[.1,.5,.01], 'gpt-6.2-sol':[2,10,.1], 'gpt-6.3-astra':[8,40,.4]
};
function estimatePaidRequest(url,body){
 const u=new URL(url);
 const budgetBody=JSON.stringify(body,(key,value)=>{
  if(key==='image_url'&&typeof value==='string'&&value.startsWith('data:')){
   if(value.length>5400000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw new BudgetDeferred('unpriced_inline_image');
   return '[bounded inline image]';
  }
  return value;
 });
 const bytes=Buffer.byteLength(budgetBody);
 if(u.hostname!=='api.openai.com')throw new BudgetDeferred('unsupported_provider');
 if(u.pathname==='/v1/images/generations'){
  if(body.model!=='gpt-image-1'||(body.n??1)!==1||body.size!=='1536x1024'||body.quality!=='medium'||bytes>20000)throw new BudgetDeferred('unpriced_image_request');
  // One medium landscape image plus bounded text: retain this conservative ceiling.
  return {provider:'openai',model:body.model,micros:500000+bytes*5,image:true};
 }
 const model=String(body.model||'').replace(/-2025-04-14$/,''), rate=rates[model];
 if(u.pathname!=='/v1/responses'||!rate)throw new BudgetDeferred('unpriced_openai_model_or_endpoint');
 if(body.stream||body.background||!Number.isInteger(body.max_output_tokens)||body.max_output_tokens<1||body.max_output_tokens>32000)throw new BudgetDeferred('unbounded_openai_request');
 if(body.service_tier&&!['default','auto'].includes(body.service_tier))throw new BudgetDeferred('unpriced_service_tier');
 if(body.prompt_cache_retention||body.prompt_cache_key)throw new BudgetDeferred('unpriced_cache_write');
 const tools=body.tools||[];
 if(tools.some(t=>t.type!=='web_search')||(tools.length&&model!=='gpt-4.1-mini'))throw new BudgetDeferred('unpriced_openai_tool');
 const searches=tools.length?body.max_tool_calls:0;
 if(tools.length&&(!Number.isInteger(searches)||searches<1||searches>5))throw new BudgetDeferred('unbounded_search');
 const images=JSON.stringify(body).match(/"type":"input_image"/g)||[];
 // Image inputs must explicitly select low detail; unknown automatic tiling fails closed.
 if(images.length&&(JSON.stringify(body).match(/"detail":"low"/g)||[]).length<images.length)throw new BudgetDeferred('unbounded_image_input');
 const bound=bytes+images.length*4000+4000, long=model.startsWith('gpt-6')&&bound>272000;
 const input=rate[0]*(long?2:1),output=rate[1]*(long?1.5:1);
 return {provider:'openai',model,micros:Math.ceil((bound*input+body.max_output_tokens*output+searches*13200)*1.25),rate,long};
}
function settledCost(estimate,payload){
 if(estimate.image)return null;
 const u=payload?.usage;
 if(!Number.isSafeInteger(u?.input_tokens)||!Number.isSafeInteger(u?.output_tokens)||u.input_tokens<0||u.output_tokens<0)return null;
 const cached=Math.min(u.input_tokens,Math.max(0,u.input_tokens_details?.cached_tokens||0));
 const long=estimate.model.startsWith('gpt-6')&&u.input_tokens>272000,rate=estimate.rate;
 const searches=(payload.output||[]).filter(x=>x.type==='web_search_call').length;
 const micros=Math.ceil(((u.input_tokens-cached)*rate[0]+cached*rate[2])*(long?2:1)+u.output_tokens*rate[1]*(long?1.5:1)+searches*13200);
 // Unexpected pricing/usage can never release a reservation.
 return micros<=estimate.micros?{micros,usage:{model:estimate.model,input_tokens:u.input_tokens,cached_tokens:cached,output_tokens:u.output_tokens,search_calls:searches,basis:'reported_tokens_conservative_search_cost'}}:null;
}
function createPaidFetch({nativeFetch,rpc,pipeline='operations',phase='paid-api',runId='server'}){
 return async function paidFetch(input,options={}){
  const url=new URL(input instanceof Request?input.url:String(input));
  if(url.hostname!=='api.openai.com')return nativeFetch(input,options);
  const req=new Request(input,options);
  if(req.method!=='POST')throw new BudgetDeferred('unpriced_method');
  let body;try{body=await req.clone().json();}catch{throw new BudgetDeferred('invalid_paid_body');}
  const estimate=estimatePaidRequest(url.href,body),id=randomUUID();
  // Explicit Standard tier prevents account defaults selecting a more expensive tier.
  if(url.pathname==='/v1/responses')body.service_tier='default';
  let reservation;try{reservation=await rpc('news_budget_reserve',{p_id:id,p_pipeline:pipeline,p_provider:'openai',p_phase:phase,p_run_id:runId,p_micros:estimate.micros,p_priority:true});}catch{throw new BudgetDeferred('budget_service_unavailable');}
  if(!reservation?.allowed)throw new BudgetDeferred(reservation?.reason||'reservation_denied');
  // Timeout, failed HTTP and missing usage retain the full reservation. No automatic retry.
  const response=await nativeFetch(url.href,{method:'POST',headers:req.headers,body:JSON.stringify(body),signal:req.signal});
  if(response.ok){
   let cost;try{cost=settledCost(estimate,await response.clone().json());}catch{}
   if(cost)try{await rpc('news_budget_settle',{p_id:id,p_micros:cost.micros,p_usage:cost.usage});}catch{console.warn('paid-api: settlement pending; reservation retained');}
  }
  return response;
 };
}
function databaseRpc(nativeFetch){
 return async(name,body)=>{
  const base=String(process.env.SUPABASE_URL||'').replace(/\/+$/,''),key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!base.startsWith('https://')||!key)throw new BudgetDeferred('budget_credentials_missing');
  const response=await nativeFetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new BudgetDeferred('budget_database_unavailable');
  return response.json();
 };
}
function install(){
 if(globalThis.fetch?.trrbPaidBudget)return;
 const nativeFetch=globalThis.fetch;
 const fetch=createPaidFetch({nativeFetch,rpc:databaseRpc(nativeFetch),pipeline:process.env.NEWS_BUDGET_PIPELINE||(/legal/.test(process.argv[1]||'')?'legal':'operations'),phase:require('node:path').basename(process.argv[1]||'netlify'),runId:process.env.GITHUB_RUN_ID||'netlify'});
 fetch.trrbPaidBudget=true;globalThis.fetch=fetch;
}
module.exports={BudgetDeferred,estimatePaidRequest,settledCost,createPaidFetch,databaseRpc,install};
