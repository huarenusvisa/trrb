import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {budgetDatabase} from './news-budget-preload.mjs';
import {windowCheck} from '../netlify/functions/_shared/newsroom-progress.mjs';
import admin from '../netlify/functions/_shared/supabase-admin.js';

export function collectionAllowed(status){
 return ['openai','x'].every(provider=>status?.[provider]?.enabled===true&&Number(status[provider].remaining_micros)>=(provider==='x'?150000:25000));
}
export async function justCompleted(rest,now=Date.now()){
 const after=new Date(now-15*60000).toISOString();
 const jobs=await rest('automation_logs',{query:{select:'pipeline,run_at,failed,details->>run',pipeline:'in.(rolling-hot,rolling-regular,rolling-us)',run_at:'gte.'+after,order:'run_at.desc',limit:20},timeoutMs:5000});
 // A collector, partial cycle or failed edit cannot suppress a legitimate recovery.
 const groups=new Map();
 for(const row of jobs){
  const stamp=Date.parse(row.run_at);
  if(!row.run||!Number.isFinite(stamp)||stamp>now||stamp<now-15*60000||Number(row.failed)!==0)continue;
  if(!groups.has(row.run))groups.set(row.run,new Set());
  groups.get(row.run).add(row.pipeline);
 }
 return [...groups.values()].some(g=>['rolling-hot','rolling-regular','rolling-us'].every(k=>g.has(k)));
}
export function intakeSlot(time){
 const local=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
 const parts=Object.fromEntries(local.formatToParts(new Date(time)).map(p=>[p.type,p.value]));
 return [parts.year,parts.month,parts.day,Math.floor(Number(parts.hour)/3)].join('-');
}

export async function pendingIntake(rest,now=Date.now(),lanes=['hot','regular','us']){
 const slot=intakeSlot(now);
 const rows=await rest('automation_logs',{query:{
  select:'pipeline,run_at,failed,slot:details->>intakeSlot,collected:details->>collected,follow:details->followUp,paused:details->>budgetDeferred,stopped:details->>sharedStopped',
  pipeline:'in.(rolling-hot-collect,rolling-us-collect,rolling-regular-collect)',
  'details->>intakeSlot':'eq.'+slot,run_at:'gte.'+new Date(now-5*3600000).toISOString(),order:'run_at.desc',limit:60
 },timeoutMs:5000});
 const plan=[];
 for(const lane of lanes){
  const logs=rows.filter(r=>r.slot===slot&&r.pipeline==='rolling-'+lane+'-collect');
  const primary=logs.some(r=>r.collected&&String(r.stopped)!=='true'&&String(r.paused)!=='true');
  const tracked=lane==='regular'||logs.some(r=>Number.isInteger(r.follow?.read)&&r.follow.complete!==false);
  // Cap retries per NY window. Keep the normal editing queue running independently.
  if(logs.length>=3)continue;
  if(!primary)plan.push(lane+(tracked?':primary':':all'));
  else if(!tracked)plan.push(lane+':follow');
 }
 return plan;
}
export async function intakeDue(rest,now=Date.now()){
 return (await pendingIntake(rest,now)).length>0;
}

export function createCycle({database,env=process.env,output=console.log,rest=admin.rest}={}){
 return async function run(mode){
  if(mode!=='budget')throw Error('Invalid newsroom cycle mode');
  const clock=env.NEWS_ROLLING_CLOCK==='1';
  const manual=env.GITHUB_EVENT_NAME==='workflow_dispatch'&&!!env.NEWS_MANUAL_ORDER&&!['0','false'].includes(env.NEWS_MANUAL_ORDER);
  if(!clock&&['push','schedule'].includes(env.GITHUB_EVENT_NAME)&&await justCompleted(rest)){
   output('完整采编轮次在15分钟内刚结束，跳过重叠唤醒。');
   if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'recent=true\ncollect=false\n');
   return false;
  }
  let allowed=false;
  try{allowed=collectionAllowed(await database.rpc('news_paid_budget_status'));}catch{output('Budget preflight unavailable; paid collection paused.');}
  if(env.NEWS_DRAIN_BACKLOG==='1'&&!manual)allowed=false;
  if(clock&&allowed&&!manual){
   const lanes=['hot','regular','us'].filter(l=>env['NEWS_ENABLED_'+l.toUpperCase()]!=='false');
   const plan=await pendingIntake(rest,Date.now(),lanes);
   allowed=plan.length>0;
   // Clock ticks only collect once per NY slot. Later ticks can finish work left
   // behind, including a publisher that stopped after the first successful post.
   if(!allowed&&env.GITHUB_EVENT_NAME==='schedule'){
    const now=Date.now();
    const rows=await rest('automation_logs',{query:{select:'pipeline,run_at,failed',
     pipeline:'in.(rolling-hot,rolling-regular,rolling-us)',run_at:'gte.'+new Date(now-5*3600000).toISOString(),order:'run_at.desc',limit:90},timeoutMs:5000});
    const state=await windowCheck(rest,lanes,now,rows);
    if(state&&!state.recovery&&!state.unfinished.length&&!state.outstanding&&!state.destinations.length){
     output('Window complete: no unfinished editorial or delivery work.');
     if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'recent=true\\ncollect=false\\n');
     return false;
    }
   }
   output('Scheduled intake: '+(plan.join(',')||'edit only'));
   if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'intake_plan='+plan.join(',')+'\n');
  }
  if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'recent=false\ncollect='+allowed+'\n');
  return allowed;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 createCycle({database:budgetDatabase()})(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
}
