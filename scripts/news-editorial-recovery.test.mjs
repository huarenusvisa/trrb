import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import freshness from '../netlify/functions/_shared/news-freshness.js';
import {inspectOfficialFeed} from './ice-official-web-discovery.mjs';
import {sourceWithinCollectionWindow,EDITORIAL_POLICY_VERSION,contentDigest,reviewedStoryReady} from './news-editorial-policy.mjs';
import {editorialRetryAllowed,sourceFingerprint} from './news-priority.mjs';
import {promotionQuery} from './ice-trusted-source-promote.mjs';
import {newYorkDayBounds,dailyAcceptance} from './news-daily-acceptance.mjs';
import {primaryPublicationSection,publishArticle,buildReviewDraft} from './china-hot-li-teacher-ingest.mjs';
const now=Date.parse('2026-11-28T21:30:00Z');
const source={url:'https://agency.test/2026/11/28/order',text:'2026-11-28T18:00:00Z The court granted release after a new hearing.',date:'2026-11-28T18:00:00Z'};
const verdict={freshness_event_date:source.date,freshness_source_url:source.url,freshness_quote:source.text};

test('feed health distinguishes a readable holiday feed from broken/HTML responses',()=>{
 const xml='<rss><channel><item><title>Old announcement</title><link>https://www.justice.gov/opa/a</link><pubDate>2026-11-25T12:00:00Z</pubDate></item></channel></rss>';
 const r=inspectOfficialFeed(xml,now);assert.equal(r.stats.raw_items,1);assert.equal(r.stats.stale,1);assert.equal(r.items.length,0);assert.equal(r.stats.latest_source_at,'2026-11-25T12:00:00.000Z');
 assert.throws(()=>inspectOfficialFeed('<html>Service unavailable</html>',now),/非RSS/);
 assert.throws(()=>inspectOfficialFeed(xml.replace('2026-11-25T12:00:00Z','unknown'),now),/格式异常/);
 assert.equal(inspectOfficialFeed('<rss><channel></channel></rss>',now).stats.raw_items,0);
 const recent=inspectOfficialFeed(xml.replace('2026-11-25T12:00:00Z','2026-11-28T05:30:00Z'),now);assert.equal(recent.items.length,1);
 assert.equal(sourceWithinCollectionWindow('2026-11-28T05:30:00Z',now),true);
 assert.equal(sourceWithinCollectionWindow('2026-11-28T04:59:59Z',now),false);
 assert.equal(sourceWithinCollectionWindow(new Date(now-86400001).toISOString(),now),false);
});

test('a fresh boolean or repost never substitutes for dated, traceable event evidence',()=>{
 const check=(r,sources=[source],research=null)=>freshness.reviewFreshness(r,{sources,research,now});
 assert.equal(check(verdict),true);assert.equal(check({fresh_event:true}),false);
 for(const patch of [{freshness_event_date:'2024-07-01'},{freshness_event_date:'2026-11-29T03:00:00Z'},{freshness_event_date:'2026-02-31'},{freshness_event_date:'2026-99-99'},
  {freshness_quote:'2026-11-28 The court did something never present in input.'},{freshness_source_url:'https://unknown.test/a'}])assert.equal(check({...verdict,...patch}),false,JSON.stringify(patch));
 const old={...source,url:'https://agency.test/2026/11/25/order'};assert.equal(check({...verdict,freshness_source_url:old.url},[old]),false);
 const recent={...source,url:'https://agency.test/2026/11/27/order',date:'2026-11-27T22:00:00Z',text:'2026-11-27T22:00:00Z The court granted release after a new hearing.'};
 assert.equal(check({freshness_event_date:recent.date,freshness_source_url:recent.url,freshness_quote:recent.text},[recent]),true);
 assert.equal(check({...verdict,freshness_quote:'The court granted release after a new hearing.'}),false,'undated assertion is not a time proof');
 const social={url:'https://x.com/official/status/1',text:'Today the court ordered release following a new hearing.',date:source.date};
 assert.equal(check({...verdict,freshness_source_url:social.url,freshness_quote:social.text},[social]),true);
 const chinese={...social,text:'11月28日，警方通报这起袭击案件出现新的逮捕进展。'};
 assert.equal(check({...verdict,freshness_source_url:chinese.url,freshness_quote:chinese.text},[chinese]),true);
 assert.equal(check({...verdict,freshness_source_url:chinese.url,freshness_quote:'2025年11月28日，警方通报这起袭击案件出现新的逮捕进展。'},[{...chinese,text:'2025年11月28日，警方通报这起袭击案件出现新的逮捕进展。'}]),false);
 assert.equal(check({...verdict,freshness_source_url:chinese.url,freshness_quote:chinese.text},[{...chinese,date:'2026-11-25T00:00:00Z'}]),false);
});

