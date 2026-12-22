import {createHash} from 'node:crypto';
import {officialCase,sameCase} from '../netlify/shared/official-case.mjs';

export const caseDesk='中国政治收中央或地方正省部级及以上现任、原任官员本人被查、落马、抓捕、逮捕、拘留、留置、双规、双开。副部、副省及以下不采。传言、网传也采，标题和导语必须写“有帖文称”，不得写成官方已经通报。一般活动、人事任免、旧案回顾不采。';
export const caseResearch='先确认姓名、原职或现职、正省部级及以上职级、最新通报及司法阶段，查找同一人的权威公开简历（至少两个任职年份及职务），同时检索与本人有关、有公开记录的具体争议、原始文件、各方回应及处理结果，注明日期、出处和可访问链接。转载同一通报不算独立来源，严禁拼接同名者、家人隐私、匿名指控或推测。';
export const caseCopy='标题保留原通报中的完整官职、原任标记、姓名及确切措施，不把决定逮捕、留置、被查等同于已执行逮捕或定罪。正文另起一段，以“公开简历显示，”或“据公开履历，”开头，写姓名及至少两段带年份和职务的任职经历。有可靠记录的相关争议必须写清时间、具体事实、出处、当事人回应及已知处理结果，区别指控和认定，不暗示与本案有因果关系。无可靠材料时整段省略，不能写暂无争议。证据不足退稿。';
export const caseAudit='额外返回case_review对象，字段rank_ok,identity_ok,stage_ok,independent,complete均为布尔值。核实本人的正省部级或更高职务、同名排除、程序准确、两家独立来源及争议检索完整。freshness_quote必须摘自输入线索，包含日期、完整职务姓名、措施及通报机关。case_review中还要返回jobs数组，每项含year（四位年份）,role（具体职务）,url,quote（网页原句），对应简历段内至少两段任职事实。dispute为none（已查无可靠记录）或covered（有则必须写），covered还需提供dispute_url、dispute_quote（网页原句）、dispute_copy（正文原句）和balanced布尔值。争议未查清或缺少归因和可查回应、遗漏有据争议、以猜测填补空白，一律拒发。所有网址取自输入的已读网页，不能用搜索摘要代替。';
export const bulletinFeed='https://channel.chinanews.com.cn/cns/cl/fz-ffcl.shtml';
const authority=/中央纪委|国家监委|公安部通报|警方通报|公安机关通报|最高人民检察院|最高检|人民检察院(?:通报|发布|依法|决定|批准)|纪委监委通报/;
const trusted=/^https:\/\/(?:www\.)?(?:ccdi\.gov\.cn|spp\.gov\.cn|mps\.gov\.cn|chinanews\.com\.cn|news\.cn|xinhuanet\.com|gov\.cn)\//;
export function qualifiedLead(t){
 const line=t?.headline||String(t?.text||'').split('\n')[0];
 if(t?.web!==true||!trusted.test(t.url)||!sameCase(line,t.text))return false;
 const detail=t.headline&&t.text.startsWith(line)?t.text.slice(line.length).trim():t.text;
 const stamp=Date.parse(t.created_at);
 if(!Number.isFinite(stamp)||!authority.test(detail)||!sameCase(line,detail))return false;
 const local=new Date(stamp+8*3600000).toISOString().slice(0,10);
 const [year,month,day]=local.split('-');
 const match=detail.match(/(?:(20\d{2})年)?(\d{1,2})月(\d{1,2})日/);
 return detail.includes(local)||!!(match&&(!match[1]||match[1]===year)&&+match[2]===+month&&+match[3]===+day);
}
// Parse embedded JSON as data, never execute publisher scripts.
export function bulletinItems(html,now=Date.now()){
 const data=html.match(/\bvar\s+docArr\s*=\s*(\[.*?\])\s*;/s)?.[1];
 if(!data||data.length>1000000)throw Error('invalid bulletin feed');
 const items=[];
 for(const r of JSON.parse(data).slice(0,60)){
  const url=String(r.url).replace(/^http:/,'https:');
  if(!/^https:\/\/www\.chinanews\.com\.cn\/(?:gn|fz|sh)\/\d{4}\/\d\d-\d\d\/\d+\.shtml$/.test(url))continue;
  if(!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(r.pubtime))continue;
  const at=Date.parse(r.pubtime.replace(' ','T')+'+08:00');
  if(!(at<=now&&now-at<86400000))continue;
  const item={id:createHash('sha256').update(url).digest('hex').slice(0,24),user:'中国新闻网',url,
   headline:r.title,text:r.title+'\n'+String(r.content||'').replace(/<[^>]*>/g,'').slice(0,1600),
   created_at:new Date(at).toISOString(),topic:2,img:[],web:true};
  if(qualifiedLead(item))items.push(item);
 }
 return items;
}
const bioLine=body=>String(body||'').split(/\n+/).find(p=>/^(公开简历显示|据公开履历)[，,]/.test(p.trim()));
export function profileReady(t,d){
 const c=officialCase(t.text),p=bioLine(d.body);
 return Boolean(c&&sameCase(t.text,d.title)&&p?.includes(c.name)&&new Set(p.match(/(?:19|20)\d\d年/g)).size>=2&&!/暂无争议|没有任何争议|未发现.{0,5}争议/.test(d.body));
}
const clean=s=>String(s||'').normalize('NFKC').replace(/\s+/g,'');
// A ministerial bulletin can publish as ordinary news when the resume and
// dispute file are too thin for a deep report. It must still be the same
// named full-rank case, and it must not invent a biography.
export function bulletinProof(t,d){
 const c=officialCase(t?.text);
 if(!c||c.stage==='传言'||!sameCase(t.text,d?.title))return null;
 const body=String(d?.body||'');
 if(/暂无争议|没有任何争议|未发现.{0,5}争议/.test(body))return null;
 if(bioLine(body)&&!profileReady(t,d))return null;
 return {policy:'minister-bulletin-v1',...c,profile_sources:[t.url].filter(Boolean),dispute:'none'};
}
export function rumorProof(t,d){
 const c=officialCase(t?.text);
 if(!c||c.stage!=='传言'||!xOrigin(t))return null;
 const title=String(d?.title||''),body=String(d?.body||'');
 if(!title.startsWith('有帖文称')||!body.includes('有帖文称'))return null;
 if(/中央纪委.{0,12}通报|已被双开|已被查处|已经落马/.test(title))return null;
 return {policy:'minister-rumor-v1',...c,profile_sources:[t.url],dispute:'none'};
}
function xOrigin(t){
 try{
  const u=new URL(t?.url||'');
  return u.protocol==='https:'&&u.hostname==='x.com'&&/^\/[A-Za-z0-9_]{1,15}\/status\/\d+\/?$/.test(u.pathname);
 }catch{return false}
}
export function caseProof(t,d,a,pages){
 const review=a?.case_review;
 if(typeof a?.freshness_event_date!=='string'||!qualifiedLead(t)||!profileReady(t,d)||!review||!['rank_ok','identity_ok','stage_ok','independent','complete'].every(k=>review[k]===true))return null;
 const c=officialCase(t.text),p=bioLine(d.body),q=a.freshness_quote;
 if(a.freshness_source_url!==t.url||!authority.test(q)||!sameCase(q,t.text)||!clean(t.text).includes(clean(q)))return null;
 const grounded=(url,quote)=>{
  const page=pages.find(x=>x.url===url);
  return !!page&&clean(quote).length>=12&&clean(page.text).includes(c.name)&&clean(page.text).includes(clean(quote));
 };
 if(!Array.isArray(review.jobs)||review.jobs.length<2)return null;
 const years=new Set(),jobs=new Set(),refs=new Set([t.url]);
 for(const j of review.jobs){
  if(!j||!/^((19|20)\d\d)$/.test(j.year)||!Number.isInteger(+j.year)||+j.year>+a.freshness_event_date.slice(0,4)||
     typeof j.role!=='string'||j.role.length<3||!/(?:长|书记|主任|主席|委员|总理|常委|代表|部长|局长|行长|院长|专员|巡视员|秘书|干部|经理|司长|职员)$/.test(j.role)||
     !grounded(j.url,j.quote)||![p,j.quote].every(s=>clean(s).includes(j.year+'年')&&clean(s).includes(j.role)))return null;
  years.add(+j.year);jobs.add(j.role);refs.add(j.url);
 }
 if(years.size<2||jobs.size<2||refs.size<2)return null;
 if(!pages.some(page=>refs.has(page.url)&&page.url!==t.url&&clean(page.text).includes(c.name)&&
     clean(page.text).replace(/原|前任|现任/g,'').includes(c.role.replace(/原|前任|现任/g,''))))return null;
 if(review.dispute==='covered'){
  if(review.balanced!==true||!grounded(review.dispute_url,review.dispute_quote)||clean(review.dispute_copy).length<16||
     !clean(d.body).includes(clean(review.dispute_copy))||clean(p).includes(clean(review.dispute_copy)))return null;
  refs.add(review.dispute_url);
 }else if(review.dispute!=='none'||/争议|饱受质疑|引发质疑|曾被举报|曾被指控|广受质疑|被指控|受到质疑|遭到质疑|曾遭质疑/.test(d.body))return null;
 return {policy:'full-minister-case-v1',...c,profile_sources:[...refs],dispute:review.dispute};
}
