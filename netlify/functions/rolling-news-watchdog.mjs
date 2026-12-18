import admin from './_shared/supabase-admin.js';

export const config = { schedule: '8,18,28,38,48,58 * * * *' };
const repository='https://api.github.com/repos/huarenusvisa/trrb';
const active=new Set(['queued','in_progress','waiting','requested','pending']);
const env=key=>globalThis.Netlify?.env?.get(key)||process.env[key]||'';

export function createWatchdog({rest=admin.rest,fetcher=fetch,getEnv=env,now=Date.now,log=console.info}={}){
 return async function wake(_request,context={}){
  // CONTEXT is a build variable. Scheduled invocations provide deploy.context.
  if((context.deploy?.context||getEnv('CONTEXT'))!=='production')return new Response(null,{status:204});
  const record=async(failed,details)=>rest('automation_logs',{method:'POST',body:{pipeline:'rolling-watchdog',run_at:new Date(now()).toISOString(),fetched:0,processed:0,published:0,failed,details},prefer:'return=minimal',timeoutMs:2500});
  try{
   const flags=await rest('automation_controls',{query:{select:'control_key,enabled',control_key:'in.(global,china_hot,us_news)'},timeoutMs:2500});
   const enabled=Object.fromEntries(flags.map(x=>[x.control_key,x.enabled]));
   if(!enabled.global)return new Response(null,{status:204});
   const lanes=[...(enabled.china_hot?['hot','regular']:[]),...(enabled.us_news?['us']:[])];
   if(!lanes.length)return new Response(null,{status:204});
   const pipelines=lanes.map(lane=>'rolling-'+lane+'-collect');
   const recent=await rest('automation_logs',{query:{select:'pipeline',pipeline:'in.('+pipelines.join(',')+')',failed:'eq.0',run_at:'gte.'+new Date(now()-12*60000).toISOString()},timeoutMs:2500});
   if(pipelines.every(p=>recent.some(x=>x.pipeline===p))){log(JSON.stringify({event:'rolling-watchdog',outcome:'healthy',lanes}));return new Response(null,{status:204});}
   const token=getEnv('GITHUB_AUTOMATION_TOKEN')||getEnv('GH_AUTOMATION_TOKEN');
   if(!token)throw Error('Missing newsroom dispatch credential');
   const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
   const runs=await fetcher(repository+'/actions/workflows/rolling-news.yml/runs?per_page=10',{headers,redirect:'error',signal:AbortSignal.timeout(5000)});
   if(!runs.ok)throw Error('Newsroom run lookup HTTP '+runs.status);
   const payload=await runs.json();
   if(!Array.isArray(payload.workflow_runs))throw Error('Invalid newsroom run lookup');
   if(payload.workflow_runs.some(r=>active.has(r.status))){log(JSON.stringify({event:'rolling-watchdog',outcome:'already_running',lanes}));return new Response(null,{status:204});}
   const cooldown=await rest('automation_logs',{query:{select:'run_at',pipeline:'eq.rolling-watchdog',failed:'eq.0',run_at:'gte.'+new Date(now()-2*60000).toISOString(),limit:1},timeoutMs:2500});
   if(cooldown.length)return new Response(null,{status:204});
   const response=await fetcher(repository+'/actions/workflows/rolling-news.yml/dispatches',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(5000),body:JSON.stringify({ref:'main'})});
   if(response.status!==204)throw Error('Newsroom dispatch HTTP '+response.status);
   await record(0,{outcome:'dispatched',lanes,source:'netlify-schedule'});
   log(JSON.stringify({event:'rolling-watchdog',outcome:'dispatched',lanes}));
   return new Response(null,{status:204});
  }catch(error){
   const message=String(error.message).replace(/Bearer\s+\S+|gh[pousr]_\S+|github_pat_\S+/gi,'[redacted]').slice(0,300);
   await record(1,{outcome:'failed',error:message}).catch(()=>{});
   log(JSON.stringify({event:'rolling-watchdog',outcome:'failed',error:message}));
   throw new Error(message);
  }
 };
}
export default createWatchdog();
