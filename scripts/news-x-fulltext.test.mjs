import test from 'node:test';
import assert from 'node:assert/strict';
import {xPostText,recoverAssignedFullText,X_FULL_TEXT_VERSION} from './news-x-fulltext.mjs';
import {assignedChinaBatchAttempt,assignedChinaBatchRetryEligible,preserveAssignedChinaBatchState,ASSIGNED_CHINA_BATCH_VERSION} from './news-assigned-china-batch.mjs';
const row={id:8565,pipeline:'china-hot-li-teacher-v2',external_id:'x:whyyoutouzhele:2130301369785676029',collected_at:'2026-12-08T15:00:00Z',updated_at:'2026-12-10T23:00:00Z',raw_text:'投诉噪音的开头。',raw_payload:{source_created_at:'2026-12-08T14:00:00Z'},decision:'review_required',decision_reason:'自动扩写或发布失败：时效证据不足',ai_payload:{assigned_china_batch_version:ASSIGNED_CHINA_BATCH_VERSION,assigned_china_batch_attempts:3}};
test('long post uses note_tweet text and ordinary posts retain text',()=>{
 assert.equal(xPostText({text:'short',note_tweet:{text:'complete post'}}),'complete post');assert.equal(xPostText({text:'short',note_tweet:{text:' '}}),'short');
});
test('one bounded original-ID lookup recovers text, preserves source/intake dates and gives one evidence-changed review',async()=>{
 let reads=0;const full='完整帖文。'.repeat(50);const calls=[];
 const result=await recoverAssignedFullText([row,{...row,id:99999}],{max:100,bearer:'token',now:()=> '2026-12-10T23:50:00Z',request:async url=>{reads++;assert.equal(url.pathname,'/2/tweets');assert.equal(url.searchParams.get('ids'),'2130301369785676029');assert.match(url.searchParams.get('tweet.fields'),/note_tweet/);return {data:[{id:'2130301369785676029',text:'short',note_tweet:{text:full}}]};},readJson:async x=>x,rest:async(table,opts)=>{calls.push(opts);return [{...row,...opts.body}];}});
 assert.equal(reads,1);assert.equal(result[0].raw_text,full);assert.equal(result[0].collected_at,row.collected_at);assert.equal(result[0].raw_payload.source_created_at,row.raw_payload.source_created_at);assert.equal(result[0].decision,'review_required');assert.equal(result[0].ai_payload.assigned_full_text_original,row.raw_text);assert.equal(calls[0].query.updated_at,'eq.'+row.updated_at);
 assert.equal(assignedChinaBatchRetryEligible(result[0]),true);
 const reviewed={...result[0],ai_payload:{...result[0].ai_payload,...assignedChinaBatchAttempt(result[0])}};
 assert.equal(assignedChinaBatchRetryEligible(reviewed),false);
 const saved=preserveAssignedChinaBatchState(reviewed,{status:'quality_hold'});assert.equal(saved.assigned_full_text_checked,X_FULL_TEXT_VERSION);assert.equal(saved.assigned_full_text_reviewed,X_FULL_TEXT_VERSION);
});
test('editor locks, published and excluded records do not cause any source request',async()=>{
 const rows=[{...row,ai_payload:{manual_editor_lock:true}},{...row,decision:'published'},{...row,decision:'rejected'}];let calls=0;
 assert.deepEqual(await recoverAssignedFullText(rows,{request:()=>{calls++;}}),rows);assert.equal(calls,0);
});
test('unavailable posts do not invent text, change dates or spend model calls',async()=>{
 const result=await recoverAssignedFullText([row],{bearer:'token',request:async()=>({data:[]}),readJson:async x=>x,rest:()=>assert.fail('missing post must not write')});assert.deepEqual(result,[row]);
});
test('an unchanged source check does not reset copy retry cooldown',async()=>{
 const result=await recoverAssignedFullText([row],{bearer:'token',request:async()=>({data:[{id:'2130301369785676029',text:row.raw_text}]}),readJson:async x=>x,rest:async(_t,o)=>[{...row,...o.body}]});assert.equal(result[0].updated_at,row.updated_at);assert.equal(result[0].raw_text,row.raw_text);
});
