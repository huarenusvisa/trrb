import test from 'node:test';
import assert from 'node:assert/strict';
import {isSingleSourcePolicyHold,singleSourcePolicyRecheckNeeded,SINGLE_SOURCE_REVIEW_INSTRUCTIONS} from './news-single-source-review.mjs';
import {SINGLE_SOURCE_REVIEW_VERSION} from './news-single-source-review.mjs';
import {automaticReviewRecoveryEligible,AUTOMATIC_REVIEW_VERSION} from './news-automatic-review.mjs';

test('actual source-only hold reasons request policy correction, not publication approval',()=>{
 for(const reason of ['缺乏官方权威媒体确认,仅为社交媒体爆料和附图,不足以作为完整新闻稿件的充分依据。','未检索到可靠外部背景资料,原始帖子属单一网络观点,缺乏官方或权威媒体原始报道支持。']) {
  const article={editorial_depth:'standard',editorial_review:{grounded:false,sufficient:false,reason}};
  assert.equal(singleSourcePolicyRecheckNeeded(article,'当事人在公开帖文中反映工资仍未结清，附图展示现场工人和公司门口的讨薪横幅。'),true);
  assert.equal(article.editorial_review.grounded,false);
  assert.equal(article.editorial_review.sufficient,false);
  assert.equal(singleSourcePolicyRecheckNeeded({...article,editorial_depth:'deep'},'原始材料'.repeat(10)),false);
  assert.equal(singleSourcePolicyRecheckNeeded(article,''),false);
 }
});
test('factual failures are not repaired by overriding verdicts',()=>{
 for(const reason of ['正文不足800字','时效证据不足','虚构知情人士且缺少官方确认','已确认重复','严重个人指控缺乏证据']) assert.equal(isSingleSourcePolicyHold(reason),false);
 assert.match(SINGLE_SOURCE_REVIEW_INSTRUCTIONS,/不是调查并独立证实/);
});
test('existing source-only holds get one current-window retry and retain editor locks',()=>{
 const now=Date.parse('2026-12-09T12:00:00Z');
 const row={decision:'review_required',decision_reason:'自动扩写或发布失败：缺乏官方权威媒体确认,仅为社交媒体爆料和附图',raw_payload:{source_created_at:'2026-12-09T08:00:00Z'},ai_payload:{automatic_review_version:AUTOMATIC_REVIEW_VERSION,quality_hold:true}};
 assert.equal(automaticReviewRecoveryEligible(row,now),true);
 for(const flag of ['manual_editor_lock','manual_override','editor_rejected']) assert.equal(automaticReviewRecoveryEligible({...row,ai_payload:{...row.ai_payload,[flag]:true}},now),false);
 assert.equal(automaticReviewRecoveryEligible({...row,ai_payload:{...row.ai_payload,single_source_review_version:SINGLE_SOURCE_REVIEW_VERSION}},now),false);
 assert.equal(automaticReviewRecoveryEligible({...row,raw_payload:{source_created_at:'2026-12-07T08:00:00Z'}},now),false);
 for(const decision of ['published','deleted','taken_down']) assert.equal(automaticReviewRecoveryEligible({...row,decision},now),false);
});
