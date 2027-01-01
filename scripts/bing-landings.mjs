import {dateOf} from './bing-loss.mjs';
export function phrases(row){
 const tags=(row.seo_keywords||'').split(/[,，]/).map(s=>s.trim()).filter(s=>s.length>=2&&s.length<=10&&row.title.includes(s));
 const terms=new Set();
 for(const t of tags.slice(0,3)){
 const i=row.title.indexOf(t);
 if(i===0)for(const n of [5,6,7,8])if(row.title.length>=n&&/^[\p{Script=Han}]+$/u.test(row.title.slice(0,n)))terms.add(row.title.slice(0,n));
 }
 for(const t of tags.slice(1,4))if(tags[0]!==t)terms.add(tags[0]+t);
 return [...terms].slice(0,7)
}
export async function audit(api,siteUrl,stats,rest,report){
 const dates=stats.map(x=>dateOf(x.Date)).filter(x=>x&&x<new Date().toISOString().slice(0,10)).sort().slice(-8);
 const day=dates.at(-1);
 if(!day)return;
 const existing=await rest('trrb_bing_probes?select=day&day=eq.'+day);
 if(existing.length&&process.env.GITHUB_EVENT_NAME!=='push')return;
 const entries=await rest('trrb_bing_entries?and=(day.gte.'+dates[0]+',day.lte.'+day+')&order=reads.desc&limit=150');
 const pages=new Map(),terms=new Set();
 for(const r of entries){
 if(!/^\/[a-z0-9-]+\/[^/?#\\]+$/.test(r.path)||pages.has(r.path))continue;
 const u=new URL(r.path,'https://trrb.net');
 if(u.origin!=='https://trrb.net'||u.pathname!==r.path)continue;
 const p={path:r.path};pages.set(r.path,p);
 try{
 const info=await api('GetUrlInfo',{siteUrl,url:u.href});
 p.status=info?.HttpStatus||null;p.crawl=dateOf(info?.LastCrawledDate);p.discovery=dateOf(info?.DiscoveryDate);
 }catch{p.unavailable=true}
 try{
 const rows=await api('GetPageQueryStats',{siteUrl,page:u.href});
 p.queries=rows.filter(x=>dates.includes(dateOf(x.Date))).sort((a,b)=>b.Clicks-a.Clicks).slice(0,5).map(r=>r.Query);
 for(const q of p.queries)if(q)terms.add(q);
 }catch{p.queries=null}
 for(const term of phrases(r))terms.add(term);
 if(pages.size===5)break;
 }
 // Directly test variants of the incident terms only during the affected report window.
 if(dates.includes('2026-12-28'))for(const q of ['西安撞人','西安撞人事件','西安出租车撞人事件最新消息','西安雁塔区出租车','西安出租车撞人39人','西安雁塔区撞人','西安青龙寺','西安出租车司机','西安出租车连撞事件','西安出租车撞死人','西安出租车新闻','西安出租车冲撞','西安出租车冲撞事件','西安出租车撞人事故','西安出租车司机撞人','西安12月24日','西安交通事故','西安车祸最新消息','西安出租车案','西安出租车撞人最新消息','西安撞人事件最新消息','西安出租车','西安出租车撞人','西安出租车事件','西安出租车事故','西安出租车连撞','西安车祸','西安出租车撞人事件','西安出租车连撞4.3公里','西安','杭州撞人','杭州延安路撞人','杭州车祸'])terms.add(q);
 const queries=[],deadline=Date.now()+100000;
 let errors=0;
 for(const q of [...terms].slice(0,72)){
 if(Date.now()>deadline||errors>=4)break;
 try{
 const rows=await api('GetQueryTrafficStats',{siteUrl,query:q});
 const counts=new Map(rows.map(r=>[dateOf(r.Date),[r.Clicks,r.Impressions]]));
 const values=dates.map(d=>counts.get(d)||null);
 if(values.some(Boolean))queries.push({key:q,values});
 }catch{errors++}
 }
 if(pages.size&&!errors&&Date.now()<=deadline)await rest('trrb_bing_probes',[{day,checked_at:new Date().toISOString(),results:{dates,pages:[...pages.values()],queries}}]);
 report('Bing landing checks '+pages.size+' observed terms '+queries.length+' errors '+errors);
}
