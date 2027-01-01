import {appendFileSync} from 'node:fs';
import {google} from 'googleapis';
const env=process.env,base='https://fwiznbpsqkfgkvyznebz.supabase.co',site='https://trrb.net',key=env.SUPABASE_SERVICE_ROLE_KEY;
if(!key||env.SUPABASE_URL.replace(/\/$/,'')!==base)throw Error('Wrong database');
const report=line=>{console.log(line);if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,line+'\n\n')};
const warn=msg=>report('::warning::'+msg);
async function rest(path,body){
 const r=await fetch(base+'/rest/v1/'+path,{redirect:'error',signal:AbortSignal.timeout(30000),method:body?'POST':'GET',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:body?JSON.stringify(body):undefined});
 if(!r.ok)throw Error('Database '+path.split('?')[0]+' '+r.status);
 if(!body)return r.json();
}
const controls=await rest('automation_controls?select=control_key,enabled&control_key=eq.global');
if(!controls[0]?.enabled)process.exit(0);
let auth;
const property=env.GOOGLE_SEARCH_CONSOLE_SITE_URL||'sc-domain:trrb.net';
if(!['sc-domain:trrb.net','https://trrb.net/','https://www.trrb.net/'].includes(property))throw Error('Invalid site');
try{auth=new google.auth.GoogleAuth({credentials:JSON.parse(env.GOOGLE_SEARCH_CONSOLE_SERVICE_ACCOUNT_JSON),scopes:['https://www.googleapis.com/auth/webmasters.readonly']})}catch{warn('Google credentials unavailable')}
const gsc=google.searchconsole({version:'v1',auth});
const day=n=>new Date(Date.now()-86400000*n).toISOString().slice(0,10);
const now=()=>new Date().toISOString();
const daily=async(engine,rows)=>{
 rows=rows.filter(r=>r.day>=day(35)&&r.day<day(0)).sort((a,b)=>a.day.localeCompare(b.day));
 if(!rows.length)throw Error('empty');
 for(const [i,r] of rows.entries()){
  const prev=rows.slice(Math.max(i-7,0),i),avg=prev.reduce((a,x)=>a+x.clicks,0)/7;
  r.warning=prev.length===7&&avg>=5&&r.clicks<avg*.5?'点击量低于前七天均值的一半':null;
  r.engine=engine;r.updated_at=now();
 }
 await rest('trrb_search_daily',rows);
 const last=rows.at(-1);
 report(engine+' '+last.day+' 点击 '+last.clicks+'，展示 '+last.impressions+(last.nonbrand_queries!=null?'，可见非品牌词 '+last.nonbrand_queries:''));
 if(last.warning)warn(engine+' '+last.warning);
};
if(env.GITHUB_EVENT_NAME==='push'||new Date().getUTCHours()%6===0){
 try{
 const query=async dimensions=>(await google.webmasters({version:'v3',auth}).searchanalytics.query({siteUrl:property,requestBody:{startDate:day(35),endDate:day(0),type:'web',dataState:'final',dimensions,rowLimit:25000}},{timeout:30000})).data.rows||[];
 const q=await query(['date','query']);
 await daily('Google',(await query(['date'])).map(x=>{
 const n=q.filter(r=>r.keys[0]===x.keys[0]&&!/唐人日[報报]|trrb|tang\s*ren\s*(daily|ri\s*bao)/i.test(r.keys[1]));
 return {day:x.keys[0],clicks:x.clicks,impressions:x.impressions,position:x.position,nonbrand_queries:n.length,nonbrand_clicks:n.reduce((v,r)=>v+r.clicks,0)};
 }));
 }catch(e){warn('Google daily unavailable '+(e.response?.status||e.code||''))}
 try{
 const api=async(method,params={})=>{
 const url=new URL('https://ssl.bing.com/webmaster/api.svc/json/'+method);
 url.search=new URLSearchParams({...params,apikey:env.BING_WEBMASTER_API_KEY});
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(25000)});
 if(!res.ok)throw Error('Bing '+res.status);
 return (await res.json()).d;
 };
 const siteUrl=(await api('GetUserSites')).find(x=>[site,site+'/'].includes(x.Url))?.Url||site;
 const stats=await api('GetRankAndTrafficStats',{siteUrl});
 await daily('Bing',stats.map(x=>({day:new Date(Number(x.Date.match(/\d{12,}/)[0])).toISOString().slice(0,10),clicks:x.Clicks,impressions:x.Impressions,position:x.AvgImpressionPosition??null})));
 // Bing supplies a limited top-pages sample. Compare only two populated days.
 try{
  const pages=await api('GetPageStats',{siteUrl}), series=new Map();
  for(const p of pages){
   const value=String(p.Date).match(/\d{12,}/)?.[0];
   if(!value)continue;
   const d=new Date(Number(value)).toISOString().slice(0,10);
   let u;try{u=new URL(p.Query||p.Url)}catch{continue}
   if(!['trrb.net','www.trrb.net'].includes(u.hostname))continue;
   const group=u.pathname==='/'?'home':u.pathname.split('/')[1];
   const k=/^[a-z0-9-]{1,36}$/.test(group)?group:'other';
   if(!series.has(d))series.set(d,new Map());
   const row=series.get(d);row.set(k,(row.get(k)||0)+Number(p.Clicks||0));
  }
  for(const d of [...series.keys()].sort().slice(-8)){
   report('Bing top page sample '+d+' '+JSON.stringify([...series.get(d)].sort((a,b)=>b[1]-a[1]).slice(0,10)));
  }
  if(!series.size)report('Bing page sample unavailable '+pages.length);
 }catch{warn('Bing page sample unavailable')}
 }catch(e){warn('Bing daily unavailable '+(/^Bing \d+$/.test(e.message)?e.message:''))}
}
const xml=await (await fetch(site+'/news-sitemap.xml',{signal:AbortSignal.timeout(18000)})).text();
const urls=new Set(Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]));
if(!urls.size)warn('新闻站点地图为空或请求异常');
const queue=await rest('trrb_search_due?order=published_at.desc&limit='+(env.GITHUB_EVENT_NAME==='push'?220:55));
const older=await rest('trrb_archive_due?order=checked_at.asc.nullsfirst,published_at.desc&limit=100');
let googleErrors=0;
async function inspect(a){
 const url=new URL(a.publication_path,site);
 if(url.origin!==site||url.search||url.hash||!/^\/[a-z0-9-]+\/[^/]+$/.test(url.pathname))return null;
 let html='',status=0,robots='';
 try{
 const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000)});
 status=res.status;robots=res.headers.get('x-robots-tag')||'';html=await res.text();
 }catch{}
 const row={article_id:a.id,checked_at:now(),http_status:status,canonical_ok:html.includes('rel="canonical" href="'+url.href+'"'),body_ok:/class="article-body"[^>]*>\s*[^\s]/.test(html)&&/<h1\b/.test(html),schema_ok:false,eligible:status===200&&!/noindex/i.test(robots)&&!/<meta name="robots" content="[^"]*noindex/i.test(html)};
 for(const [,raw] of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)){
 try{const s=JSON.parse(raw);if(s['@type']==='NewsArticle'&&s.headline&&s.datePublished&&s.dateModified&&s.author?.name&&s.image?.length&&s.mainEntityOfPage?.['@id']===url.href)row.schema_ok=true}catch{}
 }
 if(!a.stage)return row;
 Object.assign(row,{stage:a.stage,age_hours:+((Date.now()-Date.parse(a.published_at))/3600000).toFixed(2),in_news_map:urls.has(url.href),google_verdict:null,coverage:null,crawled_at:null,google_canonical_ok:null});
 if(row.eligible&&auth&&googleErrors<3){
 try{
 const r=(await gsc.urlInspection.index.inspect({requestBody:{inspectionUrl:url.href,siteUrl:property,languageCode:'zh-CN'}},{timeout:14000})).data.inspectionResult.indexStatusResult;
 row.google_verdict=r.verdict||null;row.coverage=r.coverageState||null;row.crawled_at=r.lastCrawlTime||null;row.google_canonical_ok=r.googleCanonical?r.googleCanonical===url.href:null;
 }catch(e){if(!googleErrors++)warn('URL inspection unavailable '+(e.response?.status||e.code||''))}
 }
 return row;
}
for(const [name,items] of [['trrb_search_checks',queue],['trrb_search_archive',older]]){
 const done=[];
 for(let i=0;i<items.length;i+=4){
 const batch=(await Promise.all(items.slice(i,i+4).map(inspect))).filter(Boolean);
 if(batch.length)await rest(name,batch);
 done.push(...batch);
 }
 const total=fn=>done.filter(fn).length;
 const errs=total(r=>r.http_status!==200||!r.body_ok||!r.schema_ok||!r.canonical_ok);
 report(name+' '+JSON.stringify({checked:done.length,errors:errs,notFound:total(r=>r.http_status===404),serverErrors:total(r=>r.http_status>=500),eligible:total(r=>r.eligible),inspected:total(r=>r.google_verdict),indexed:total(r=>r.google_verdict==='PASS')}));
 if(errs)warn(name+' 存在异常，查看后台明细');
}
const summary=await rest('trrb_search_summary?stage=eq.24&order=day.desc&limit=7');
for(const s of summary)if(s.ontime_inspected)report(s.day+' 约24小时收录 '+s.ontime_indexed+'/'+s.ontime_inspected);
