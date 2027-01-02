import {officialPhotoDomain,photoPages} from './news-editorial-support.mjs';
import {titleArt} from './rolling-standard.mjs';
const base='https://fwiznbpsqkfgkvyznebz.supabase.co',key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!key||process.env.SUPABASE_URL?.replace(/\/$/,'')!==base)throw Error('configuration');
async function db(path,body){
 const r=await fetch(base+'/rest/v1/'+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers:{apikey:key,authorization:'Bearer '+key,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok) throw Error('database '+r.status);
 return r.json();
}
const enabled=await db('automation_controls?select=enabled&control_key=eq.global');
if(!enabled[0]?.enabled) process.exit(0);
const lanes=new Map([['中国热门头条','hot'],['美国时政','us'],['中国政治','politics'],...['美国警情','ICE执法动态','ICE执法与警情','ICE'].map(x=>[x,'ice'])]);
const rows=await db('trrb_art_queue?'+new URLSearchParams({select:'id,title,category_name,updated_at',category_name:'in.('+[...lanes.keys()].join(',')+')',order:'published_at.desc,id',limit:'100'}));
const sources=new Map();
if(rows.length){
 const data=await db('articles?'+new URLSearchParams({select:'id,source_url,metadata',id:'in.('+rows.map(r=>r.id).join(',')+')',status:'eq.published',visibility:'eq.public',hidden_at:'is.null',archived_at:'is.null'}));
 for(const a of data)sources.set(a.id,a);
}
let saved=0,errors=0;
for(const r of rows){
 if(!r.title?.trim()||!r.updated_at||!lanes.has(r.category_name))continue;
 const lane=lanes.get(r.category_name),chars=Array.from(r.title.replace(/\s+/g,' ').trim());
 try{
 const source=sources.get(r.id);
 // The scheduled visual reviewer handles source-backed stories before
 // a fallback title card can be written. Never overwrite a user cover.
 if(!source||photoPages(source,source.metadata).some(officialPhotoDomain))continue;
 const [url]=await titleArt(chars.length>64?chars.slice(0,63).join('')+'…':chars.join(''),lane,lane==='ice'?0:1);
 if(await db('rpc/trrb_archive_art',{p_id:r.id,p_at:r.updated_at,p_url:url}))saved++;
 }catch(e){console.warn('Artwork rejected',r.id,/^database \d+$/.test(e.message)?e.message:e.name);if(++errors>=3&&!saved)break}
 if(saved%10===0)console.log({saved,errors});
}
console.log({selected:rows.length,saved,errors,skipped:rows.length-saved-errors});
if(errors)process.exitCode=1;
