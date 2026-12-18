import admin from './_shared/supabase-admin.js';

export const config = { schedule: '8,18,28,38,48,58 * * * *' };
const env=key=>globalThis.Netlify?.env?.get(key)||process.env[key]||'';

export function createWatchdog({rest=admin.rest,getEnv=env,now=Date.now,log=console.info}={}){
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
   // The Actions workflow now continues itself with its own temporary token.
   // This independent monitor needs no external dispatch credential.
   const cycle=await rest('automation_logs',{query:{select:'run_at',pipeline:'eq.rolling-cycle',failed:'eq.0',run_at:'gte.'+new Date(now()-45*60000).toISOString(),limit:1},timeoutMs:2500});
   if(cycle.length){log(JSON.stringify({event:'rolling-watchdog',outcome:'cycle_active',lanes}));return new Response(null,{status:204});}
   const recentIncident=await rest('automation_logs',{query:{select:'run_at',pipeline:'eq.rolling-watchdog',failed:'eq.1',run_at:'gte.'+new Date(now()-3600000).toISOString(),limit:1},timeoutMs:2500});
   if(!recentIncident.length)await record(1,{outcome:'stale',lanes,source:'netlify-health-monitor'});
   log(JSON.stringify({event:'rolling-watchdog',outcome:'stale',lanes}));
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
