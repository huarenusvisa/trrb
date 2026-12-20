import {sourceWithinRollingWindow,xOriginLead} from './rolling-intake.mjs';
// Rotate feeds within their own desk. Rank by accepted unique leads per read
// while reserving a place for exploration. Never buy the same slice twice.
export function rotateFeeds(groups,history,now,max,refill=false){
 const stats=new Map(groups.map(q=>[q,{q,attempt:0,added:0,read:0}]));
 for(const row of history){
  const d=row.details||{};
  for(const [q,when] of Object.entries(d.xQueryAttempts||{})){
   const s=stats.get(q);if(!s)continue;
   s.attempt=Math.max(s.attempt,Number(when)||0);
   const v=d.feedResult?.[q];
   if(v){s.read+=Number(v.read)||0;s.added+=Number(v.added)||0;}
  }
 }
 const list=[...stats.values()].filter(s=>now-s.attempt>=(refill?25:15)*60000);
 const score=s=>s.attempt===0?100:Math.min(6,(now-s.attempt)/3600000)+(s.added+1)/(s.read+5)*3;
 const ranked=list.sort((a,b)=>score(b)-score(a)||a.attempt-b.attempt);
 if(ranked.length>max&&max>1){
  const oldest=ranked.reduce((a,b)=>b.attempt<a.attempt?b:a);
  if(!ranked.slice(0,max).includes(oldest))ranked[max-1]=oldest;
 }
 return ranked.slice(0,max).map(s=>s.q);
}
export function companionPosts(t,rows,now=Date.now()){
 const tokens=s=>new Set((s.normalize('NFKC').toLowerCase().replace(/https?:\/\/\S+/g,'').match(/[a-z]{5,}|[\p{Script=Han}]{2,}/gu)||[]).flatMap(word=>/^[a-z]/.test(word)?[word]:Array.from({length:Math.max(0,word.length-2)},(_,i)=>word.slice(i,i+3))).filter(w=>!['trump','after','before','house','about','president','first','following','their','would','there','these','other','today','officials','people','government','china','chinese','美国总统','特朗普','北京市','国务院'].includes(w)));
 const words=tokens(t.text);
 if(words.size<3)return [];
 const hits=[];
 for(const r of rows){
  const p=r.raw_payload;
  if(!xOriginLead(p)||p.id===t.id||!sourceWithinRollingWindow(p.created_at,now)||p.text.length<80||r.ai_payload?.manual_editor_lock||r.ai_payload?.editor_rejected||r.ai_payload?.backlog_review)continue;
  const other=tokens(p.text),shared=[...words].filter(w=>other.has(w));
  if(shared.length<3||shared.length/Math.min(words.size,other.size)<.25)continue;
  hits.push({n:shared.length,p});
 }
 const authors=new Set(),out=[];
 for(const {p} of hits.sort((a,b)=>b.n-a.n)){
  if(authors.has(p.user.toLowerCase()))continue;
  authors.add(p.user.toLowerCase());out.push({url:p.url,text:p.text.slice(0,3000),x_source_created_at:p.created_at,context_only:true});
  if(out.length>=3)break;
 }
 return out;
}
export function thinPool(rows){
 return rows.length>0&&rows.some(r=>r.details?.dueShortfall>0)&&
 rows.every(r=>Number.isFinite(r.details?.available))&&rows.reduce((n,r)=>n+r.details.available,0)<6;
}

// Optional X expansion has its own circuit breaker. It must not catch failures
// from the editor or cause an authorization or budget denial to be retried.
export async function optionalX(read,state){
 if(state.xSupplementPaused)return null;
 try{return await read();}
 catch(e){
  if(e?.code!=='NEWS_BUDGET_DEFERRED'&&!/^NEWS_BUDGET_DEFERRED|HTTP (?:401|403|429)\b/.test(e?.message||''))throw e;
  state.xSupplementPaused=true;
  state.xSupplementReason=e?.code==='NEWS_BUDGET_DEFERRED'?'budget':'provider';
  return null;
 }
}
export function scopeMismatch(a){
 return a?.inScope===false&&a.pass===true&&a.duplicate===false&&a.new_development===true&&
  /符合.{0,15}(?:范围|要求|栏目|标准)/.test(a.reason)&&!/(?:不|未|并非|难以)符合|超出|不属于|不在|排除|不适合|缺少/.test(a.reason);
}
