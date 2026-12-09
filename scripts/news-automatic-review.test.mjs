import test from 'node:test';
// Existing scheduled and CI review suites also run the single-source regressions.
import './news-single-source-review.test.mjs';
import assert from 'node:assert/strict';
import {AUTOMATIC_REVIEW_VERSION,ROUTING_REVIEW_VERSION,automaticReviewRecoveryEligible} from './news-automatic-review.mjs';
import {freshnessEvidenceOptions,selectedFreshnessEvidence,needsReviewRecheck} from './news-editorial-support.mjs';
import freshness from '../netlify/functions/_shared/news-freshness.js';

const now=Date.parse('2026-11-29T22:00:00Z');
const candidate={decision:'review_required',decision_reason:'自动扩写或发布失败：时效证据不足',
  raw_payload:{source_created_at:'2026-11-29T16:00:00Z'},ai_payload:{quality_hold:true,manual_review_required:true}};

test('automated gate recovery is bounded and never reopens editor decisions or stale sources',()=>{
  for(const reason of ['时效证据不足','政治线索待核查：来源提示','ICE媒体报道已完成采编，按非官方来源规则等待人工审核'])
    assert.equal(automaticReviewRecoveryEligible({...candidate,decision_reason:reason},now),true);
  for(const patch of [{manual_editor_lock:true},{manual_override:true},{editor_rejected:true},{automatic_review_version:AUTOMATIC_REVIEW_VERSION}])
    assert.equal(automaticReviewRecoveryEligible({...candidate,ai_payload:patch},now),false);
  for(const decision of ['published','rejected','deleted','taken_down'])assert.equal(automaticReviewRecoveryEligible({...candidate,decision},now),false);
  assert.equal(automaticReviewRecoveryEligible({...candidate,raw_payload:{source_created_at:'2026-11-28T21:59:59Z'}},now),false);
  assert.equal(automaticReviewRecoveryEligible({...candidate,decision_reason:'没有实质新事实，已确认重复'},now),false);
});

test('a completed factual review receives one proof recheck; a future hearing is not today’s announcement',()=>{
  const source={url:'https://x.com/agency/status/1',date:'2026-11-29T16:00:00Z',text:'2026年11月29日，委员会公布12月1日举行听证的安排，并确认出席证人名单。'};
  const context={sources:[source],now};
  const review={grounded:true,single_event:true,sufficient:true,freshness_event_date:'2026-12-01',freshness_source_url:source.url,freshness_quote:source.text};
  assert.equal(freshness.reviewFreshness(review,context),false);
  assert.equal(needsReviewRecheck(review,['grounded','single_event','sufficient'],context),true);
  const fixed={...review,freshness_event_date:'2026-11-29'};
  assert.equal(freshness.reviewFreshness(fixed,context),true);
  assert.equal(needsReviewRecheck(fixed,['grounded','single_event','sufficient'],context),false);
  assert.equal(needsReviewRecheck({...review,grounded:false},['grounded','single_event','sufficient'],context),false);
  assert.equal(freshness.reviewFreshness({...fixed,freshness_quote:source.text.replace('11月29日','11月28日')},context),false);
});


test('evidence selection copies an actual passage without changing dates or failed factual verdicts',()=>{
 const source={url:'https://x.com/agency/status/123',date:'2026-11-29T16:00:00Z',text:'2026年11月29日，委员会宣布将在12月1日召开听证，并公布证人名单。'};
 const options=freshnessEvidenceOptions({sources:[source],research:{web_search_completed:true,text:'2026年11月29日，委员会发布正式安排。'}});
 assert.equal(options.length,2);
 assert.equal(freshnessEvidenceOptions({sources:[{...source,text:'今天委员会公布新的听证安排，并说明下次会议讨论范围。'}]}).length,1);
 assert.equal(freshnessEvidenceOptions({sources:[{...source,text:'Nov. 29: The committee announced a new hearing and published its witness list.'}]}).length,1);
 const review={grounded:false,freshness_event_date:'2026-11-29',freshness_evidence_index:0,freshness_quote:'模型改写的日期和话语',freshness_source_url:'https://wrong.test/'};
 const fixed=selectedFreshnessEvidence(review,options);
 assert.equal(fixed.grounded,false);assert.equal(fixed.freshness_event_date,review.freshness_event_date);
 assert.equal(fixed.freshness_quote,source.text);assert.equal(fixed.freshness_source_url,source.url);
 assert.equal(freshness.reviewFreshness(fixed,{sources:[source],now}),true);
 assert.equal(freshness.reviewFreshness({...fixed,freshness_event_date:'2026-12-01'},{sources:[source],now}),false);
 for(const index of [-1,99,'0'])assert.equal(selectedFreshnessEvidence({...review,freshness_evidence_index:index},options).freshness_quote,'');
 assert.equal(freshnessEvidenceOptions({research:{web_search_completed:false,text:source.text}}).length,0);
});


test('a repaired primary-event route retries only that automated hold once, not other unchanged failures',()=>{
 const row={...candidate,ai_payload:{automatic_review_version:AUTOMATIC_REVIEW_VERSION}};
 assert.equal(automaticReviewRecoveryEligible(row,now),false);
 const routing={...row,decision_reason:'采编质量拦截：栏目不一致或新闻主体无法分类，保留复核'};
 assert.equal(automaticReviewRecoveryEligible(routing,now),true);
 assert.equal(automaticReviewRecoveryEligible({...routing,ai_payload:{...routing.ai_payload,routing_review_version:ROUTING_REVIEW_VERSION}},now),false);
 assert.equal(automaticReviewRecoveryEligible({...routing,ai_payload:{...routing.ai_payload,manual_editor_lock:true}},now),false);
});
