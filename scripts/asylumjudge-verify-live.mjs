import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registry,historic,queryAliases} from './asylumjudge-permalinks.mjs';
import {setTimeout as delay} from 'node:timers/promises';

const base='https://asylumjudge.com', root='.netlify/asylumjudge-bundle/public/';
const local=file=>readFileSync(root+file,'utf8');
const languages=['','en/','fr/','pt-br/','es/','hi/','ru/','tr/','ar/','zh-hant/'];
async function request(path,method='GET'){
  for(let attempt=0;attempt<3;attempt++){
    try {
      const r=await fetch(base+path,{method,redirect:'manual',signal:AbortSignal.timeout(12000)});
      if(r.status<500 && r.status!==429)return r;
      await r.body?.cancel();
    }catch(e){if(attempt===2)throw e}
    await delay(1000*(attempt+1));
  }
  throw Error('Service unavailable: '+path);
}
for(const name of ['sitemap.xml','sitemap-judges.xml','sitemap-courts.xml','sitemap-nationalities.xml','sitemap-static.xml']){
  const response=await request('/'+name);
  assert.equal(response.status,200,name);
  const locs=xml=>[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort();
  const actual=locs(await response.text()),expected=locs(local(name));
  assert.ok(actual.length>0 && JSON.stringify(actual)===JSON.stringify(expected),name+' live URL set differs from verified build');
  console.log('Live sitemap matched',name,actual.length);
}
const pairs=new Map();
const aliases=new Map();
for(const [key,[id,...old]] of Object.entries(registry)){
  const dest='judges/'+key+'--'+id+'/';
  for(const suffix of [id,...old])aliases.set(suffix,dest);
  for(const suffix of old) {
    const p='/'+languages[pairs.size%languages.length];
    pairs.set(p+'judges/'+key+'--'+suffix+'/',p+dest);
  }
}
for(const locale of languages){
  const p='/'+locale;
  for(const key of ['keith-lipiec','stephanie-arrache','andre-carman']){
    const [id,...old]=registry[key], dest=p+'judges/'+key+'--'+id+'/';
    for(const suffix of ['',...old])pairs.set(p+'judges/'+key+'--'+suffix+'/',dest);
  }
}
for(const [key,old] of Object.entries(historic)){
  const archived=local('_redirects').includes('/judges/'+key+'--/ /judge-history/visiting-judges/');
  const promoted=registry[key]?.[0];
  const target=promoted?'/en/judges/'+key+'--'+promoted+'/':'/en/judge-history/'+(archived?'visiting-judges':key)+'/';
  if(promoted)pairs.set('/en/judge-history/'+key+'/',target);
  for(const suffix of ['',...old])pairs.set('/en/judges/'+key+'--'+suffix+'/',target);
}
for(const id of queryAliases){
  const target=aliases.get(id.replaceAll('-','').slice(0,12));
  assert.ok(target);
  pairs.set('/judge?id='+id,'/'+target);
  pairs.set('/immigration-judge-approval-rate/detail.html?id='+id,'/'+target);
}
if(local('_redirects').includes('/court-history/los-fresnos-pis/'))pairs.set('/courts/los-fresnos-pis--pis/?fy=2024','/court-history/los-fresnos-pis/');
const tasks=[...pairs], errors=[];
async function verify(){
  while(tasks.length){
    const [path,expected]=tasks.shift();
    try{
      const first=await request(path,'HEAD');
      assert.equal(first.status,301,'first status '+first.status);
      const dest=new URL(first.headers.get('location'),base);
      assert.equal(dest.origin,base);
      assert.equal(dest.pathname,expected);
      const r=await request(dest.pathname+dest.search);
      assert.equal(r.status,200,'target status '+r.status);
      const html=await r.text();
      assert.ok(html.includes('rel="canonical" href="'+base+expected+'"'),'wrong canonical');
      assert.ok(!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html),'excluded target');
    }catch(e){errors.push([path,e.message.slice(0,180)])}
    await delay(125);
  }
}
await Promise.all(Array.from({length:4},verify));
console.log('Production HTTP 301 to same-language canonical 200:',pairs.size-errors.length,'of',pairs.size);
if(errors.length){console.log(errors.slice(0,18));throw Error('Live redirect errors: '+errors.length)}
