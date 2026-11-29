import freshness from '../netlify/functions/_shared/news-freshness.js';
import {countChinese,contentDigest} from './news-editorial-policy.mjs';
const nyDate = time => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));
function midnight(day){
  let at=Date.parse(day+'T00:00:00Z');
  for(let i=0;i<3;i++){
    const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',timeZoneName:'longOffset'}).formatToParts(at).find(p=>p.type==='timeZoneName').value;
    const [,sign,h,m]=zone.match(/GMT([+-])(\d{2}):(\d{2})/)||[];
    const offset=(sign==='-'?-1:1)*(Number(h)*60+Number(m))*60000;
    at=Date.parse(day+'T00:00:00Z')-offset;
  }
  return at;
}
export function newYorkDayBounds(now=Date.now()){
  const day=nyDate(now),next=new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  return {date:day,start:midnight(day),end:midnight(next)};
}
export function dailyAcceptance(rows,{now=Date.now()}={}){
  const bounds=newYorkDayBounds(now),ids=new Set(),events=new Map(),categories={},chinaEvents=new Set();
  let qualified=0,unverified=0,duplicateEvents=0,chinaPolitics=0,bia=0;
  for(const row of rows){
    const m=row.metadata||{},at=Date.parse(m.first_published_at||row.published_at);
    if(row.status!=='published'||row.visibility!=='public'||at<bounds.start||at>=bounds.end||at>now||!Number.isFinite(at)||ids.has(row.id))continue;
    ids.add(row.id);categories[row.category_name||'未分类']=(categories[row.category_name||'未分类']||0)+1;
    const event=m.canonical_event_id||m.event_fingerprint||`article:${row.id}`;
    if(row.category_name==='中国政治')chinaEvents.add(event);
    if(events.has(event))duplicateEvents++;
    const r=m.editorial_review||{};
    const verified=countChinese(row.content)>=800 && m.reviewed_content_sha256===contentDigest(row.title,row.content)
      && ['single_event','grounded','sufficient','analysis_grounded','court_status_correct'].every(k=>r[k]===true)
      && freshness.reviewFreshness(r,{research:m.context_research,sources:[...(m.freshness_source?[m.freshness_source]:[]),{url:m.lead_source_url,text:m.lead_source_text_original,date:m.lead_source_created_at}],now:at});
    events.set(event,events.get(event)===true||verified);
    if(verified){if(row.category_name==='美国时政'&&m.bia_precedent_citation && m.article_format==='bia_case_analysis')bia++;}

  }
  qualified=[...events.values()].filter(Boolean).length;unverified=events.size-qualified;chinaPolitics=chinaEvents.size;
  return {event:'news-daily-public-acceptance',date:bounds.date,time_zone:'America/New_York',public_unique_ids:ids.size,public_id_gap:Math.max(0,100-ids.size),qualified_new_events:qualified,qualified_gap:Math.max(0,100-qualified),unverified,duplicate_events:duplicateEvents,categories,china_politics_public:chinaPolitics,china_politics_gap:Math.max(0,10-chinaPolitics),bia_verified:bia,bia_gap:Math.max(0,2-bia),note:'公开库存与严格证据验收分开；经典BIA人工验收单列，不用新事件时效规则否决，但未经正式引证和公开链接核实不计入。'};
}
