import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {budgetDatabase} from './news-budget-preload.mjs';

export function collectionAllowed(status){
 return ['openai','x'].every(provider=>status?.[provider]?.enabled===true&&Number(status[provider].remaining_micros)>=25000);
}
export function createCycle({database,fetcher=fetch,env=process.env,now=Date.now,sleep=delay,output=console.log}={}){
 const rest=async(path,options={})=>{
  const r=await fetcher(env.SUPABASE_URL.replace(/\/+$/,'')+'/rest/v1/'+path,{...options,headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json',Prefer:'return=minimal'},signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('Newsroom state HTTP '+r.status);
  const text=await r.text();return text?JSON.parse(text):null;
 };
 const enabled=async()=>{
  const rows=await rest('automation_controls?select=control_key,enabled&control_key=in.(global,china_hot,us_news)');
  const flags=Object.fromEntries(rows.map(x=>[x.control_key,x.enabled]));
  return flags.global===true&&(flags.china_hot===true||flags.us_news===true);
 };
 const record=details=>rest('automation_logs',{method:'POST',body:JSON.stringify({pipeline:'rolling-cycle',run_at:new Date(now()).toISOString(),fetched:0,processed:0,published:0,failed:0,details:{...details,run:env.GITHUB_RUN_ID,commit:env.GITHUB_SHA}})});
 return async function run(mode){
  if(mode==='budget'){
   let allowed=false;
   try{allowed=collectionAllowed(await database.rpc('news_paid_budget_status'));}catch{output('Budget preflight unavailable; paid collection paused.');}
   if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'collect='+allowed+'\n');
   return allowed;
  }
  if(mode!=='continue')throw Error('Invalid newsroom cycle mode');
  if(!await enabled())return 'paused';
  await record({outcome:'waiting_for_next_cycle'});
  const endpoint='https://api.github.com/repos/'+env.GITHUB_REPOSITORY+'/actions/workflows/rolling-news.yml';
  const headers={Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
  const getRuns=async()=>{
   const r=await fetcher(endpoint+'/runs?per_page=50',{headers,signal:AbortSignal.timeout(20000),redirect:'error'});
   if(!r.ok)throw Error('Newsroom cycle lookup HTTP '+r.status);
   const p=await r.json();if(!Array.isArray(p.workflow_runs))throw Error('Invalid newsroom cycle response');return p.workflow_runs;
  };
  const initial=await getRuns(),own=initial.find(r=>String(r.id)===env.GITHUB_RUN_ID);
  if(!own||!Number.isFinite(Date.parse(own.created_at)))throw Error('Missing cycle start time');
  // At least ten minutes between starts, including fast/no-budget cycles.
  const next=Date.parse(own.created_at)+10*60000;
  while(now()<next)await sleep(Math.min(10000,next-now()));
  if(!await enabled())return 'paused';
  const pending=(await getRuns()).some(r=>String(r.id)!==env.GITHUB_RUN_ID&&['queued','in_progress','waiting','pending','requested'].includes(r.status));
  if(pending){await record({outcome:'next_cycle_already_pending'});return 'already_pending';}
  // This job's short-lived Actions token is never persisted or copied to Netlify.
  const r=await fetcher(endpoint+'/dispatches',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(20000),body:JSON.stringify({ref:'main'})});
  if(r.status!==204)throw Error('Newsroom continuation HTTP '+r.status);
  // Never retry an ambiguous mutation. Native cron remains the fallback.
  await record({outcome:'next_cycle_queued'});output('Next newsroom cycle queued.');return 'queued';
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 createCycle({database:budgetDatabase()})(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
}
