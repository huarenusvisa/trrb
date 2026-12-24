import { saveInventory, persistInventory } from './content-inventory.mjs';
import fs from 'node:fs/promises';
import process from 'node:process';
import { google } from 'googleapis';
import { collectGoogleSearchPerformance } from './google-search-performance.mjs';
import { canonicalHref, hasNoindex, livePageBlockingIssues } from './seo-live-page-policy.mjs';

const SITE_ORIGIN=(process.env.SITE_ORIGIN||'https://trrb.net').replace(/\/$/,'');
const GSC_SITE_URL=process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL||'sc-domain:trrb.net';
const GSC_JSON=process.env.GOOGLE_SEARCH_CONSOLE_SERVICE_ACCOUNT_JSON||'';
const BING_KEY=process.env.BING_WEBMASTER_API_KEY||'';
const WRITE_MODE=/^(1|true|yes)$/i.test(process.env.SEO_WRITE_MODE||'false');
const REQUIRE_GOOGLE=/^(1|true|yes)$/i.test(process.env.SEO_REQUIRE_GOOGLE||'false');
const REQUIRE_BING=/^(1|true|yes)$/i.test(process.env.SEO_REQUIRE_BING||'false');
const LIVE_AUDIT_LIMIT=Math.max(10,Math.min(500,Number(process.env.SEO_LIVE_AUDIT_LIMIT||120)));
const CANONICAL_HOST=new URL(SITE_ORIGIN).hostname;
const PRIORITY_PAGES=[
  {key:'immigrate',url:`${SITE_ORIGIN}/immigrate/`,canonical:`${SITE_ORIGIN}/immigrate/`},
  {key:'immigrate-study',url:`${SITE_ORIGIN}/immigrate/center?path=study`,canonical:`${SITE_ORIGIN}/immigrate/center?path=study`},
  {key:'community',url:`${SITE_ORIGIN}/community/`,canonical:`${SITE_ORIGIN}/community/`}
];
const report={generatedAt:new Date().toISOString(),site:SITE_ORIGIN,writeMode:WRITE_MODE,priorityOrder:PRIORITY_PAGES.map(x=>x.url),google:{configured:false},bing:{configured:false},local:{},warnings:[],failures:[]};

