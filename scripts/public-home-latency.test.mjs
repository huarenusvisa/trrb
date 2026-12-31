import {readerArticle} from '../netlify/shared/reader-copy.mjs';
import {publicArticleData} from '../netlify/shared/publication.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import hot from '../netlify/functions/_shared/china-hot-headlines.js';
import {CRIME_FILTER} from '../netlify/shared/editorial-topics.mjs';
import test from 'node:test';

async function handler(name,rest) {
  let source=await readFile(new URL(`../netlify/functions/public-home-${name}.ts`,import.meta.url),'utf8');
  source=source.replace(/^import .*;\n/gm,'').replace('export default async (event: Request)','this.handler = async (event)').replace('export const config = {};','');
  source=source.replace('await import("../shared/editorial-topics.mjs")','editorialModule');
  const context={URL,Response,Date,console,rest,readerArticle,publicArticleData,
    policy:{VERSION:'test',bodyCharacterCount:x=>String(x||'').length,importantEligible:()=>true},
    pins:{effectiveMode:()=>'',isPinned:()=>false,pinState:()=>null},
    isIceEnforcementText:()=>true,...hot,CRIME_FILTER,
    loadChinaPeople:async()=>{},CHINA_PEOPLE_QUERY:{},ENFORCEMENT_FILTER:'ice',
    nyEditionStartIso:()=>new Date(Date.now()-3600000).toISOString(),
    editorialModule:{isChinaPolitical:()=>true,isUsLeadership:()=>true,editorialTopics:()=>[],POLITICS_FILTER:'china',US_LEADERSHIP_FILTER:'(title.ilike.*特朗普*)'},
    readPoliticalPage:async(read)=>({rows:await read({offset:0,limit:100})}),US_LEADERSHIP_FILTER:'(title.ilike.*特朗普*)'};
  vm.createContext(context);vm.runInContext(source,context);return context.handler;
}
test('bundle starts global and political reads together and only caches public success',async()=>{
  let release;const gate=new Promise(r=>release=r);let globalStarted=false,politicalStarted=false;
  const run=await handler('bundle',async(_table,{query,timeoutMs})=>{
    assert(query.status==='eq.published'&&query.visibility==='eq.public');assert(timeoutMs>0);
    if(query.or==='china'){politicalStarted=true;assert(globalStarted);release();return [];}
    if(!query.category_name&&!query.or){globalStarted=true;await gate;return [{id:'today',title:'news',content:'facts',summary:'雪天送餐；原帖配图或视频画面，来源 @ExampleDesk',source_account:'@ExampleDesk',category_name:'美国时政',published_at:new Date().toISOString()}];}
    return [];
  });
  const response=await run(new Request('https://trrb.net/?limit=200'));
  assert(politicalStarted);assert.equal(response.status,200);
  assert.match(response.headers.get('Netlify-CDN-Cache-Control'),/max-age=30/);
  const first=(await response.json()).articles[0];
  assert.equal(first.id,'today');
  assert.equal(first.summary,'雪天送餐');
  assert.doesNotMatch(JSON.stringify(first),/ExampleDesk|source_account/);
});
test('failed homepage responses are never cached at CDN',async()=>{
  for(const name of ['bundle','focus']){
    const run=await handler(name,async()=>{throw Object.assign(new Error('database timeout'),{statusCode:503});});
    const response=await run(new Request('https://trrb.net/'));
    assert.equal(response.status,503);assert.equal(response.headers.get('Netlify-CDN-Cache-Control'),name==='focus'?'no-store':null);
  }
});
test('focus succeeds with bounded reads and uncached pin decisions',async()=>{
  const run=await handler('focus',async(_table,{timeoutMs})=>{assert.equal(timeoutMs,8000);return [];});
  const response=await run(new Request('https://trrb.net/'));
  assert.equal(response.status,200);assert.equal(response.headers.get('Netlify-CDN-Cache-Control'),'no-store');
});

test('mobile gets crime subtype and reviewed local news without private review fields',async()=>{
 const now=new Date().toISOString();
 const run=await handler('bundle',async(_table,{query})=>{
   if(query.or==='china')return [];
   if(query.or===CRIME_FILTER)return [{id:'c',category_name:'ICE执法与警情',primary_section:'us-crime',published_at:now}];
   if(query.or||query.category_name)return [];
   return [{id:'h',title:'家长批评学校让家长批改作业',category_name:'中国热门头条',section_review:'hot-headlines',review_title:'家长批评学校让家长批改作业',published_at:now}];
 });
 const result=await (await run(new Request('https://trrb.net/'))).json();
 assert.equal(result.articles.find(row=>row.id==='c').category_name,'美国警情');
 assert.equal(result.articles.find(row=>row.id==='h').category_name,'中国热门头条');
 assert.doesNotMatch(JSON.stringify(result),/section_review|review_title|human_category_override/);
});

test('published sections survive topic mismatch and respect visibility predicates',async()=>{
 const rows=['中国政治','美国时政','中国热门头条','重要新闻'].map((category_name,i)=>({
   id:String(i),category_name,title:['反间谍法实施条例公布','旅客在旧金山接受检查','日美半导体产业回顾','纽约短租纠纷'][i],
   published_at:'2025-01-01T00:00:00Z'
 }));
 const run=await handler('bundle',async(table,{query})=>{
   assert.equal(query.status,'eq.published');
   assert.equal(query.visibility,'eq.public');
   assert.equal(query.hidden_at,'is.null');
   assert.equal(query.archived_at,'is.null');
   assert.match(query.published_at,/^lte\./);
   return query.or || query.category_name ? [] : rows;
 });
 const result=await (await run(new Request('https://trrb.net/'))).json();
 assert.deepEqual(result.articles.map(row=>row.category_name),rows.map(row=>row.category_name));
});
test('explicit politics membership survives pagination without admitting unrelated candidates',async()=>{
 const {readPoliticalPage}=await import('../netlify/shared/political-page.mjs');
 const rows=[{title:'美国电影节开幕',category_name:'重要新闻'},{title:'反间谍法实施条例公布',category_name:'中国政治'}];
 const result=await readPoliticalPage(async()=>rows,{limit:1});
 assert.deepEqual(result.rows,[rows[1]]);
});
