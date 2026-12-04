import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {isBiaArticle,readBiaPage,biaArticleUrl} from '../netlify/shared/bia-collection.mjs';
const row=(id,title,extra={})=>({id,title,status:'published',visibility:'public',...extra});
test('BIA membership requires an explicit headline or summary reference and excludes body-only mentions',()=>{
 assert.equal(isBiaArticle(row('1','BIA裁定重审')),true);
 assert.equal(isBiaArticle(row('2','中国工人反腐案',{summary:'美国移民上诉委员会发回重审'})),true);
 assert.equal(isBiaArticle(row('3','普通ICE案件',{summary:'移民拘押与保释进展',content:'当事人过去曾向BIA上诉'})),false);
 assert.equal(isBiaArticle(row('4','Colombia economic report')),false);
 assert.equal(isBiaArticle(row('5','BIA',{status:'draft'})),false);
 assert.equal(isBiaArticle(row('6','BIA',{visibility:'private'})),false);
});
test('filtering precedes pagination; all historical cases remain reachable without duplicate IDs',async()=>{
 const rows=[row('noise','Colombia'),...Array.from({length:43},(_,i)=>row(String(i),'BIA历史裁决'))];
 const read=async({offset,limit})=>rows.slice(offset,offset+limit);
 const a=await readBiaPage(read,{batchSize:7}),b=await readBiaPage(read,{page:2,batchSize:7}),c=await readBiaPage(read,{page:3,batchSize:7});
 assert.equal(a.rows.length,20);assert.equal(b.rows.length,20);assert.equal(c.rows.length,3);
 assert.equal(a.has_more,true);assert.equal(c.has_more,false);
 assert.equal(new Set([...a.rows,...b.rows,...c.rows].map(r=>r.id)).size,43);
});
test('canonical publication path is retained and unsafe paths are ignored',()=>{
 assert.equal(biaArticleUrl(row('1','BIA',{publication_path:'/immigration/original'})),'/immigration/original');
 assert.equal(biaArticleUrl(row('1','BIA',{publication_path:'//evil.example/path'})),'/a/1');
});
test('homepage order and community BIA entry share the live source',()=>{
 const home=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.ok(home.indexOf('data-topic="bia"')<home.indexOf('data-topic="trump"'));
 assert.ok(home.indexOf('data-topic="trump"')<home.indexOf('data-topic="xi"'));
 assert.doesNotMatch(home,/data-topic="taiwan-strait-2026"/);
 const community=fs.readFileSync(new URL('../community/community.js',import.meta.url),'utf8');
 assert.match(community,/\.netlify\/functions\/bia-articles/);
 assert.match(community,/has_more/);
});
