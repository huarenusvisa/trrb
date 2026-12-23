import test from 'node:test';
import assert from 'node:assert/strict';
import {readPoliticalPage} from '../netlify/shared/political-page.mjs';
const foreign=Array.from({length:24},(_,i)=>({id:`us-${i}`,title:'美国国防部长回应任命争议'}));
const relevant=[
 {id:'probe',title:'吉林省委常委邱江接受审查调查'},
 {id:'expel',title:'应急管理部原部长王祥喜被开除党籍'},
 {id:'double',title:'原浙江省委书记易炼红被双开'}
];
const rows=[...foreign,...relevant];
const read=async({offset,limit})=>rows.slice(offset,offset+limit);
test('foreign keyword candidates do not displace the two screenshot articles',async()=>{
 const page=await readPoliticalPage(read,{limit:2,batchSize:10});
 assert.deepEqual(page.rows.map(r=>r.id),['probe','expel']);
 assert.equal(page.has_more,true);assert.equal(page.next_offset,26);
 const next=await readPoliticalPage(read,{limit:2,offset:page.next_offset,batchSize:10});
 assert.deepEqual(next.rows.map(r=>r.id),['double']);assert.equal(next.has_more,false);
});
test('numbered website pages skip qualified articles, not unrelated candidates',async()=>{
 const page=await readPoliticalPage(read,{limit:2,skip:2,batchSize:10});
 assert.deepEqual(page.rows.map(r=>r.id),['double']);assert.equal(page.has_more,false);
});
test('scan failures never masquerade as an empty completed page',async()=>{
 await assert.rejects(readPoliticalPage(read,{limit:2,batchSize:10,maxBatches:1}),/scan limit/);
 await assert.rejects(readPoliticalPage(async()=>null),/Invalid/);
});
