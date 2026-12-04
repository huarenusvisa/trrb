import test from 'node:test';
import assert from 'node:assert/strict';
import {chrtPublishedQuery,isPoliticalPersecution,chrtReceiptStats} from './chrt-published-selection.mjs';
test('all published China headlines are reconciled regardless of collector, including older edited reports',()=>{
 const all=chrtPublishedQuery(null),recent=chrtPublishedQuery('2026-12-01T00:00:00Z');
 assert.equal(all.status,'eq.published');assert.equal(all.visibility,'eq.public');
 assert.equal('automation_source' in all,false);assert.equal('created_at' in all,false);
 assert.match(all.category_name,/中国热门头条/);assert.match(all.category_name,/中国政治/);
 assert.match(recent.or,/updated_at.gte/);assert.match(recent.or,/created_at.gte/);
 assert.match(all.order,/id.asc/);
});
test('audit counts political persecution without classifying unrelated disasters as persecution',()=>{
 assert.equal(isPoliticalPersecution({title:'中国维权律师因言论被拘押'}),true);
 assert.equal(isPoliticalPersecution({title:'教会遭打压',content:'宗教信徒遭捕'}),true);
 assert.equal(isPoliticalPersecution({title:'台风登陆福建'}),false);
});
test('known relevance exclusions are accounted for, while unexplained rejection fails visibly',()=>{
 const r={ok:true,received:2,inserted:1,rejected:1,results:[{status:'published'},{status:'not-human-rights'}]};
 assert.equal(chrtReceiptStats(r,2).excluded,1);
 assert.throws(()=>chrtReceiptStats({...r,results:[]},2),/未解释/);
 assert.throws(()=>chrtReceiptStats(r,3),/有效接收确认/);
});
