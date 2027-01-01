export function dateOf(d){
 const m=String(d).match(/Date\((-?\d+)/);
 const t=m?Number(m[1]):Date.parse(d);
 return Number.isFinite(t)?new Date(t).toISOString().slice(0,10):null;
}
function cleanPage(v){
 try{const u=new URL(v);
 if(!['trrb.net','www.trrb.net'].includes(u.hostname)||!/^https?:$/.test(u.protocol))return '';
 return u.pathname+(u.pathname==='/legal/detail.html'&&/^[a-z0-9-]+$/i.test(u.searchParams.get('id')||'')?'?id='+u.searchParams.get('id'):'');
 }catch{return ''}
}
export function series(rows,mode){
 const weeks=new Map();
 for(const r of rows){
  let key=mode==='query'?String(r.Query||'').trim():cleanPage(r.Query||r.Url);
  if(mode==='section'&&key)key=key==='/'?'首页':key.split('/')[1];
  const date=dateOf(r.Date);
  if(!date||!key||key.length>1500||![r.Clicks,r.Impressions].every(x=>Number.isFinite(x)&&x>=0))continue;
  if(!weeks.has(date))weeks.set(date,new Map());
  const m=weeks.get(date),v=m.get(key)||{clicks:0,imp:0,sum:0,n:0};
  v.clicks+=r.Clicks;v.imp+=r.Impressions;
  if(r.AvgImpressionPosition>0){v.sum+=r.AvgImpressionPosition*r.Impressions;v.n+=r.Impressions}
  m.set(key,v);
 }
 return weeks;
}
const stat=v=>v?{c:v.clicks,i:v.imp,p:v.n?+(v.sum/v.n).toFixed(2):null}:null;
export function compare(weeks){
 const dates=[...weeks.keys()].sort(),day=dates.at(-1);
 if(!day)return null;
 const prior=new Date(Date.parse(day)-604800000).toISOString().slice(0,10);
 const a=weeks.get(prior),b=weeks.get(day);
 if(!a)return {day,prior:null,size:b.size};
 const common=[],missing=[],added=[];
 for(const [key,v] of a){
  const old=stat(v),now=stat(b.get(key));
  if(!now){missing.push({key,old});continue}
  common.push({key,old,now,dc:now.c-old.c,dp:old.p&&now.p?+(now.p-old.p).toFixed(2):null});
 }
 for(const [key,v] of b)if(!a.has(key))added.push({key,now:stat(v)});
 const drop=common.filter(x=>x.dc<0).sort((x,y)=>x.dc-y.dc);
 const worse=common.filter(x=>x.dp>0).sort((x,y)=>x.dc-y.dc||y.dp-x.dp);
 return {day,prior,size:b.size,matched:common.length,declines:drop.length,worse:worse.length,absent:missing.length,
 loss:drop.slice(0,25),rank:worse.slice(0,25),missing:missing.sort((x,y)=>y.old.c-x.old.c).slice(0,15),
 added:added.sort((x,y)=>y.now.c-x.now.c).slice(0,10),leaders:common.sort((x,y)=>y.now.c-x.now.c).slice(0,12)};
}
export async function bingReport(api,siteUrl,stats,rest,report){
 const queries=series(await api('GetQueryStats',{siteUrl}),'query');
 const query=compare(queries);
 if(!query)throw Error('missing weekly keywords');
 const result={query,errors:[]};
 try{
 const raw=await api('GetPageStats',{siteUrl});
 result.page=compare(series(raw,'page'));result.section=compare(series(raw,'section'));
 }catch{result.errors.push('页面周报不可用')}
 const dates=stats.map(r=>dateOf(r.Date)).filter(d=>d&&d<new Date().toISOString().slice(0,10)).sort();
 const day=dates.at(-1);
 if(!day)throw Error('missing site dates');
 const old=await rest('trrb_bing_reports?select=report&day=eq.'+day);
 const previous=old[0]?.report;
 if(previous?.version===2&&previous.query?.day===query.day&&!previous.errors?.length&&previous.daily?.rows?.length>=Math.min(query.size,100)){
  report('Bing report already stored for '+day);return;
 }
 result.version=2;
 const keys=[...queries.get(query.day)].sort((a,b)=>b[1].clicks-a[1].clicks||b[1].imp-a[1].imp).slice(0,100).map(x=>x[0]);
 const selected=[...new Set([...keys,...(query.loss||[]).slice(0,5).map(x=>x.key)])];
 const daily=[],deadline=Date.now()+170000;
 for(const key of selected){
  if(Date.now()>deadline){result.errors.push('日数据采集超时');break}
  try{
   const rows=await api('GetQueryTrafficStats',{siteUrl,query:key});
   const points=new Map(rows.map(r=>[dateOf(r.Date),r]));
   const values=dates.slice(-8).map(d=>{
    const r=points.get(d);return Number.isFinite(r?.Clicks)&&Number.isFinite(r.Impressions)?[r.Clicks,r.Impressions]:null;
   });
   daily.push({key,values});
  }catch{result.errors.push('关键词日数据请求失败');if(result.errors.length>=3)break}
 }
 result.daily={dates:dates.slice(-8),rows:daily};
 result.errors=[...new Set(result.errors)];
 if(old[0]&&(!previous||result.errors.length)&&(!previous?.errors?.length||previous?.daily?.rows?.length>=daily.length))throw Error('incomplete update');
 if(!daily.some(x=>x.values.some(Boolean)))throw Error('missing daily sample');
 await rest('trrb_bing_reports',[{day,captured_at:new Date().toISOString(),report:result}]);
 report('Bing weekly '+query.day+' terms '+query.size+' matched '+(query.matched??0)+' daily samples '+daily.filter(x=>x.values.some(Boolean)).length);
 if(result.errors.length)throw Error('partial coverage');
}
