import { readFileSync, writeFileSync } from 'node:fs';
import {retainCourtOpinions} from './legal-circuit-retention.mjs';

const registry = JSON.parse(readFileSync('data/legal/circuit-source-registry.json','utf8'));
const UA = 'Mozilla/5.0 (compatible; TRRB-Legal-Collector/1.2; +https://trrb.net)';
const timeoutMs = 20000;
const results = [];
let previous=[];try{previous=JSON.parse(readFileSync('data/legal/circuit-opinions-latest.json','utf8')).results||[]}catch{}
let failures = 0;

function abs(base, href) { try { return new URL(String(href||'').replace(/&amp;/g,'&'), base).toString(); } catch { return ''; } }
function clean(s='') { return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&#x2F;/gi,'/').replace(/\s+/g,' ').trim(); }
function links(html, base) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = abs(base, m[1]); if (url) out.push({url,text:clean(m[2])});
  }
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
    const url=abs(base,m[1]); if(url) out.push({url,text:''});
  }
  return out;
}
function feedLinks(xml, base) {
  const decoded=xml.replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;/g,"'").replace(/&amp;/gi,'&');
  const out=[];
  for (const m of decoded.matchAll(/<link\b[^>]*>([\s\S]*?)<\/link>/gi)) { const url=abs(base,clean(m[1])); if(url) out.push({url,text:''}); }
  for (const m of decoded.matchAll(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/gi)) { const url=abs(base,m[1]); if(url) out.push({url,text:''}); }
  for (const m of decoded.matchAll(/<(?:guid|enclosure)\b[^>]*(?:url=["']([^"']+)["'])?[^>]*>([\s\S]*?)<\/(?:guid|enclosure)>/gi)) { const url=abs(base,m[1]||clean(m[2])); if(url) out.push({url,text:''}); }
  for (const m of decoded.matchAll(/https?:\/\/[^\s<>'"]+/gi)) { const url=abs(base,m[0].replace(/[),.;]+$/,'')); if(url) out.push({url,text:''}); }
  out.push(...links(decoded,base));
  return out;
}
function embeddedUrls(text,base){
  const decoded=text.replace(/&quot;/gi,'"').replace(/&#39;/g,"'").replace(/&amp;/gi,'&').replace(/\\\//g,'/');
  const out=[];
  for(const m of decoded.matchAll(/["']((?:https?:\/\/|\/)[^"'<>\s]+)["']/gi)){
    const url=abs(base,m[1]); if(url) out.push({url,text:''});
  }
  return out;
}
function ca5WindowsOpinionUrls(text){
  const out=[];
  const re=/\\opinions\\(pub|unpub)\\(\d{2})[\s\S]{0,240}?((?:\d{2}-\d+)\.\d+\.pdf)/gi;
  for(const m of text.matchAll(re)) out.push({url:`https://www.ca5.uscourts.gov/opinions/${m[1].toLowerCase()}/${m[2]}/${m[3]}`,text:m[3]});
  return out;
}
function ca6OpinionUrls(text){
  const decoded=text.replace(/&amp;/gi,'&').replace(/\\\//g,'/');
  const out=[];
  for(const m of decoded.matchAll(/(?:https?:\/\/(?:www\.)?opn\.ca6\.uscourts\.gov)?\/?opinions\.pdf\/([0-9]{2}a[0-9]{4}[pn]-06\.pdf)/gi)){
    out.push({url:`https://www.opn.ca6.uscourts.gov/opinions.pdf/${m[1]}`,text:m[1]});
  }
  return out;
}
function ca8OpinionUrls(text){
  const decoded=text.replace(/&amp;/gi,'&'); const out=[];
  for(const m of decoded.matchAll(/(?:href\s*=\s*["']([^"']*?))?((?:\d{6,7})[PUN]\.pdf)/gi)){
    const href=m[1]||m[2]; const url=abs('https://ecf.ca8.uscourts.gov/cgi-bin/TodayOpn.pl',href); if(url) out.push({url,text:m[2]});
  }
  return out;
}
async function get(url){
  const ac=new AbortController(); const t=setTimeout(()=>ac.abort(),timeoutMs);
  try{const r=await fetch(url,{redirect:'follow',headers:{'user-agent':UA,'accept':'text/html,application/xhtml+xml,application/rss+xml,application/xml,text/xml,application/pdf;q=0.9,*/*;q=0.8'},signal:ac.signal});return{ok:r.ok,status:r.status,url:r.url,type:r.headers.get('content-type')||'',text:await r.text()};}
  catch(e){return{ok:false,status:0,url,type:'',text:'',error:String(e?.message||e)}}finally{clearTimeout(t)}
}
async function ca2RecentOpinions(days=30){
  const endpoint='https://ww3.ca2.uscourts.gov/dtSearch/dtisapi6.dll';
  const end=new Date(),start=new Date(end);start.setUTCDate(start.getUTCDate()-days);
  const iso=d=>d.toISOString().slice(0,10);const startIso=iso(start),endIso=iso(end);
  const body=new URLSearchParams();
  body.append('index','*{aa12e167958cdbcaa709fa14b9161a4a} OPN');
  body.append('rctopin',String(days));body.append('StartDate',startIso);body.append('EndDate',endIso);
  body.append('request','*');body.append('searchType','allwords');body.append('cmd','search');body.append('SearchForm','%%SearchForm%%');body.append('dtsPdfWh','*');body.append('OrigSearchForm','/decisions.html');body.append('autoStopLimit','5000');body.append('pageSize','50');body.append('sort','date');body.append('fileConditions',`xfilter(date "${startIso.replace(/-/g,'/')}~~${endIso.replace(/-/g,'/')}")`);body.append('booleanConditions','');
  const ac=new AbortController();const t=setTimeout(()=>ac.abort(),timeoutMs);
  try{
    const r=await fetch(endpoint,{method:'POST',redirect:'follow',headers:{'user-agent':UA,'content-type':'application/x-www-form-urlencoded','accept':'text/html,*/*','referer':'https://ww3.ca2.uscourts.gov/decisions.html'},body,signal:ac.signal});
    const text=await r.text();if(!r.ok)return{ok:false,status:r.status,url:r.url,text,documents:[]};
    const documents=dedupe(links(text,'https://ww3.ca2.uscourts.gov/decisions.html').filter(x=>/https:\/\/ww3\.ca2\.uscourts\.gov\/decisions\/OPN\/[^?#]+\.pdf(?:$|[?#])/i.test(x.url)));
    return{ok:true,status:r.status,url:r.url,text,documents};
  }catch(e){return{ok:false,status:0,url:endpoint,text:'',documents:[],error:String(e?.message||e)}}finally{clearTimeout(t)}
}
function isOfficial(url,court){
  try{const h=new URL(url).hostname.toLowerCase(),d=court.officialDomain.toLowerCase();return h===d||h.endsWith('.'+d);}catch{return false}
}
function dedupe(xs){const seen=new Set();return xs.filter(x=>{const k=(x.url||'').replace(/&amp;/g,'&').split('#')[0];if(!k||seen.has(k))return false;seen.add(k);x.url=k;return true})}
function isOpinionDoc(court,x){
  const u=(x.url||'').replace(/&amp;/g,'&'); const t=(x.text||'');
  const bad=/rulebook|rules[_ .-]|manual|handbook|guide|form|calendar|admission|access coordinator|fee schedule|procedure|policy|instructions|CJA|mediation/i.test(u+' '+t);
  if(bad) return false;
  switch(court.id){
    case 'ca1': return /\/opnfiles\//i.test(u);
    case 'ca2': return /^https:\/\/ww3\.ca2\.uscourts\.gov\/decisions\/OPN\/[^?#]+\.pdf(?:$|[?#])/i.test(u);
    case 'ca3': return /(?:recentop|opinarch|opinions?)/i.test(u) && (/\.pdf(?:$|[?#])/i.test(u)||/\b\d{2}-\d{3,4}\b/.test(t));
    case 'ca4': return /\/opinions\//i.test(u)&&/\.pdf(?:$|[?#])/i.test(u);
    case 'ca5': return /\/opinions\/(?:pub|unpub)\/\d{2}\/.+\.pdf(?:$|[?#])/i.test(u);
    case 'ca6': return /(?:^|\.)opn\.ca6\.uscourts\.gov/i.test(new URL(u).hostname)&&/\/opinions\.pdf\/[0-9]{2}a[0-9]{4}[pn]-06\.pdf(?:$|[?#])/i.test(u);
    case 'ca7': {
      const doc=new URL(u);
      return doc.protocol==='https:' && isOfficial(u,court) &&
        /\/OpinionsWeb\/processWebInputExternal\.pl$/i.test(doc.pathname) &&
        doc.searchParams.get('Submit')==='Display' &&
        /^Y\d{4}\/D\d{2}-\d{2}\/C:\d{2}-\d{3,5}:/i.test(doc.searchParams.get('Path')||'');
    }
    case 'ca8': return /(?:^|\.)(?:media|ecf)\.ca8\.uscourts\.gov/i.test(new URL(u).hostname)&&/\d{6,7}[PUN]\.pdf(?:$|[?#])/i.test(u);
    case 'ca9': return /\/datastore\/opinions\//i.test(u)&&/\.pdf(?:$|[?#])/i.test(u);
    case 'ca10': return !/daily_decisions\.rss/i.test(u)&&/\/opinions\//i.test(u)&&(/\.pdf(?:$|[?#])/i.test(u)||/\b\d{2}-\d{3,4}\b/.test(t));
    case 'ca11': return /media\.ca11\.uscourts\.gov/i.test(u)&&!/logname\.php(?:$|\?)/i.test(u)&&(/\.pdf(?:$|[?#])/i.test(u)||/\/opinions\/(?:pub|pubnew)\//i.test(u));
    case 'cadc': return /\/opinions\/docs\//i.test(u)&&/\.pdf(?:$|[?#])/i.test(u);
    case 'cafc': return /\/opinions-orders\//i.test(u)&&(/\.OPINION\./i.test(u)||/\[OPINION\]/i.test(t));
    default:return false;
  }
}
function followable(court,x){
  const s=(x.url+' '+x.text).toLowerCase();
  return /rss|feed|opinion|decision|case|logname|recentop/.test(s)&&!(/login|privacy|contact|rules|guide|manual/.test(s));
}
async function alternateSource(court){
  const urls={
    ca6:['https://www.opn.ca6.uscourts.gov/opinions/opinions.php?todo=today/1000','https://www.ca6.uscourts.gov/opinions/'],
    ca7:['https://media.ca7.uscourts.gov/cgi-bin/OpinionsWeb/processWebInputExternal.pl?Case=any&OpsOnly=no&Submit=Submit&Time=week'],
    ca8:['https://ecf.ca8.uscourts.gov/cgi-bin/TodayOpn.pl','https://www.ca8.uscourts.gov/opinions']
  }[court.id]||[];
  for(const url of urls){const r=await get(url);if(r.ok)return r;}return null;
}

for(const court of registry.courts){
  console.log(`\n=== ${court.id} ${court.name} ===`);
  let source=await get(court.sourceUrl);
  if(!source.ok&&['ca6','ca7','ca8'].includes(court.id)){const alt=await alternateSource(court);if(alt)source=alt;}
  const row={courtId:court.id,courtName:court.name,sourceUrl:court.sourceUrl,sourceStatus:source.status,sourceFinalUrl:source.url,documents:[],notes:[]};
  if(!source.ok){failures++;row.notes.push(`official source unavailable status=${source.status}${source.error?` error=${source.error}`:''}`);results.push(row);console.log('FAIL official source unavailable',source.status);continue;}

  let docs=[];
  if(court.id==='ca2'){
    const search=await ca2RecentOpinions(30);
    row.notes.push(`official dtSearch recent-opinion endpoint: ${search.url}`);
    if(search.ok){docs=search.documents.filter(x=>isOpinionDoc(court,x));row.sourceStatus=search.status;}
  } else {
    let candidates=dedupe([...links(source.text,source.url),...feedLinks(source.text,source.url),...embeddedUrls(source.text,source.url)]).filter(x=>isOfficial(x.url,court));
    if(court.id==='ca5') candidates.push(...ca5WindowsOpinionUrls(source.text));
    if(court.id==='ca6') candidates.push(...ca6OpinionUrls(source.text));
    if(court.id==='ca8') candidates.push(...ca8OpinionUrls(source.text));
    candidates=dedupe(candidates).filter(x=>isOfficial(x.url,court));
    docs=dedupe(candidates.filter(x=>isOpinionDoc(court,x)));

    const follow=dedupe(candidates.filter(x=>followable(court,x)&&!isOpinionDoc(court,x)&&(court.id!=='ca7'||!x.url.includes('processWebInputExternal.pl')))).slice(0,35);
    for(const x of follow){
      if(docs.length>=50) break;
      const r=await get(x.url); if(!r.ok) continue;
      if(/application\/pdf/i.test(r.type)){const candidate={url:r.url,text:x.text};if(isOpinionDoc(court,candidate))docs.push(candidate);continue;}
      let nested=dedupe([...links(r.text,r.url),...feedLinks(r.text,r.url),...embeddedUrls(r.text,r.url)]).filter(y=>isOfficial(y.url,court));
      if(court.id==='ca5') nested.push(...ca5WindowsOpinionUrls(r.text));
      if(court.id==='ca6') nested.push(...ca6OpinionUrls(r.text));
      if(court.id==='ca8') nested.push(...ca8OpinionUrls(r.text));
      docs.push(...nested.filter(y=>isOpinionDoc(court,y)));
      docs=dedupe(docs);
    }

    if(docs.length===0&&['ca6','ca7','ca8'].includes(court.id)){
      const alt=await alternateSource(court);
      if(alt){
        let nested=dedupe([...links(alt.text,alt.url),...feedLinks(alt.text,alt.url),...embeddedUrls(alt.text,alt.url)]).filter(y=>isOfficial(y.url,court));
        if(court.id==='ca6')nested.push(...ca6OpinionUrls(alt.text));
        if(court.id==='ca8')nested.push(...ca8OpinionUrls(alt.text));
        docs=dedupe(nested.filter(y=>isOpinionDoc(court,y)));
        row.notes.push(`official alternate source used: ${alt.url}`);
      }
    }
  }

  const retained=(previous.find(r=>r.courtId===court.id)?.documents||[]).map(d=>({url:d.url,text:d.title||''}));
  row.documents=retainCourtOpinions(dedupe(docs),retained.filter(x=>isOfficial(x.url,court)&&isOpinionDoc(court,x))).map(x=>({url:x.url,title:x.text||null}));
  const suspicious=row.documents.filter(d=>/rulebook|rules|manual|handbook|guide|form|calendar|admission|fee schedule|procedure|policy|instructions|mediation/i.test((d.url||'')+' '+(d.title||'')));
  if(docs.length===0||suspicious.length>0){failures++;row.notes.push(docs.length===0?'no opinion document discovered from official source':`non-opinion documents leaked=${suspicious.length}`);console.log(`FAIL opinion-only validation documents=${row.documents.length} suspicious=${suspicious.length}`);}
  else console.log(`PASS official opinion documents=${row.documents.length}`);
  results.push(row);
}

const summary={generatedAt:new Date().toISOString(),scope:registry.scope,courts:results.length,covered:results.filter(r=>r.documents.length>0).length,failures,results};
writeFileSync('data/legal/circuit-opinions-latest.json',JSON.stringify(summary,null,2)+'\n');
writeFileSync('round15-node2-circuit-opinion-audit.json',JSON.stringify(summary,null,2)+'\n');
console.log(`\nROUND15 NODE2 audit: courts=${summary.courts}; covered=${summary.covered}; failures=${failures}`);
if(failures===0&&summary.courts===13&&summary.covered===13)console.log('ROUND15 NODE2 PASS: 13 federal appellate courts official opinion-only collection verified');
else{console.log('ROUND15 NODE2 FAIL: court-specific official opinion collection gaps remain');process.exitCode=1;}
