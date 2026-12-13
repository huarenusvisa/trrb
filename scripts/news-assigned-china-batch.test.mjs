import test from 'node:test';
import assert from 'node:assert/strict';
import {ASSIGNED_CHINA_BATCH_VERSION,assignedChinaBatchIdentity,assignedChinaBatchRetryEligible,assignedChinaBatchSourceAllowed,assignedChinaBatchAttempt,assignedChinaBatchReviewTime,preserveAssignedChinaBatchState} from './news-assigned-china-batch.mjs';
import {shouldRetryCandidate,tweetFromCandidate,buildPublishedArticle,chinaBatchLimitReason,articleFreshnessContext,postgresJson,cleanText,supabase} from './china-hot-li-teacher-ingest.mjs';
import freshness from '../netlify/functions/_shared/news-freshness.js';

const now=Date.parse('2026-12-09T22:00:00Z');
const row={id:8517,pipeline:'china-hot-li-teacher-v2',external_id:'x:bbcchinese:2130197094623547891',
  collected_at:'2026-12-08T07:35:00Z',updated_at:'2026-12-08T08:00:00Z',decision:'review_required',
  raw_text:'纽约地铁遇袭案件有新的公开进展。',raw_payload:{source_created_at:'2026-12-08T07:05:39.000Z'},
  ai_payload:{quality_hold:true,automatic_retry_exhausted:true}};

test('publisher-assigned material expires with the editorial day',()=>{
  assert.equal(assignedChinaBatchIdentity(row),true);
  assert.equal(shouldRetryCandidate(row,{accepted:true},now),false);
  assert.equal(shouldRetryCandidate({...row,pipeline:'other'},{accepted:true},now),false);
  const tweet=tweetFromCandidate(row);
  assert.equal(tweet.created_at,row.raw_payload.source_created_at);
  assert.equal(tweet.editorial_processing_requested,false);
  assert.equal(assignedChinaBatchSourceAllowed(tweet.created_at,tweet.commissioned_candidate,now),false);
  assert.equal(assignedChinaBatchSourceAllowed(tweet.created_at,null,now),false);
});

test('assignment is restricted to original row, external ID, pipeline and both collection endpoints',()=>{
  for(const change of [{id:9000},{external_id:'x:other:2130197094623547891'},{pipeline:'other'},
    {id:9000,external_id:undefined},
    {collected_at:'2026-12-08T04:59:59.999Z'},{collected_at:'2026-12-08T19:39:08.620Z'}])
    assert.equal(assignedChinaBatchIdentity({...row,...change}),false);
  assert.equal(assignedChinaBatchIdentity({...row,collected_at:'2026-12-08T05:00:00Z'}),true);
  assert.equal(assignedChinaBatchIdentity({...row,collected_at:'2026-12-08T19:39:08.619Z'}),true);
});

test('published, duplicate, rejected and editor-controlled candidates never reopen',()=>{
  for(const decision of ['published','deleted','rejected','legacy_archived'])
    assert.equal(assignedChinaBatchRetryEligible({...row,decision},now),false);
  for(const key of ['manual_editor_lock','manual_override','editor_rejected'])
    assert.equal(assignedChinaBatchRetryEligible({...row,ai_payload:{[key]:true}},now),false);
});

test('completed new review is not repeatedly regenerated and technical retries remain bounded',()=>{
  const attempted={...row,ai_payload:{...row.ai_payload,...assignedChinaBatchAttempt(row)}};
  assert.equal(assignedChinaBatchRetryEligible(attempted,now),false);
  assert.deepEqual(preserveAssignedChinaBatchState(attempted,{status:'review_required'}),{
    status:'review_required',assigned_china_batch_version:ASSIGNED_CHINA_BATCH_VERSION,assigned_china_batch_attempts:1});
  const failed={...attempted,decision:'failed',ai_payload:{...attempted.ai_payload,status:'technical_retry_scheduled'}};
  assert.equal(assignedChinaBatchRetryEligible(failed,Date.parse(row.collected_at)+3*3600000),true);
  assert.equal(assignedChinaBatchRetryEligible({...failed,updated_at:new Date(now-60_000).toISOString()},now),false);
  assert.equal(assignedChinaBatchRetryEligible({...failed,ai_payload:{...failed.ai_payload,assigned_china_batch_attempts:3}},now),false);
  assert.equal(chinaBatchLimitReason({published:0,attempts:32,max:32,deadline:now+60_000,now}),'processing-batch-limit');
});

