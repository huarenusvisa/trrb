import {test} from 'node:test';
import assert from 'node:assert/strict';
import service from '../netlify/functions/_shared/first-publication.js';
const now='2026-12-11T00:15:00.000Z';
const first='2026-12-10T23:31:51.050Z';
const article={id:'one',status:'hidden',automation_source:'china-hot-li-teacher-v2',created_at:'2026-12-08T20:00:00Z',published_at:'2026-12-11T00:09:00.000Z'};
test('a correction restores the original date from the same published candidate receipt',async()=>{
 const calls=[];
 const result=await service.firstPublication(article,async(table,request)=>{calls.push({table,request});return [{processed_at:'2026-12-10 23:31:51.05+00'}];},now);
 assert.equal(result,first);
 assert.equal(calls[0].request.query.article_id,'eq.one');
 assert.equal(calls[0].request.query.decision,'eq.published');
 assert.equal(calls[0].request.query.pipeline,'eq.china-hot-li-teacher-v2');
});
test('hidden publication keeps its known date even when the receipt service fails',async()=>{
 assert.equal(await service.firstPublication({...article,published_at:first},async()=>{throw Error('offline');},now),first);
});
test('an unrelated or invalid receipt cannot move publication before creation or into the future',async()=>{
 for(const processed_at of ['bad','2026-12-01T00:00:00Z','2027-01-01T00:00:00Z']){
  assert.equal(await service.firstPublication(article,async()=>[{processed_at}],now),article.published_at);
 }
});
test('an unpublished draft receives a first date; ordinary articles do not query candidate receipts',async()=>{
 let reads=0;
 assert.equal(await service.firstPublication({created_at:'2026-12-08T00:00:00Z'},async()=>{reads++;return [];},now),now);
 assert.equal(reads,0);
});
