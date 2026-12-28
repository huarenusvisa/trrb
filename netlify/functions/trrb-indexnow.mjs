import {createHash} from 'node:crypto';
import admin from './_shared/supabase-admin.js';
import news from '../shared/indexnow-news.mjs';
import legal from '../shared/indexnow-legal.mjs';

// Only a scheduled production function. The broader SEO and editorial jobs stay independent.
export const config = {schedule:'*/5 * * * *'};
const host='trrb.net', origin='https://'+host;
const key='9d4f7b8c6a2e41d39b7c5e8f1a6d3c20'; // Site's published IndexNow ownership proof
const keyLocation=origin+'/'+key+'.txt';
const digest=value=>createHash('sha256').update(value).digest('hex').slice(0,32);
const table='trrb_indexnow_delivery';

export function changedPages(xml, history, published=[...news,...legal]) {
  if(!/<urlset\b/.test(xml) || !xml.includes('</urlset>')) throw Error('Invalid live sitemap');
  const all=new Map();
  function add(raw,rev,live=false) {
    const url=new URL(raw);
    if(url.origin!==origin || url.username || url.password || url.hash ||
      !(/^\/[a-z0-9-]+\/[^/]+$/.test(url.pathname) && !url.search ||
      /^\/legal\/detail\.html\?id=[a-z0-9-]+$/i.test(url.pathname+url.search) ||
      /^\/legal\/(?:records\/\d+\/)?$/.test(url.pathname+url.search))) return;
    if(live && all.has(url.href)) return;
    all.set(url.href,rev);
  }
  for(const [url,rev] of published) add(url,rev);
  for(const block of xml.match(/<url>[\s\S]*?<\/url>/g)||[]){
    const raw=block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.replaceAll('&amp;','&');
    if(raw) add(raw,'live-'+digest(block),true);
  }
  const next={}, urls=[],counts={legal:0,news:0,directory:0};
  for(const [url,revision] of all) {
    const id=digest(url);
    const previous=history[id];
    // A live notification followed by its first static snapshot is a single event.
    if((!previous || previous!==revision && !previous.startsWith('live-')) && urls.length<9500){
      urls.push(url);
      counts[url.includes('/legal/detail.html?')?'legal':url.includes('/legal/')?'directory':'news']++;
    }else if(!previous || (previous!==revision && !previous.startsWith('live-'))){
      if(previous)next[id]=previous;
      continue;
    }
    next[id]=revision;
  }
  if(!history.home) urls.push(origin+'/',origin+'/archive/news/');
  next.home='1';
  return {next,urls,counts};
}

export async function runIndexNow(rest=admin.rest,send=fetch,published) {
  const controls=await rest('automation_controls',{query:{select:'control_key,enabled',control_key:'in.(global,seo_indexnow)'},timeoutMs:4500});
  if(!['global','seo_indexnow'].every(key=>controls.some(c=>c.control_key===key && c.enabled===true))) return 'paused';
  const now=new Date().toISOString(),lease=new Date(Date.now()+120000).toISOString();
  const locked=await rest(table,{method:'PATCH',query:{host:'eq.'+host,lease_until:'lt.'+now,select:'delivered'},
    body:{lease_until:lease},prefer:'return=representation',timeoutMs:4500});
  if(!locked.length)return 'busy';
  const save=body=>rest(table,{method:'PATCH',query:{host:'eq.'+host,lease_until:'eq.'+lease},
    body:{...body,checked_at:new Date().toISOString(),lease_until:now},prefer:'return=minimal',timeoutMs:4500});
  const request=(url,opts={})=>send(url,{redirect:'error',signal:AbortSignal.timeout(8000),...opts});
  let code=null;
  try {
    const feed=await request(origin+'/news-sitemap.xml');
    if(!feed.ok)throw Error('News sitemap HTTP '+feed.status);
    const {next,urls,counts}=changedPages(await feed.text(),locked[0].delivered,published);
    if(!urls.length){await save({delivered:next,outcome:'no_changes'});return 'no_changes'}
    const proof=await request(keyLocation);
    if(!proof.ok || (await proof.text()).trim()!==key)throw Error('IndexNow ownership check failed');
    const res=await request('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},
      body:JSON.stringify({host,key,keyLocation,urlList:urls})});
    code=res.status;
    if(![200,202].includes(code))throw Error('IndexNow HTTP '+code);
    await save({delivered:next,outcome:'submitted',last_success:now,submitted:urls.length,response_status:code,breakdown:counts});
    console.log('IndexNow',code,urls.length,counts);
    return 'submitted';
  }catch(err){
    await save({outcome:'failed',response_status:code}).catch(()=>{});
    throw err;
  }
}
export default async () => {
  await runIndexNow();
  return new Response(null,{status:204});
};
