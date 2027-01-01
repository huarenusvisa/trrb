import {sourceWithinRollingWindow,xOriginLead} from './rolling-intake.mjs';

// A saved quote is context only. Never promote a repost's timestamp to an event date.
export function storedQuotes(t,rows=[],now=Date.now()){
 const ids=new Set((Array.isArray(t.references)?t.references:[]).map(String).slice(0,2));
 const out=[];
 for(const r of rows){
  const p=r.raw_payload;
  if(!p||!ids.has(String(p.id))||p.id===t.id||r.manual||r.rejected||r.backlog||r.article_id||!['pending','retry','review_required'].includes(r.decision))continue;
  if(!xOriginLead(p)||!sourceWithinRollingWindow(p.created_at,now)||Date.parse(p.created_at)>Date.parse(t.created_at)||p.text.length<80)continue;
  ids.delete(String(p.id));
  out.push({url:p.url,text:p.text.slice(0,3500),x_source_created_at:p.created_at,context_only:true});
 }
 return out;
}
// Require distinctive names or places present in both the source and the retrieved page.
// A retrieval match permits editorial comparison only, not automatic publication.
export function sameSubject(source,body){
 const text=String(body||'').toLowerCase(),raw=String(source||'').replace(/https?:\/\/\S+/g,'');
 const names=[...new Set(raw.match(/\b[A-Z][a-z]{3,}(?:-[A-Z][a-z]+)*\b/g)||[])].filter(k=>!/^(?:They|After|Before|Today|This|That|Officials|Police|Authorities|Friday|Monday|Tuesday|Wednesday|Thursday|Saturday|Sunday|United|States|Department|Justice|Court|January|February|March|April|June|July|August|September|October|November|December)$/.test(k));
 if(names.filter(k=>text.includes(k.toLowerCase())).length>=3)return true;
 const phrases=(raw.match(/[\u3400-\u9fff]{5,}/g)||[]).flatMap(w=>Array.from({length:w.length-4},(_,i)=>w.slice(i,i+5)));
 const first=phrases.find(k=>text.includes(k));
 return !!first&&phrases.some(k=>text.includes(k)&&Math.abs(raw.indexOf(k)-raw.indexOf(first))>=5);
}

export function backgroundLinks(row,now=Date.now()){
 const p=row.ai_payload||{},e=p.evidence,t=row.raw_payload;
 if(row.decision!=='review_required'||row.article_id||!/^正文[1-3]\d\d字，要求400至1500字$/.test(row.decision_reason)||p.background_checked_at||p.manual_editor_lock||p.editor_rejected||p.editor_supplied_copy||p.backlog_review||p.draft?.level!==0||!xOriginLead(t)||!sourceWithinRollingWindow(t.created_at,now))return [];
 if(!e||e.url!==t.url||e.id!==t.id||e.source!==t.text||!Array.isArray(e.refs)||!Array.isArray(e.pages))return [];
 const known=new Set(e.pages.map(x=>x.url));
 return [...new Set(e.refs)].filter(url=>typeof url==='string'&&url!==t.url&&!known.has(url)).slice(0,12);
}

export function appointmentNote(t){
 const text=String(t?.text||'');
 if(!/\bPresident Trump\b/i.test(text)||!/\b(appoint\w*|nominat\w*|named|will (?:serve|become))\b/i.test(text))return '';
 return '总统任命或提名新闻，标题明确写特朗普、当事人和新职务。区分提名、代理任命、正式任命、兼任。人名首次出现保留原文拼写，统一译名。写清宣布日期，跨年保留年份，不能把任命日期写成发稿日。仅引用与该任命相关的可核实履历，删除宣传和重复表态。'+
 (/\bLee (?:M\. )?Zeldin\b/i.test(text)?'Lee Zeldin 译为李·泽尔丁，简称泽尔丁。':'');
}

// Restore an explicit subject only when it occurs in the original AND the lead.
export function appointmentHeadline(t,d){
 if(!appointmentNote(t)||!d?.body)return '';
 const lead=d.body.split(/\n/)[0].replace(/^唐人日报\d+月\d+日讯[：:]/,'');
 const m=lead.match(/(?:美国总统)?(特朗普|川普)(?:宣布|公布)(?:任命)?([^，。；：]{2,24}?)(将兼任|兼任|出任|担任)([^，。；：]{2,22})/);
 if(!m||!/代理|临时/.test(m[4])||!/\bacting\b/i.test(t.text))return '';
 const actor=m[2].replace(/（[A-Za-z. ]+）/g,'');
 const role=m[4].replace('临时','代理');
 const action=actor+m[3].replace('将','')+role;
 const plain=m[1]+'宣布'+action;
 return [...plain].length<22?plain:m[1]+'宣布新任命，'+action;
}

// The shared publisher normally uses NY calendar days. Only newly created,
// independently reviewed X stories use their original rolling 24-hour window.
export function rollingRelease(body,review,now=Date.now()){
 if(!review||review.pass!==true||review.duplicate!==false||review.inScope!==true||review.new_development!==true)return false;
 const m=body.metadata||{};
 const id=String(body.source_post_id||'');
 if(body.source_platform!=='x'||!['rolling-us','rolling-hot'].includes(body.automation_source)||body.external_id!=='rolling:'+id||m.category_policy_version!=='rolling-reviewed-v1'||!m.source_category_qualified)return false;
 if(!/^https:\/\/x\.com\/\w{1,15}\/status\/\d+$/.test(body.source_url)||!body.source_url.endsWith('/'+id)||!sourceWithinRollingWindow(body.source_created_at,now))return false;
 if(!review.freshness_source_url||review.freshness_source_url!==m.freshness_source_url||review.freshness_event_date!==m.freshness_event_date)return false;
 const stamp=review.freshness_event_date;
 if(!stamp)return false;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(stamp))return sourceWithinRollingWindow(stamp,now);
 const ny=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
 return [ny.format(Date.parse(body.source_created_at)),ny.format(now)].includes(stamp);
}

export function retryDelayMs(row,now){
 const normal=(Number(row.ai_payload?.tries)>1?60:30)*60000;
 const left=Date.parse(row.raw_payload?.created_at)+86400000-now;
 if(!row.article_id && left>0 && left<=normal+900000 && /^(The operation was aborted due to timeout|fetch failed|ETIMEDOUT)$/i.test(row.decision_reason||''))return 60000;
 return normal;
}
