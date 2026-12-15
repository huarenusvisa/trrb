import test from 'node:test';
import assert from 'node:assert/strict';
import {chinaEditorialContinuationEligible as eligible} from './news-china-continuation.mjs';
const now=Date.parse('2026-12-15T18:00:00Z');
const q={accepted:true,route:'china'};
const row={pipeline:'china-hot-li-teacher-v2',decision:'review_required',decision_reason:'自动扩写或发布失败：采编质量拦截:正文不足800字',raw_text:'学生公开学校新通知，列出了缴费日期与安排，并反映通知的具体内容及个人收到通知的经过。',raw_payload:{source_created_at:'2026-12-15T14:00:00Z'},processed_at:'2026-12-15T17:00:00Z',ai_payload:{automatic_retry_attempts:1,automatic_retry_exhausted:true,quality_hold:true}};
test('fresh repairable copy resumes editing despite first-failure exhausted flag',()=>{
 for(const reason of ['正文不足800字','时效证据不足','输入材料未提供专家或分析人士发言,不得补造','reader_flow未通过']) assert.equal(eligible({...row,decision_reason:reason},q,now),true);
});
test('continuation respects attempt cap, cooldown, source clock and editor decisions',()=>{
 for(const patch of [{automatic_retry_attempts:3},{automatic_retry_attempts:'invalid'},{manual_editor_lock:true},{manual_override:true},{editor_rejected:true},{manual_review_required:true},{budget_deferred:true}]) assert.equal(eligible({...row,ai_payload:{...row.ai_payload,...patch}},q,now),false);
 assert.equal(eligible({...row,processed_at:'2026-12-15T17:45:00Z'},q,now),false);
 for(const source_created_at of [undefined,'bad','2026-12-14T17:59:59Z','2026-12-15T19:00:00Z']) assert.equal(eligible({...row,raw_payload:{source_created_at}},q,now),false);
});
test('never revives closed records, other lanes or serious unsupported claims',()=>{
 for(const decision of ['published','deleted','rejected','processing']) assert.equal(eligible({...row,decision},q,now),false);
 for(const reason of ['时效证据不足，旧闻无实质新进展','正文不足800字，已确认重复','政治线索待核查：正文不足800字','无依据扩写:细节，正文不足800字','视频来源不明无法核实，时效证据不足']) assert.equal(eligible({...row,decision_reason:reason},q,now),false);
 assert.equal(eligible(row,{accepted:true,route:'ice'},now),false);
 assert.equal(eligible({...row,pipeline:'other'},q,now),false);
 assert.equal(eligible({...row,raw_text:'一句标题'},q,now),false);
});