async function fetchText(url){const r=await fetch(url,{headers:{'user-agent':'TRRB-SEO-Ops/3.0','cache-control':'no-cache'}});return{status:r.status,url:r.url,text:await r.text(),headers:Object.fromEntries(r.headers.entries())};}
function locs(xml){return[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].replace(/&amp;/g,'&').trim());}
let sitemapSnapshot;
async function sitemapUrls(){
 if(!sitemapSnapshot)sitemapSnapshot=loadSitemap().catch(e=>{sitemapSnapshot=null;throw e});
 return sitemapSnapshot;
}
async function loadSitemap(root=`${SITE_ORIGIN}/sitemap.xml`){
  const queue=[root],seen=new Set(),urls=new Set();
  while(queue.length&&seen.size<30){
    const current=queue.shift();if(seen.has(current))continue;seen.add(current);
    const response=await fetchText(`${current}${current.includes('?')?'&':'?'}seoops_tree=${Date.now()}`);
    if(response.status!==200)throw new Error(`sitemap ${current} HTTP ${response.status}`);
    for(const value of locs(response.text)){
      if(/\/sitemap-[^/?]+\.xml(?:$|\?)/i.test(value)){if(!seen.has(value))queue.push(value);}
      else if(value.startsWith(`${SITE_ORIGIN}/`))urls.add(value);
    }
  }
  return [...urls];
}
function cleanText(value){return String(value||'').replace(/<[^>]+>/g,' ').replace(/&(?:nbsp|amp|quot|#39);/gi,' ').replace(/\s+/g,' ').trim();}
function tagText(html,tag){const m=String(html||'').match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`,'i'));return cleanText(m?.[1]||'');}
function metaDescription(html){const tags=String(html||'').match(/<meta\b[^>]*>/gi)||[];for(const tag of tags){if(!/\bname\s*=\s*["']description["']/i.test(tag))continue;const m=tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i);if(m)return cleanText(m[1]);}return'';}
async function mapLimit(items,limit,fn){const out=new Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{while(true){const i=next++;if(i>=items.length)return;out[i]=await fn(items[i],i);}}));return out;}
function unique(items){return[...new Set(items.filter(Boolean))];}
function isDeprecatedFeed(raw){try{const u=new URL(raw);const host=u.hostname.toLowerCase();return(host===`www.${CANONICAL_HOST}`)||(host===CANONICAL_HOST&&u.protocol!=='https:');}catch{return false;}}
const CANONICAL_FEEDS=[`${SITE_ORIGIN}/sitemap.xml`,`${SITE_ORIGIN}/news-sitemap.xml`,`${SITE_ORIGIN}/sitemap-legal.xml`];
function feedKey(raw){try{const u=new URL(raw);const path=u.pathname.replace(/\/+$/,'')||'/';return `${u.protocol}//${u.hostname.toLowerCase()}${path}`;}catch{return '';}}
const CANONICAL_FEED_KEYS=new Set(CANONICAL_FEEDS.map(feedKey));
function isUnwantedFeed(raw){const key=feedKey(raw);return !!key&&(isDeprecatedFeed(raw)||(key.startsWith(`https://${CANONICAL_HOST}`)&&!CANONICAL_FEED_KEYS.has(key)));}

async function redirectChain(start){
  const chain=[];let current=start;
  for(let i=0;i<5;i++){
    try{
      const r=await fetch(current,{redirect:'manual',headers:{'user-agent':'TRRB-SEO-Ops/3.0','cache-control':'no-cache'}});
      const location=r.headers.get('location')||'';
      chain.push({url:current,status:r.status,location});
      if(r.status>=300&&r.status<400&&location){current=new URL(location,current).href;continue;}
      return{start,chain,finalUrl:current,finalStatus:r.status};
    }catch(e){return{start,chain,finalUrl:current,finalStatus:0,error:e.message};}
  }
  return{start,chain,finalUrl:current,finalStatus:0,error:'redirect chain exceeded 5 hops'};
}

async function hostCanonicalAudit(){
  const variants=[`http://${CANONICAL_HOST}/`,`http://www.${CANONICAL_HOST}/`,`https://www.${CANONICAL_HOST}/`];
  report.local.hostCanonical=[];
  for(const url of variants){
    const row=await redirectChain(url);report.local.hostCanonical.push(row);
    if(row.finalUrl!==`${SITE_ORIGIN}/`||row.finalStatus!==200)report.failures.push(`Host canonical redirect broken: ${url} -> ${row.finalUrl} HTTP ${row.finalStatus}`);
    else if(row.chain.length>2)report.warnings.push(`Host redirect chain is longer than one redirect: ${url} (${row.chain.length-1} redirects)`);
  }
}

async function priorityPageAudit(){
  let allSitemapUrls=[];try{allSitemapUrls=await sitemapUrls();}catch(error){report.failures.push(`Priority audit ${error.message}`);report.local.priorityPages=[];return[];}
  const sitemapUrlSet=new Set(allSitemapUrls);
  const rows=[];const passing=[];
  for(const entry of PRIORITY_PAGES){
    try{
      const r=await fetchText(`${entry.url}${entry.url.includes('?')?'&':'?'}seo_priority=${Date.now()}`);
      const canonical=canonicalHref(r.text);const title=tagText(r.text,'title');const h1=tagText(r.text,'h1');const description=metaDescription(r.text);const noindex=hasNoindex(r.text,r.headers);
      const issues=[];
      if(r.status!==200)issues.push(`HTTP ${r.status}`);
      if(noindex)issues.push('noindex');
      if(canonical!==entry.canonical)issues.push(`canonical mismatch: ${canonical||'missing'}`);
      if(!sitemapUrlSet.has(entry.url))issues.push('missing from sitemap');
      if(!title)report.warnings.push(`Priority page title missing: ${entry.url}`);
      if(!h1)report.warnings.push(`Priority page H1 missing: ${entry.url}`);
      if(description.length<30)report.warnings.push(`Priority page description missing/short: ${entry.url}`);
      const row={key:entry.key,url:entry.url,status:r.status,finalUrl:r.url,canonical,title,h1,descriptionLength:description.length,noindex,inSitemap:sitemapUrlSet.has(entry.url),issues};rows.push(row);
      if(issues.length)for(const issue of issues)report.failures.push(`Priority page ${entry.key}: ${issue}`);else passing.push(entry.url);
    }catch(e){rows.push({key:entry.key,url:entry.url,status:0,issues:[e.message]});report.failures.push(`Priority page ${entry.key}: ${e.message}`);}
  }
  report.local.priorityPages=rows;return passing;
}

async function livePageAudit(){
  const urls=(await sitemapUrls()).slice(0,LIVE_AUDIT_LIMIT);
  const pages=await mapLimit(urls,3,async url=>{
    try{
      let r=await fetchText(url);
      if(r.status===403||r.status===429){await new Promise(resolve=>setTimeout(resolve,1200));r=await fetchText(url);}
      await new Promise(resolve=>setTimeout(resolve,180));
      const title=tagText(r.text,'title');const description=metaDescription(r.text);const h1=tagText(r.text,'h1');
      const canonical=canonicalHref(r.text);const noindex=hasNoindex(r.text,r.headers);
      const images=r.text.match(/<img\b[^>]*>/gi)||[];const missingAlt=images.filter(tag=>!/(?:^|\s)alt\s*=\s*["'][^"']*["']/i.test(tag)).length;
      const issues=livePageBlockingIssues({url,status:r.status,title,description,h1,missingAlt,canonical,noindex});
      return{url,status:r.status,title,description,h1,missingAlt,canonical,noindex,issues};
    }catch(e){return{url,status:0,title:'',description:'',h1:'',missingAlt:0,issues:[e.message]};}
  });
  const seenTitles=new Map(),seenDescriptions=new Map();
  for(const page of pages){
    if(page.status===200&&page.title){const prev=seenTitles.get(page.title);if(prev){page.issues.push('duplicate title');prev.issues.push('duplicate title');}else seenTitles.set(page.title,page);}
    if(page.status===200&&page.description){const prev=seenDescriptions.get(page.description);if(prev){page.issues.push('duplicate description');prev.issues.push('duplicate description');}else seenDescriptions.set(page.description,page);}
  }
  const bad=pages.filter(page=>page.issues.length);
  report.local.livePages={sampled:pages.length,passed:pages.length-bad.length,failed:bad.length,issues:bad.slice(0,100).map(({url,status,issues})=>({url,status,issues}))};
  if(bad.length)report.failures.push(`Live indexable page SEO audit failed: ${bad.length}/${pages.length}`);
  return pages.filter(page=>!page.issues.length).map(page=>page.url);
}

async function localAudit(){
  for(const p of ['/robots.txt','/sitemap.xml','/news-sitemap.xml','/sitemap-legal.xml']){
    try{const r=await fetchText(`${SITE_ORIGIN}${p}?seoops=${Date.now()}`);report.local[p]={status:r.status,bytes:r.text.length};if(r.status!==200)report.failures.push(`${p} HTTP ${r.status}`)}catch(e){report.failures.push(`${p} ${e.message}`)}
  }
  await hostCanonicalAudit();
  const priority=await priorityPageAudit();
  try{const general=await livePageAudit();report.local.submissionCandidates=unique([...priority,...general]);}catch(e){report.failures.push(`Live page audit: ${e.message}`);report.local.submissionCandidates=priority;}
}

// Rotate one sample per UTC date. Retain a recent-news slice and include older URLs across sections.
function articleSampleForDay(urls,day=Math.floor(Date.now()/86400000)){
 const groups=new Map(),chosen=new Set();
 for(const url of unique(urls)){
   if(!url.startsWith(SITE_ORIGIN+'/'))continue;
   const [section,slug,...rest]=url.slice(SITE_ORIGIN.length+1).split('/');
   if(!slug || rest.length || /[?#]/.test(slug) || !/^(hot-headlines|china-politics|ice|iceandpolice|us-politics|trump|news|important-news|immigration)$/.test(section))continue;
   if(!groups.has(section))groups.set(section,[]);
   groups.get(section).push(url);
 }
 for(const [section,rows] of groups){
   const recent=section==='hot-headlines'?50:section==='china-politics'?20:5;
   for(const url of rows.slice(0,recent))chosen.add(url);
 }
 for(let i=0;i<urls.length&&chosen.size<500;i++){
   let active=false;
   for(const rows of groups.values()){
     if(i>=rows.length)continue;
     active=true;
     chosen.add(rows[(day*71+i)%rows.length]);
     if(chosen.size===500)break;
   }
   if(!active)break;
 }
 return [...chosen];
}
async function inspectDesk(searchconsole){
 const date=report.generatedAt.slice(0,10);
 const base=process.env.SUPABASE_URL?.replace(/\/+$/,'');
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const articles=articleSampleForDay(await sitemapUrls());
 const urls=unique([...PRIORITY_PAGES.map(p=>p.url),SITE_ORIGIN+'/',SITE_ORIGIN+'/china-politics',SITE_ORIGIN+'/hot-headlines',...articles]);
 const headers={apikey:secret,Authorization:'Bearer '+secret};
 let prior=[];
 if(base&&secret)try{
   const r=await fetch(base+'/rest/v1/seo_content_inventory_runs?is_complete=eq.true&select=id,summary&order=created_at.desc&limit=1',{headers,signal:AbortSignal.timeout(12000)});
   const last=r.ok?(await r.json())[0]:null;
   if(last?.summary?.googleSample?.date===date&&last.summary.googleSample.returned>=articles.length*.95){
     const cached=await fetch(base+'/rest/v1/seo_content_inventory_items?run_id=eq.'+last.id+'&select=check:payload->google->inspection&payload->google->>status=eq.inspection-returned&limit=500',{headers,signal:AbortSignal.timeout(15000)});
     if(cached.ok)prior=(await cached.json()).map(x=>x.check).filter(x=>x?.url&&!x.error);
   }
 }catch{report.warnings.push('Inspection reuse unavailable');}
 const hits=new Map(prior.map(x=>[x.url,x]));
 let stopped=false;
 const articleSet=new Set(articles);
 report.google.urlInspection=await mapLimit(urls,4,async url=>{
   if(hits.has(url))return hits.get(url);
   if(stopped)return {url,error:'Inspection paused after quota or auth error'};
   const priority=!articleSet.has(url);
   try{
     await new Promise(resolve=>setTimeout(resolve,480));
     const x=await searchconsole.urlInspection.index.inspect({requestBody:{inspectionUrl:url,siteUrl:GSC_SITE_URL,languageCode:'zh-CN'}},{timeout:16000,retry:false});
     const s=x.data.inspectionResult?.indexStatusResult;
     if(!s)return {url,priority,error:'No index status returned'};
     return {url,priority,verdict:s.verdict,coverageState:s.coverageState,indexingState:s.indexingState,lastCrawlTime:s.lastCrawlTime,pageFetchState:s.pageFetchState,googleCanonical:s.googleCanonical,userCanonical:s.userCanonical};
   }catch(e){
     if([401,403,429].includes(Number(e.response?.status||e.code)))stopped=true;
     return {url,priority,error:e.message};
   }
 });
 const rows=report.google.urlInspection.filter(x=>articleSet.has(x.url));
 const counts={};
 for(const r of rows){const key=r.error?'error':r.coverageState||'unknown';counts[key]=(counts[key]||0)+1;}
 report.google.sample={date,requested:rows.length,returned:rows.filter(r=>!r.error).length,reused:rows.filter(r=>hits.has(r.url)).length,pass:rows.filter(r=>r.verdict==='PASS').length,counts};
 console.log('Google article inspection',JSON.stringify(report.google.sample));
 if(!rows.length||rows.some(r=>r.error))report.warnings.push('Article inspection incomplete; unknown is not unindexed');
}

async function googleOps(){
  if(!GSC_JSON){report.google.reason='missing GOOGLE_SEARCH_CONSOLE_SERVICE_ACCOUNT_JSON';return;}
  let creds;try{creds=JSON.parse(GSC_JSON);report.google.serviceAccountEmail=creds.client_email||null;}catch{report.failures.push('Google service account JSON is invalid');return;}
  const auth=new google.auth.GoogleAuth({credentials:creds,scopes:[WRITE_MODE?'https://www.googleapis.com/auth/webmasters':'https://www.googleapis.com/auth/webmasters.readonly']});
  const webmasters=google.webmasters({version:'v3',auth});
  const searchconsole=google.searchconsole({version:'v1',auth});
  report.google.configured=true;report.google.siteUrl=GSC_SITE_URL;
  try{
    const site=await webmasters.sites.get({siteUrl:GSC_SITE_URL});
    report.google.permissionLevel=site.data.permissionLevel||null;
    const smBefore=await webmasters.sitemaps.list({siteUrl:GSC_SITE_URL});
    report.google.sitemapsBefore=(smBefore.data.sitemap||[]).map(x=>({path:x.path,lastSubmitted:x.lastSubmitted,lastDownloaded:x.lastDownloaded,isPending:x.isPending,warnings:x.warnings,errors:x.errors}));
    report.google.deprecatedSitemaps=report.google.sitemapsBefore.filter(x=>isUnwantedFeed(x.path)).map(x=>x.path);
    report.google.deprecatedSitemapsRemoved=[];
    if(WRITE_MODE){
      for(const feed of report.google.deprecatedSitemaps){
        try{await webmasters.sitemaps.delete({siteUrl:GSC_SITE_URL,feedpath:feed});report.google.deprecatedSitemapsRemoved.push(feed);}
        catch(e){report.warnings.push(`Google old sitemap cleanup failed for ${feed}: ${e.message}`);}
      }
      const existingFeeds=new Set(report.google.sitemapsBefore.map(x=>x.path));
      for(const feed of CANONICAL_FEEDS)await webmasters.sitemaps.submit({siteUrl:GSC_SITE_URL,feedpath:feed});
      report.google.sitemapsSubmitted=CANONICAL_FEEDS;
      report.google.sitemapsAlreadyKnown=CANONICAL_FEEDS.filter(feed=>existingFeeds.has(feed));
    }
    const smAfter=await webmasters.sitemaps.list({siteUrl:GSC_SITE_URL});
    report.google.sitemaps=(smAfter.data.sitemap||[]).map(x=>({path:x.path,lastSubmitted:x.lastSubmitted,lastDownloaded:x.lastDownloaded,isPending:x.isPending,warnings:x.warnings,errors:x.errors}));
    report.google.performance28d=await collectGoogleSearchPerformance({query:params=>webmasters.searchanalytics.query(params),siteUrl:GSC_SITE_URL});
    report.warnings.push(...report.google.performance28d.warnings.map(message=>`Google performance: ${message}`));
    // Keep the historical field for readers of existing reports; it always covered 28 days, despite its name.
    if(report.google.performance28d.current){const {clicks,impressions}=report.google.performance28d.current;report.google.performance30d={clicks,impressions};}
    report.google.performance30dMetadata={deprecated:true,actualDays:28,replacement:'google.performance28d',windows:report.google.performance28d.windows};
    await inspectDesk(searchconsole);
  }catch(e){report.failures.push(`Google Search Console: ${e.message}`);}
}

async function bingCall(method,{body=null,query={}}={}){
  const url=new URL(`https://ssl.bing.com/webmaster/api.svc/json/${method}`);
  url.searchParams.set('apikey',BING_KEY);for(const [key,value] of Object.entries(query)){if(value!==undefined&&value!==null)url.searchParams.set(key,String(value));}
  const init=body?{method:'POST',headers:{'content-type':'application/json; charset=utf-8'},body:JSON.stringify(body)}:{};
  const r=await fetch(url,init);const text=await r.text();if(!r.ok)throw new Error(`${method} HTTP ${r.status}: ${text.slice(0,180)}`);try{return JSON.parse(text)}catch{return{text}};
}
async function bingOps(){
  if(!BING_KEY){report.bing.reason='missing BING_WEBMASTER_API_KEY';return;}
  report.bing.configured=true;
  try{
    const sites=await bingCall('GetUserSites');report.bing.sites=sites?.d||sites;
    try{
      const feedsRaw=await bingCall('GetFeeds',{query:{siteUrl:SITE_ORIGIN}});const feeds=feedsRaw?.d||feedsRaw||[];
      report.bing.feeds=feeds;report.bing.deprecatedFeeds=Array.isArray(feeds)?feeds.map(x=>x?.Url||x?.url||'').filter(isUnwantedFeed):[];report.bing.deprecatedFeedsRemoved=[];
      if(WRITE_MODE){for(const feedUrl of report.bing.deprecatedFeeds){try{await bingCall('RemoveFeed',{body:{siteUrl:SITE_ORIGIN,feedUrl}});report.bing.deprecatedFeedsRemoved.push(feedUrl);}catch(e){report.warnings.push(`Bing old sitemap cleanup failed for ${feedUrl}: ${e.message}`);}}}
    }catch(e){report.warnings.push(`Bing feed inventory unavailable: ${e.message}`);}
    const crawl=await bingCall('GetCrawlIssues',{query:{siteUrl:SITE_ORIGIN}});
    const crawlIssues=crawl?.d||crawl||[];report.bing.crawlIssues={count:Array.isArray(crawlIssues)?crawlIssues.length:null,items:Array.isArray(crawlIssues)?crawlIssues.slice(0,200):crawlIssues};
    const quotaRaw=await bingCall('GetUrlSubmissionQuota',{query:{siteUrl:SITE_ORIGIN}});
    const quota=quotaRaw?.d||quotaRaw||{};report.bing.urlSubmissionQuota=quota;
    if(WRITE_MODE){
      const existingFeeds=new Set((Array.isArray(report.bing.feeds)?report.bing.feeds:[]).map(x=>x?.Url||x?.url||''));
      const missingFeeds=CANONICAL_FEEDS.filter(feed=>!existingFeeds.has(feed));
      for(const feedUrl of CANONICAL_FEEDS)await bingCall('SubmitFeed',{body:{siteUrl:SITE_ORIGIN,feedUrl}});
      report.bing.sitemapsSubmitted=CANONICAL_FEEDS;
      report.bing.sitemapsAlreadyKnown=CANONICAL_FEEDS.filter(feed=>!missingFeeds.includes(feed));
      const dailyRaw=quota?.DailyQuota??quota?.dailyQuota;const daily=Number(dailyRaw);
      const maxBatch=Number.isFinite(daily)?Math.max(0,Math.min(500,daily)):100;
      const candidates=(report.local.submissionCandidates||[]).slice(0,maxBatch);
      if(candidates.length){await bingCall('SubmitUrlBatch',{body:{siteUrl:SITE_ORIGIN,urlList:candidates}});report.bing.urlBatchSubmitted=candidates.length;report.bing.priorityUrlsSubmitted=PRIORITY_PAGES.map(x=>x.url).filter(url=>candidates.includes(url));}
      else report.warnings.push('Bing URL batch skipped: no quota or no live-audit-passing URLs');
    }
  }catch(e){report.failures.push(`Bing Webmaster: ${e.message}`);}
}
await localAudit();await googleOps();await bingOps();
try {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/,'');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new Error('Full inventory database credentials missing');
  const headers = {apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'};
  const rest = async (table,params) => {const u=new URL(`${base}/rest/v1/${table}`);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));const r=await fetch(u,{headers,signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`Inventory read HTTP ${r.status}`);return r.json();};
  const request = async (method,table,params={},body) => {
    const u=new URL(`${base}/rest/v1/${table}`);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
    for(let attempt=0;;attempt++) {
      const r=await fetch(u,{method,headers:{...headers,Prefer:'resolution=merge-duplicates,return=minimal'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
      if(r.ok)return method==='GET'?r.json():null;
      const detail=await r.json().catch(()=>({}));
      if([429,500,502,503,504].includes(r.status)&&attempt<2){await new Promise(resolve=>setTimeout(resolve,500*2**attempt));continue;}
      throw new Error(`Inventory ${method} ${table} HTTP ${r.status}: ${String(detail.code||'')} ${String(detail.message||'').slice(0,250)}`);
    }
  };
  const persist = row => persistInventory({...row,summary:{...row.summary,googleSample:report.google.sample,googleSite28d:report.google.performance28d?.current,googlePrevious28d:report.google.performance28d?.previous,liveAudit:report.local.livePages}},request,{onCleanupWarning:message=>report.warnings.push(message)});
  const retired = (await fs.readFile('retired-indexnow-urls.txt','utf8').catch(()=>'' )).split(/\r?\n/).filter(x=>/^https?:/.test(x));
  report.local.inventorySitemapUrls = await sitemapUrls();
  try {
    const response=await fetch(`${SITE_ORIGIN}/seo/sitemap-exclusions.json`,{signal:AbortSignal.timeout(15000),cache:'no-store'});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    report.local.inventorySitemapExclusions=await response.json();
  } catch(error) {report.warnings.push(`Sitemap exclusions unavailable; unresolved URLs remain review tasks: ${error.message}`);}
  report.inventory = await saveInventory(report,{rest,persist,retired});
  delete report.local.inventorySitemapUrls;
  delete report.local.inventorySitemapExclusions;
} catch(error) {report.failures.push(`Full content inventory: ${error.message}`);}

if(!report.google.configured){
  const message='Google Search Console account API not authorized yet';
  (REQUIRE_GOOGLE?report.failures:report.warnings).push(message);
}
if(!report.bing.configured){const message='Bing Webmaster account API not authorized yet';(REQUIRE_BING?report.failures:report.warnings).push(message);}
await fs.writeFile('seo-search-engine-ops-report.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({site:report.site,writeMode:report.writeMode,priorityOrder:report.priorityOrder,inventory:report.inventory,googleConfigured:report.google.configured,bingConfigured:report.bing.configured,livePageAudit:report.local.livePages,googleDeprecatedRemoved:report.google.deprecatedSitemapsRemoved||[],bingDeprecatedRemoved:report.bing.deprecatedFeedsRemoved||[],warnings:report.warnings,failures:report.failures},null,2));
if(report.failures.length)process.exitCode=1;
