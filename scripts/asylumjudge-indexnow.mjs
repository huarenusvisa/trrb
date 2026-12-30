import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { registry } from './asylumjudge-permalinks.mjs';

const root='.netlify/asylumjudge-bundle/public';
const host='asylumjudge.com', origin='https://'+host;
const hash=s=>createHash('sha256').update(s).digest('hex');
const file='asylumjudge-indexnow.json';
const state='.aj-indexnow/accepted.json';
const maps=['judges','courts','nationalities','static'].map(k=>'sitemap-'+k+'.xml');
const locations=xml=>Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]);
const valid=u=>u.startsWith(origin+'/') && new URL(u).origin===origin && new URL(u).href===u && !/[?#]/.test(u);
const languages=['','en/','es/','fr/','pt-br/','hi/','zh-hant/','ru/','ar/','tr/'];
const redirects=()=>Object.entries(registry).flatMap(([name,[, ...prior]])=>prior.flatMap(id=>
  languages.map(lang=>origin+'/'+lang+'judges/'+name+'--'+id+'/')));
function build() {
  const pages={};
  for (const map of maps) {
    for(const url of locations(readFileSync(join(root,map),'utf8'))) {
      assert(valid(url) && !pages[url],url);
      const html=readFileSync(join(root,new URL(url).pathname,'index.html'),'utf8');
      assert(!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html),url);
      assert(html.includes('rel="canonical" href="'+url+'"'),url);
      pages[url]=hash(html.replace(/"dateModified"\s*:\s*"[^"]*"/g,'')).slice(0,24);
    }
  }
  for(const [name,[id]] of Object.entries(registry))for(const lang of languages)
    assert(pages[origin+'/'+lang+'judges/'+name+'--'+id+'/'],'Missing permanent judge URL: '+name);
  writeFileSync(join(root,file),JSON.stringify({commit:process.env.GITHUB_SHA||'local',pages}));
  console.log('Verified production candidate',Object.keys(pages).length,'canonical pages and',redirects().length,'redirect notices');
}
async function request(url,options={}) {
  for(let n=0;n<4;n++){
    try{
      const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(60000)});
      if((r.status<500 && r.status!==429)||n===3)return r;
      await r.body?.cancel();
    }catch(e){if(n===3)throw e}
    await wait(5000*2**n);
  }
}
async function live(name){
  const r=await request(origin+'/'+name,{headers:{'Cache-Control':'no-cache'}});
  assert.equal(r.status,200,name);
  return r.text();
}
async function submit(){
  const manifest=JSON.parse(await live(file));
  if(process.env.AJ_DEPLOY_SHA)assert.equal(manifest.commit,process.env.AJ_DEPLOY_SHA,'Deployment changed');
  const now=manifest.pages,urls=Object.keys(now);
  assert(urls.length>=15580 && urls.every(valid));
  const previous=existsSync(state)?JSON.parse(readFileSync(state,'utf8')):{};
  const key=readFileSync('asylumjudge/8d42a4dac6059bb279cede8301423e6d.txt','utf8').trim();
  assert(/^[a-z0-9-]{8,128}$/i.test(key));
  assert.equal((await live(key+'.txt')).trim(),key);
  assert.deepEqual(locations(await live('sitemap.xml')).sort(),maps.map(f=>origin+'/'+f).sort());
  const liveUrls=(await Promise.all(maps.map(async f=>locations(await live(f))))).flat();
  assert.deepEqual(liveUrls.sort(),urls.sort(),'Live maps differ from verified release');
  const pending=new Set(urls.filter(u=>previous[u]!==now[u]));
  for(const u of Object.keys(previous))if(valid(u)&&!now[u]&&previous[u]!=='301')pending.add(u);
  const migrated=redirects();
  for(const u of migrated){assert(valid(u)&&!now[u]);if(previous[u]!=='301')pending.add(u);now[u]='301'}
  const list=Array.from(pending);
  console.log('Production',manifest.commit,'canonical',urls.length,'historical',migrated.length,'pending',list.length);
  if(process.argv.includes('--dry-run'))return;
  for(let i=0;i<list.length;i+=5000){
    const urlList=list.slice(i,i+5000);
    const res=await request('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},
      body:JSON.stringify({host,key,keyLocation:origin+'/'+key+'.txt',urlList})});
    console.log('IndexNow batch',i/5000+1,'URLs',urlList.length,'HTTP',res.status);
    assert([200,202].includes(res.status),'IndexNow rejected submission '+res.status);
    await res.body?.cancel();
  }
  writeFileSync(state,JSON.stringify(now));
  console.log('IndexNow accepted',list.length,'for',host);
}
if(process.argv.includes('--build'))build();
else if(process.argv.includes('--submit'))await submit();
else throw Error('Specify --build or --submit');
