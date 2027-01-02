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
  if(!xOriginLead(p)||p.id===t.id||!sourceWithinRollingWindow(p.created_at,now)||p.text.length<80||r.ai_payload?.private_draft||r.private_copy||r.ai_payload?.manual_editor_lock||r.ai_payload?.editor_rejected||r.ai_payload?.backlog_review)continue;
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

// Cache only account IDs returned by X, scoped to this desk. A cached name
// must never confer the right to date an official statement.
export function authorCache(history,now){
 const map=new Map();
 for(const row of history){
  for(const [id,v] of Object.entries(row.details?.xAuthorLookups||{})){
   if(!/^\d{1,22}$/.test(id)||!/^[A-Za-z0-9_]{1,15}$/.test(v?.username||'')||
    !Number.isFinite(v.at)||v.at>now||now-v.at>=4*3600000||map.get(id)?.at>=v.at)continue;
   map.set(id,v);
  }
 }
 return map;
}
export async function collectAuthors(posts,cache,details,lookup,now=Date.now()){
 const ids=[...new Set(posts.map(p=>p.author_id))];
 if(ids.some(id=>typeof id!=='string'||!/^\d{1,22}$/.test(id))||ids.length>20)throw Error('invalid X author set');
 const result=new Map();
 for(const id of ids){
  const v=cache.get(id);
  if(v&&v.at<=now&&now-v.at<4*3600000&&/^\w{1,15}$/.test(v.username))result.set(id,v.username);
 }
 details.xAuthorCacheHits=(details.xAuthorCacheHits||0)+result.size;
 const missing=ids.filter(id=>!result.has(id));
 if(missing.length){
  const data=await lookup(missing);
  for(const {id,username} of data?.data||[]){
   if(!missing.includes(id)||!/^\w{1,15}$/.test(username))continue;
   result.set(id,username);
   const record={username,at:now};
   cache.set(id,record);
   (details.xAuthorLookups??={})[id]=record;
  }
  if(missing.some(k=>!result.has(k)))details.xMissingAuthors=(details.xMissingAuthors||0)+missing.filter(k=>!result.has(k)).length;
 }
 return result;
}

// Read-only provider accounting, never a substitute for the enforced spending
// ledger. Keep only a numeric balance and status in a private checkpoint.
export async function reconcileReader({db,token,day,fetcher=fetch}){
 if(!token||!db||!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
 const key='rolling-reader-credits-v1';
 try{
  const prev=await db.checkpointRead(key);
  if(prev?.payload?.day===day)return;
  const info={day};
  try{
   const r=await fetcher('https://api.x.com/2/usage/credits',{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
   info.status=r.status;
   if(r.ok){
    const value=(await r.json())?.data?.total_balance;
    if(typeof value==='number'&&Number.isFinite(value)&&value>=0)info.balance_usd=value;
   }
  }catch{info.status='unavailable'}
  await db.checkpointWrite(key,info);
 }catch{ /* A balance check cannot disable publishing or release reservations. */ }
}
