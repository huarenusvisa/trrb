// Permanent assignment. Only public stories seed searches. Never recycle a draft as a lead.
export const assignment='持续跟进中国热门头条、重大事件、美国移民政策、BIA判例及ICE执法。根据标题和正文开头核对具体人物、地点、案号、时间与行动，确认是否同一事件，同人、同地或同一机构不足以认定。跟踪稿标题和导语先写新增事实、时间与影响，已报道背景简述即可。旧稿仅供比对，不能作为新证据。无可追溯的新动作、新文件、新回应或新结果时不得换标题重发。';
const days=7*86400000;
const event=/爆炸|伤人|火灾|坍塌|失联|失踪|杀人|碎尸|枪击|罢工|欠薪|维权|抗议|强拆|事故|灾情|判决|立案|调查|拘留|逮捕|遇难|停工|破产|冲突|感染|疫情|救援|地震|受贿|坠亡|死伤|撞车|通报/;
const generic=/^(中国|美国|网友|事件|社会|新闻|热点|突发|最新|现场|网传|媒体|官方|警方|近日|发布|回应|调查|通报|进展|记者|引发关注|当事人|有关部门|当地政府|视频|消息|网络|政策|情况|报道|全国|大陆|国内)$/;
export const precedent=t=>/\bBIA\b|Board of Immigration Appeals|移民上诉委员会/i.test(t)&&/\b(precedent|decision|designated|ruled|ruling|holding|holds|Matter of)\b|先例|裁决|裁定/i.test(t)&&/EOIR|immigration|asylum|removal|withholding|Matter of|移民|庇护|递解/i.test(t);
export const policy=t=>/\bUSCIS\b|美国移民局|美国公民[及与和]移民|美国移民政策|美国签证政策/i.test(t)&&/\b(rule|policy|guidance|effective|updates?|changes?|announces?|announced|extends?|fees?|deadline)\b|新规|政策|生效|调整|收费|延长|暂停|恢复|发布|修改|取消|更新/i.test(t);
export function watch(rows,now,losses=new Set()){
 const seen=new Set(),list=[];
 for(const r of rows){
  const age=now-Date.parse(r.published_at),title=String(r.title||'');
  if(!(age>=0&&age<days)||r.status!=='published'||r.visibility!=='public'||r.hidden_at||r.archived_at)continue;
  if(/返佣|抽奖|优惠码|文旅推介|喜迎新年/.test(title))continue;
  const cn=['中国热门头条','中国政治'].includes(r.category_name);
  let keys=cn?String(r.seo_keywords||'').split(/[,，、]/).map(x=>x.trim()).filter(x=>/^\p{Script=Han}{2,12}$/u.test(x)&&!generic.test(x)&&title.includes(x)):
   (title.match(/\b(?:I-\d{3,4}[A-Z]?|H-1B|EB-[1-5]|TPS|DACA|OPT|Matter of [A-Za-z-]{2,18})\b/gi)||[]);
  if(cn&&event.test(title))keys.push(title.match(event)[0]);
  keys=[...new Set(keys)].filter(k=>!keys.some(v=>v!==k&&v.includes(k))).slice(0,2);
  if(keys.length<(cn?2:1))continue;
  const expr=(cn?'(':'((immigration OR visa OR asylum OR USCIS OR EOIR) ')+keys.map(k=>'"'+k+'"').join(' ')+')';
  if(seen.has(expr))continue;
  seen.add(expr);
  list.push({id:r.id,summary:String(r.summary||"").slice(0,165),cn,keys,expr,title,score:Number(losses.has(r.publication_path))*2+Number(event.test(title))*2+Number(age<86400000)});
 }
 return list.sort((a,b)=>b.score-a.score);
}
export function match(t,list){
 const text=String(t?.text||'').toLowerCase();
 return list.find(w=>w.keys.every(k=>text.includes(k.toLowerCase())));
}
export function priority(t,list){
 const s=String(t?.text||'');
 return (match(t,list)?4:0)+(precedent(s)||policy(s)||/\bICE\b|移民执法/i.test(s)?2:event.test(s)?1:0);
}
export function search(lane,list,now){
 const cn=lane==='hot';
 const items=list.filter(w=>w.cn===cn);
 const slot=Math.floor(now/10800000);
 const terms=cn?[]:['(from:USCIS OR from:DOJ_EOIR OR from:ICEgovERO)','((BIA OR "Board of Immigration Appeals") (precedent OR decision OR ruling))','(USCIS (policy OR guidance OR rule))','(from:ICEgov (detained OR deported OR arrested))'];
 const add=w=>{
  if(w&&!terms.includes(w.expr)&&Buffer.byteLength([...terms,w.expr].join(' OR '))<=450)terms.push(w.expr);
 };
 // Keep leading stories in every cycle and rotate the rest independently of queue depth.
 items.slice(0,2).forEach(add);
 const rest=items.slice(2);
 for(let i=0;i<Math.min(rest.length,8);i++)add(rest[(slot*(rest.length%7===0?5:7)+i)%rest.length]);
 return terms.join(' OR ')||'(警方通报 OR 事故调查 OR 救援进展 OR 法院判决 OR 欠薪维权)';
}

// Mixed search results have no common editorial category. Classify the source
// before assignment and check again after drafting, without relaxing evidence.
export function enforcement(text){
 return !precedent(text)&&!policy(text)&&/\b(?:ICE|ERO|HSI|DHS|CBP)\b|移民海关执法局|移民执法/i.test(text)&&
 /\b(?:arrests?|arrested|detained|detainers?|detention|deported|removals?|raid|custody|enforcement|sweep)\b|拘捕|被捕|拘押|逮捕|拘留|遣返|递解|搜捕/i.test(text);
}

// Use only two complete, consecutive reporting days. Missing values are unknown.
// Source visits influence search order, never verification or publication.
export function lossSignals(rows,day){
 const prior=new Date(Date.parse(day)-86400000).toISOString().slice(0,10);
 const totals=new Map(),out=new Set();
 for(const r of rows){
  if(![day,prior].includes(r.day)||!r.path||!Number.isFinite(Number(r.reads)))continue;
  const t=totals.get(r.path)||{};
  t[r.day]=Number(r.reads); totals.set(r.path,t);
 }
 for(const [path,t] of totals)if(t[prior]>=5&&t[day]>=0&&t[day]<=t[prior]*0.75)out.add(path);
 return out;
}
export function verifiedParent(audit,coverage,candidates){
 if(audit?.pass!==true||audit.duplicate!==false||audit.inScope!==true||audit.new_development!==true||!Number.isInteger(audit.same_event_index)||audit.same_event_index<0)return null;
 const title=coverage[audit.same_event_index]?.title;
 if(!title)return null;
 const ids=new Set(candidates.filter(r=>r.title===title&&r.id).map(r=>r.id));
 return ids.size===1?[...ids][0]:null;
}