test('government affairs gets a primary category, while topic-only or invented political context does not',()=>{
 const local={title:'广东省纪委监委通报县委书记接受纪律审查和监察调查',summary:'广东省纪委监委公布调查通知。'};
 assert.equal(primaryPublicationSection('china',local,local),'中国政治');
 assert.equal(primaryPublicationSection('china',{title:'重庆学校公布开学安排'},local),'中国热门头条');
 assert.equal(primaryPublicationSection('china',local,{title:'重庆学校公布开学安排'}),'中国热门头条');
 assert.equal(primaryPublicationSection('us-politics',{title:'美国总统公布政策'}),'美国时政');
 const draft=buildReviewDraft({id:'1',text:local.title,created_at:new Date().toISOString(),media:[]},'等待审核');
 assert.equal(draft.category_name,'中国政治');assert.equal(draft.status,'draft');assert.equal(draft.visibility,'private');
});

test('cross-category publishing observes the target switch and keeps the canonical category ID',async t=>{
 const previous={base:process.env.SUPABASE_URL,key:process.env.SUPABASE_SERVICE_ROLE_KEY};
 process.env.SUPABASE_URL='https://category.test';process.env.SUPABASE_SERVICE_ROLE_KEY='fixture';
 t.after(()=>{for(const [key,value] of [['SUPABASE_URL',previous.base],['SUPABASE_SERVICE_ROLE_KEY',previous.key]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
 let enabled=false;const writes=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(new URL(url).pathname.endsWith('/categories'))return Response.json([{id:'canonical-politics',is_active:true,auto_publish:enabled}]);
  writes.push(JSON.parse(options.body));return Response.json([{id:'article'}]);
 });
 const body={title:'中国政治新闻',category_name:'中国政治',status:'published',source_created_at:new Date().toISOString()};
 await assert.rejects(publishArticle(body),/目标栏目未开放自动发布/);assert.equal(writes.length,0);
 enabled=true;assert.equal((await publishArticle(body)).id,'article');assert.equal(writes[0].category_id,'canonical-politics');
});

test('repair verification follows the paused deep-writing policy and does not double-dispatch producers',()=>{
 const workflow=readFileSync('.github/workflows/news-forward-fix-install.yml','utf8');
 assert.match(workflow,/NEWS_DEPTH_COMMISSION: "0"/);assert.match(workflow,/NEWS_REQUIRE_FRESHNESS_EVIDENCE: "1"/);
 assert.doesNotMatch(workflow,/\/dispatches/);
});

test('the production policy rejects pre-rollout boolean-only reviews, preserving manual workflow',t=>{
 const previous=process.env.NEWS_REQUIRE_FRESHNESS_EVIDENCE;process.env.NEWS_REQUIRE_FRESHNESS_EVIDENCE='1';t.after(()=>{if(previous===undefined)delete process.env.NEWS_REQUIRE_FRESHNESS_EVIDENCE;else process.env.NEWS_REQUIRE_FRESHNESS_EVIDENCE=previous;});
 const title='法院公布新裁定',content='文'.repeat(900),date=new Date().toISOString(),url='https://agency.test/current',text=`${date} The court issued a new release order.`;
 const base={title,content,ai_payload:{editorial_policy_version:EDITORIAL_POLICY_VERSION,editorial_depth:'standard',reviewed_content_sha256:contentDigest(title,content),lead_source_url:url,lead_source_created_at:date,lead_source_text_original:text,editorial_review:Object.fromEntries(['single_event','grounded','sufficient','analysis_grounded','court_status_correct','fresh_event','image_grounded','source_chain_complete'].map(k=>[k,true]))}};
 assert.equal(reviewedStoryReady(base),false);
 base.ai_payload.editorial_review={...base.ai_payload.editorial_review,freshness_event_date:date,freshness_source_url:url,freshness_quote:text};assert.equal(reviewedStoryReady(base),true);
 base.ai_payload.freshness_source={url,text,date};base.ai_payload.lead_source_url='https://agency.test/other-lead';base.ai_payload.lead_source_text_original='An older account of the same case.';assert.equal(reviewedStoryReady(base),true,'a verified secondary evidence post must survive promotion and publication');
});

test('unchanged editorial holds do not incur repeated paid drafting; new facts unlock review',()=>{
 const posts=[{source_text:'A new court filing.'}],story={ai_payload:{editorial_attempt:{policy_version:EDITORIAL_POLICY_VERSION,fingerprint:sourceFingerprint(posts),count:1,at:new Date(now-7200000).toISOString()},editorial_failure:{kind:'editorial_hold'}}};
 assert.equal(editorialRetryAllowed(story,posts,now),false);
 assert.equal(editorialRetryAllowed(story,[{source_text:'The court granted release. New order attached.'}],now),true);
 const query=promotionQuery(now);assert.match(query.or,/last_seen_at.gte.2026-11-27T21:30:00.000Z/);assert.match(query.or,/status.eq.approved/);assert.match(query.or,/lead_source_created_at/);
});

test('New York day accounting survives both daylight-saving boundaries',()=>{
 for(const [time,start,end] of [
  ['2026-03-08T18:00:00Z','2026-03-08T05:00:00.000Z','2026-03-09T04:00:00.000Z'],
  ['2026-11-01T18:00:00Z','2026-11-01T04:00:00.000Z','2026-11-02T05:00:00.000Z']]){
  const b=newYorkDayBounds(Date.parse(time));assert.equal(new Date(b.start).toISOString(),start);assert.equal(new Date(b.end).toISOString(),end);
 }
 const row={id:'a',title:'法院公布新裁定',content:'文'.repeat(900),status:'published',visibility:'public',published_at:'2026-11-28T18:00:00Z',category_name:'中国政治',metadata:{event_fingerprint:'event',reviewed_content_sha256:contentDigest('法院公布新裁定','文'.repeat(900)),lead_source_url:source.url,lead_source_text_original:source.text,lead_source_created_at:source.date,editorial_review:{...verdict,...Object.fromEntries(['single_event','grounded','sufficient','analysis_grounded','court_status_correct'].map(k=>[k,true]))}}};
 const r=dailyAcceptance([row,row,{...row,id:'b'},{...row,id:'c',content:'短稿',metadata:{}},{...row,id:'old',metadata:{first_published_at:'2026-11-20T18:00:00Z'}}],{now});
 assert.equal(r.public_unique_ids,3);assert.equal(r.qualified_new_events,1);assert.equal(r.duplicate_events,1);assert.equal(r.unverified,1);assert.equal(r.public_id_gap,97);assert.equal(r.qualified_gap,99);
 assert.equal(r.china_politics_public,2,'same-event cross-posting does not fill the category quota');
 const early={...row,published_at:'2026-11-28T06:00:00Z',metadata:{...row.metadata,lead_source_created_at:'2026-11-27T12:00:00Z',lead_source_text_original:'2026-11-27T12:00:00Z The court granted release after a new hearing.',editorial_review:{...row.metadata.editorial_review,freshness_event_date:'2026-11-27T12:00:00Z',freshness_source_url:'https://agency.test/current',freshness_quote:'2026-11-27T12:00:00Z The court granted release after a new hearing.'},lead_source_url:'https://agency.test/current'}};
 assert.equal(dailyAcceptance([early],{now}).qualified_new_events,1,'freshness is assessed at first publication, not hours later when the report runs');
});

test('canonical producers enable strict event checks without raising paid page caps',()=>{
 for(const file of ['ice-unified-pipeline.yml','china-hot-li-teacher-ingest.yml'])assert.match(readFileSync('.github/workflows/'+file,'utf8'),/NEWS_REQUIRE_FRESHNESS_EVIDENCE: "1"/);
 const pipeline=readFileSync('.github/workflows/ice-unified-pipeline.yml','utf8');assert.match(pipeline,/ICE_HIGH_RECALL_MAX_PAGES: "1"/);assert.match(pipeline,/ICE_HIGH_RECALL_RESULTS_PER_QUERY: "10"/);
});

import {queriesForRun,CHINESE_SEARCH_GROUPS,eligible} from './ice-high-recall-discovery.mjs';
import scope from '../netlify/functions/_shared/news-collection-scope.js';
test('Chinese keyword rotation replaces a query slot, preserving per-run request caps',()=>{
 const covered=new Set();
 for(let hour=0;hour<24;hour++){
  const queries=queriesForRun(hour*3600000);
  assert.equal(queries.length,[5,4,4,4][hour%4],'query budget is unchanged for every rotation slot');
  const chinese=queries.filter(query=>CHINESE_SEARCH_GROUPS.some(group=>query.startsWith(group)));
  assert.equal(chinese.length,1,'every run reserves exactly one Chinese keyword query');
  for(const query of chinese)for(const group of CHINESE_SEARCH_GROUPS)if(query.startsWith(group))covered.add(group);
 }
 assert.equal(covered.size,4);
 assert.equal(scope.US_STATES.length,50);
 for(const place of ['Ohio','Illinois','Massachusetts','Pennsylvania','Minnesota','Seattle','Chicago','Boston','District of Columbia']){
  const text=`A Chinese student was attacked in ${place}. Police announced an investigation.`;
  assert.equal(scope.collectionScope(text)?.key,'us-crime',place);
  assert.equal(eligible(text,[],{verified:false,public_metrics:{followers_count:2}}),true,'small witness accounts are leads, not publication approvals');
 }
 for(const text of ['A Chinese national was arrested in Nairobi, Kenya.','A Chinese student was arrested in Georgia.','A person named Zhang was photographed in Boston.'])assert.equal(scope.collectionScope(text),null,text);
});
