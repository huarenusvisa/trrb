import {titleArt} from './rolling-standard.mjs';
const base = new URL(process.env.SUPABASE_URL);
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key || base.protocol !== 'https:' || !base.hostname.endsWith('.supabase.co')) throw Error('Invalid configuration');
const desks = new Map([['中国热门头条','hot'],['美国时政','us'],['ICE执法与警情','ice'],['中国政治','politics'],['重要新闻','archive']]);
async function articles(extra={},patch) {
  const url = new URL('/rest/v1/articles',base);
  url.search = new URLSearchParams({
    select:patch?'id':'id,category_name,title,updated_at,metadata',
    status:'eq.published',visibility:'eq.public',hidden_at:'is.null',archived_at:'is.null',
    or:'(cover_image.is.null,cover_image.eq."")',
    published_at:'gte.'+new Date(Date.now()-96*3600e3).toISOString(),
    ...extra
  });
  const r=await fetch(url,{method:patch?'PATCH':'GET',redirect:'error',headers:{apikey:key,authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},body:patch?JSON.stringify(patch):undefined,signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Cover query '+r.status+' '+String((await r.json()).code||''));
  return r.json();
}
const rows=await articles({order:'published_at.desc',limit:'200'});
let errors=0,updated=0;
for(const row of rows) {
  const lane=desks.get(row.category_name);
  if(!lane||!row.title||row.metadata?.publication_scope==='topic_only'||row.metadata?.no_cover===true) continue;
  try{
    const title=Array.from(row.title.replace(/\s+/g,' ').trim());
    const [url,alt]=await titleArt(title.length>64?title.slice(0,63).join('')+'…':title.join(''),lane,lane==='ice'?0:1);
    const result=await articles({id:'eq.'+row.id,updated_at:row.updated_at?'eq.'+row.updated_at:'is.null'},{cover_image:url,image_alt:alt});
    updated+=result.length;
  }catch(e){console.warn('Cover repair failed',row.id,String(e.message).split('\n')[0].slice(0,90));errors++}
}
console.log({updated,errors});
if(errors)process.exitCode=1;
