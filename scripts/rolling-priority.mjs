// Ordering is a scheduling hint only. It grants no freshness or publication
// approval. The caller applies its lane, duplicate, retry and eligibility gates.
import {sourceWithinRollingWindow,xOriginLead,officialStatementLead,publicAccountabilityLead,officialBiaPost} from './rolling-intake.mjs';
import {disclosureLead} from './rolling-disclosure.mjs';
import {readCache} from './rolling-evidence.mjs';

function unlocked(row,now){
 const p=row?.ai_payload||{},t=row?.raw_payload;
 return !row?.article_id&&!p.manual_editor_lock&&!p.editor_rejected&&!p.backlog_review&&
  xOriginLead(t)&&(sourceWithinRollingWindow(t.created_at,now)||officialBiaPost(t,now));
}

// Only count substantive cached source passages bound to this particular
// original. A URL, an unrelated page or a background quote is not evidence.
function relatedPages(row,now){
 const pages=readCache(row,now)?.pages;
 if(!Array.isArray(pages))return [];
 const fragments=String(row.raw_payload.text).replace(/https?:\/\/\S+/g,'').toLowerCase()
  .match(/\p{Script=Han}{4,}|[a-z]{6,}/gu)||[];
 const terms=new Set(fragments.flatMap(word=>/^[a-z]/.test(word)?[word]:
  Array.from({length:word.length-3},(_,i)=>word.slice(i,i+4))));
 return pages.filter(page=>{
  if(!page?.url||page.context_only||typeof page.text!=='string'||page.text.length<160)return false;
  const lower=page.text.toLowerCase();
  for(const term of terms)if(lower.includes(term))return true;
  return false;
 });
}

function priority(row,dateSources,now){
 const t=row.raw_payload,p=row.ai_payload||{};
 if(p.editor_supplied_copy)return 100;
 const pages=relatedPages(row,now);
 const original=dateSources(t,[]).length>0;
 const release=disclosureLead(t,now)||(t.topic<2&&(officialStatementLead(t)||publicAccountabilityLead(t)));
 const dated=original||release||dateSources(t,pages).length>0;
 const length=(String(p.draft?.body||'').match(/\p{Script=Han}/gu)||[]).length;
 const nearReady=p.draft?.level===0&&length>=720&&length<=1500;
 // An indexed rework is not automatically valuable. Keep viable short
 // repairs in contention, but don't let repeated attempts consume new slots.
 const repeated=Number(p.tries)>=2||p.omission_repair||p.indexed_rework&&p.rework_length;
 const repair=p.indexed_rework||p.rework_length||row.decision==='retry'||p.date_rework_used;
 if(repeated)return dated&&pages.length&&nearReady?3:0;
 if(dated&&pages.length&&nearReady)return 8;
 if(release||original&&pages.length)return 9;
 if(dated)return repair?5:7;
 if(pages.length)return 4;
 return repair?1:2;
}
export function prioritizeQueue(pool,dateSources,now=Date.now()){
 return pool.filter(row=>['pending','retry'].includes(row?.decision)&&unlocked(row,now))
  .map(row=>({row,score:priority(row,dateSources,now),posted:Date.parse(row.raw_payload.created_at)}))
  .sort((a,b)=>(/^whyyoutouzhele$/i.test(b.row.raw_payload?.user)?1:0)-( /^whyyoutouzhele$/i.test(a.row.raw_payload?.user)?1:0)||b.score-a.score||b.posted-a.posted)
  .map(item=>item.row);
}
// Li teacher leads, then other sources take the next slot. One account cannot fill the cycle.
export function mixParallelSources(pool){
 const teacher=[],other=[];
 for(const row of pool)(/^whyyoutouzhele$/i.test(row?.raw_payload?.user)?teacher:other).push(row);
 if(!teacher.length||!other.length)return pool;
 const mixed=[];
 while(teacher.length||other.length){
  if(teacher.length)mixed.push(teacher.shift());
  if(other.length)mixed.push(other.shift());
 }
 return mixed;
}

// Additional guard after recoverableDateHold and readyLead. Do not spend
// workers' startup time on network probes when fresh copy is waiting.
const cooldown=3600000,limit=2;
export function dateProbeDue(row,readyCount,now=Date.now()){
 if(readyCount!==0||row?.decision!=='review_required'||!unlocked(row,now))return false;
 const p=row.ai_payload||{},count=p.date_probe_count??0;
 if(p.date_rework_used||!Number.isInteger(count)||count<0||count>=limit)return false;
 if(!count&&p.date_probe_at==null)return true;
 const at=Date.parse(p.date_probe_at);
 return Number.isFinite(at)&&now-at>=cooldown;
}
// Persist with the candidate's optimistic update before doing I/O, so
// failures, timeouts and no-result reads all consume the same allowance.
export function dateProbePayload(row,now=Date.now()){
 const p=row.ai_payload||{};
 return {...p,date_probe_count:(p.date_probe_count??0)+1,date_probe_at:new Date(now).toISOString()};
}