test('assignment does not approve old events, fabricate progress or change freshness verdicts',()=>{
  const review={freshness_event_date:'2026-12-07',freshness_quote:'12月7日，纽约地铁遇袭案件有新的公开进展。',freshness_source_url:'https://x.com/i/web/status/2130197094623547891'};
  assert.equal(freshness.reviewFreshness(review,{now,sources:[{url:review.freshness_source_url,text:review.freshness_quote,date:row.raw_payload.source_created_at}]}),false);
  const tweet=tweetFromCandidate(row);
  const article={title:'纽约地铁遇袭案件出现新进展',content:'新闻材料。'.repeat(220),editorial_depth:'standard',appears_old_news:false,editorial_review:review};
  assert.throws(()=>buildPublishedArticle(tweet,{accepted:true,route:'china',text:row.raw_text},article),/时效证据不足|当日采编/);
  assert.deepEqual(article.editorial_review,review);
});


test('assigned completion uses current time',()=>{
  const tweet=tweetFromCandidate(row);
  const context=articleFreshnessContext(tweet,{text:'12月8日，纽约地铁遇袭案件出现新的公开进展。'});
  const review={freshness_event_date:'2026-12-08T07:00:00Z',freshness_quote:'12月8日，纽约地铁遇袭案件出现新的公开进展。',freshness_source_url:'https://x.com/i/web/status/2130197094623547891'};
  assert.equal(assignedChinaBatchReviewTime(row,now),now);
  context.now=now;
  assert.equal(freshness.reviewFreshness(review,context),false);
  assert.equal(freshness.reviewFreshness({...review,freshness_event_date:'2026-12-06T07:00:00Z'},context),false);
  assert.equal(assignedChinaBatchReviewTime({...row,external_id:'x:wrong:1'},now),now);
  assert.equal(tweet.created_at,row.raw_payload.source_created_at);
});

test('PostgreSQL serialization removes NUL and repairs lone surrogates, preserving Chinese and emoji',async t=>{
  const original={content:'中文\u0000内容😀\ud800',metadata:{source:'原\u0000文',literal:'\\u0000'}};
  assert.deepEqual(JSON.parse(postgresJson(original)),{content:'中文内容😀�',metadata:{source:'原文',literal:'\\u0000'}});
  assert.equal(cleanText(original.content),'中文内容😀�');
  assert.equal(original.content.includes('\u0000'),true);
  t.mock.method(globalThis,'fetch',async (_url,options)=>{
    assert.equal(options.body,postgresJson(original));
    return Response.json([{id:'saved'}]);
  });
  const savedUrl=process.env.SUPABASE_URL;
  process.env.SUPABASE_URL='https://example.supabase.co';
  try { assert.deepEqual(await supabase('articles',{method:'POST',body:original}),[{id:'saved'}]); }
  finally { if(savedUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=savedUrl; }
});


test('fixable assigned copy re-enters with a cooldown and a strict attempt ceiling',()=>{
  const attempted={...row,decision_reason:'正文不足800字，须补采后重新写作',
    ai_payload:{...row.ai_payload,...assignedChinaBatchAttempt(row),status:'review_required'}};
  assert.equal(assignedChinaBatchRetryEligible(attempted,Date.parse(row.collected_at)+3*3600000),true);
  assert.equal(assignedChinaBatchRetryEligible({...attempted,updated_at:new Date(now-60_000).toISOString()},now),false);
  assert.equal(assignedChinaBatchRetryEligible({...attempted,ai_payload:{...attempted.ai_payload,assigned_china_batch_attempts:3}},now),false);
  assert.equal(assignedChinaBatchRetryEligible({...attempted,decision_reason:'严重个人指控缺少可靠事实'},now),false);
});
