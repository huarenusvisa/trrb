// A window is satisfied by real intake, editing and delivery, not an Actions exit code.
const minute=60000;
export function nyWindow(now){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',hourCycle:'h23',
  year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
 return {slot:[parts.year,parts.month,parts.day,Math.floor(+parts.hour/3)].join('-'),
         elapsed:(Number(parts.hour)%3)*60+Number(parts.minute)};
}
export function readyToResume(r,now){
 if(r.article_id||!['pending','retry'].includes(r.decision)||r.reject||r.hold||r.private_copy)return false;
 if(r.locked&&!(r.handoff&&Date.parse(r.handoff)<=now&&!r.processed_at))return false;
 const at=Date.parse(r.next_try);
 if(Number.isFinite(at)&&at>now)return false;
 return !r.processed_at||Date.parse(r.processed_at)<=now-20*minute;
}
export async function windowCheck(rest,lanes,now,editorRows){
 const {slot,elapsed}=nyWindow(now);
 if(elapsed<6)return null;
 const names=lanes.map(l=>'rolling-'+l);
 const intake=await rest('automation_logs',{query:{select:'pipeline,run_at,failed,details',
  pipeline:'in.('+names.map(n=>n+'-collect').join(',')+')','details->>intakeSlot':'eq.'+slot,
  order:'run_at.desc',limit:40},timeoutMs:3200});
 // The existing budget guard still decides whether the worker can call paid sources.
 const missing=[],unfinished=[];
 let paused=false;
 for(const name of names){
  const rows=intake.filter(r=>r.pipeline===name+'-collect'&&r.details?.intakeSlot===slot);
  const ok=rows.filter(r=>!r.details?.budgetDeferred&&!r.details?.sharedStopped);
  if(rows.length&&!ok.length){paused=true;continue}
  const primary=ok.find(r=>r.details?.collected);
  const tracked=name==='rolling-regular'||ok.some(r=>Number.isInteger(r.details?.followUp?.read)&&r.details.followUp.complete!==false);
  if((!primary||!tracked)&&rows.length<3)missing.push(name);
  const last=ok[0];
  if(last&&!editorRows.some(r=>r.pipeline===name&&!Number(r.failed)&&Date.parse(r.run_at)>=Date.parse(last.run_at)))unfinished.push(name);
 }
 const recentlyBusy=editorRows.some(r=>Date.parse(r.run_at)>now-12*minute);
 const pending=await rest('news_candidates',{query:{
  select:'id,decision,article_id,processed_at,locked:ai_payload->manual_editor_lock,hold:ai_payload->backlog_review,reject:ai_payload->editor_rejected,private_copy:ai_payload->private_draft,handoff:ai_payload->>auto_handoff_at,next_try:ai_payload->>retry_at',
  pipeline:'in.('+names.join(',')+')',decision:'in.(pending,retry)',article_id:'is.null',
  collected_at:'gte.'+new Date(now-1440*minute).toISOString(),order:'collected_at.desc',limit:300},timeoutMs:3000});
 const outstanding=pending.filter(r=>readyToResume(r,now)).length;
 const destinations=[];
 // Use the delivery queue: an empty queue is valid, a missing post receipt isn't.
 for(const destination of ['x','facebook']){
  const due=await rest('rpc/social_sync_candidates',{method:'POST',query:{select:'id',limit:1},body:{destination},timeoutMs:3000});
  if(!Array.isArray(due))throw Error('Unreadable social queue');
  if(due.length)destinations.push(destination);
 }
 const recovery=missing.length>0||(!recentlyBusy&&(unfinished.length>0||destinations.length>0||(!paused&&outstanding>0)));
 return {slot,missing,unfinished,outstanding,destinations,recovery,paused};
}
