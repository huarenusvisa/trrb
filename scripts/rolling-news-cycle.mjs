import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {budgetDatabase} from './news-budget-preload.mjs';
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

export async function intakeDue(rest,now=Date.now()){
 const slot=intakeSlot(now);
 const rows=await rest('automation_logs',{query:{
  select:'run_at,slot:details->>intakeSlot',pipeline:'in.(rolling-hot-collect,rolling-us-collect,rolling-regular-collect)',
  run_at:'gte.'+new Date(now-5*3600000).toISOString(),order:'run_at.desc',limit:60
 },timeoutMs:5000});
 return !rows.some(row=>row.slot===slot);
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
  if(clock&&allowed&&!manual)allowed=await intakeDue(rest);
  if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'recent=false\ncollect='+allowed+'\n');
  return allowed;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 createCycle({database:budgetDatabase()})(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
}
