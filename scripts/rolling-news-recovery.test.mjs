import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatchdog,newsroomHealth} from '../netlify/functions/rolling-news-watchdog.mjs';
import {needsExpansion,requireCompleted,optionalSection,checkedJson,visionImage,imageInputFailure,recoverableLength} from './rolling-news.mjs';
import budget from '../netlify/functions/_shared/paid-api-budget.cjs';

const flagRows=[{control_key:'global',enabled:true},{control_key:'china_hot',enabled:true},{control_key:'us_news',enabled:true}];
const clock=Date.parse('2026-12-18T17:00:00Z');
const hb=lane=>({pipeline:'rolling-'+lane,run_at:new Date(clock-15*60000).toISOString(),failed:0,published:1,processed:1,details:{date:'2026-12-18',run:'42',combined:5,dueShortfall:8}});
function fixture({flags=flagRows,heartbeats=[],cooldown=[],notifications=[],token='',runs=[],status=200,source='netlify-health-monitor',verifyIdle=false,ready=[],publicRows=[{id:1}]}={}){
 const calls=[],records=[],alerts=[],requests=[];
 const wake=createWatchdog({now:()=>clock,log:()=>{},source,verifyIdle,getEnv:key=>key==='GITHUB_AUTOMATION_TOKEN'?token:'',fetcher:async(url,options)=>{
  requests.push({url,method:options.method||'GET'});
  return options.method==='POST'?{status:204}:{ok:status===200,status,json:async()=>({workflow_runs:runs})};
 },rest:async(table,options)=>{
  calls.push({table,options});
  if(table==='automation_controls')return flags;
  if(options.method==='POST'){(table==='automation_notifications'?alerts:records).push(options.body);return;}
  if(table==='automation_notifications')return notifications;
  if(table==='news_candidates')return ready;
  if(table==='articles')return publicRows;
  if(options.query.pipeline==='eq.rolling-watchdog')return cooldown;
  return heartbeats;
 }});
 return {wake,calls,records,alerts,requests};
}
test('production monitor works with fresh editing heartbeats and no external credential',async()=>{
 const f=fixture({heartbeats:['hot','regular','us'].map(hb)});
 assert.equal((await f.wake(null,{deploy:{context:'production'}})).status,204);assert.equal(f.records.length,0);assert.equal(f.alerts.length,0);assert.equal(f.requests.length,0);
});
test('collector heartbeat cannot disguise stopped editing; missing credentials are explicitly alerted',async()=>{
 const f=fixture({heartbeats:[hb('hot'),hb('regular'),{...hb('us'),pipeline:'rolling-us-collect'}]});
 await f.wake(null,{deploy:{context:'production'}});
 assert.deepEqual(f.records[0].details.missing,['us']);
 assert.equal(f.alerts[0].title,'新闻采编停摆');
 assert.equal(f.alerts[1].title,'新闻采编自动恢复受阻');assert.equal(f.requests.length,0);
});
test('monitor deduplicates notifications and resumes only the same idle workflow',async()=>{
 const f=fixture({token:'fixture-token'});
 await f.wake(null,{deploy:{context:'production'}});
 assert.equal(f.requests.filter(r=>r.method==='POST').length,1);
 assert.match(f.requests.at(-1).url,/rolling-news.yml\/dispatches$/);
 assert.equal(f.records.at(-1).details.outcome,'dispatched');
 const busy=fixture({token:'fixture-token',runs:[{status:'in_progress'}]});
 await busy.wake(null,{deploy:{context:'production'}});
 assert.equal(busy.requests.filter(r=>r.method==='POST').length,0);
 const invalid=fixture({token:'fixture-token',status:401});
 await invalid.wake(null,{deploy:{context:'production'}});
 assert.equal(invalid.requests.filter(r=>r.method==='POST').length,0);
 assert.match(invalid.alerts.at(-1).message,/401/);
 const repeated=fixture({cooldown:[{details:{outcome:'recovery_blocked'}}],notifications:[{id:1}]});
 await repeated.wake(null,{deploy:{context:'production'}});
 assert.equal(repeated.records.length,0);assert.equal(repeated.alerts.length,0);
 for(const options of [{flags:flagRows.map(x=>({...x,enabled:false}))}]){
  const paused=fixture(options);await paused.wake(null,{deploy:{context:'production'}});assert.equal(paused.records.length,0);assert.equal(paused.alerts.length,0);
 }
 const preview=fixture();await preview.wake(null,{deploy:{context:'deploy-preview'}});assert.equal(preview.calls.length,0);
});
test('zero published with quota deficit is a warning despite a successful runner',async()=>{
 const heartbeats=['hot','regular','us'].map(l=>({...hb(l),processed:2,published:0}));
 const health=newsroomHealth(heartbeats,['hot','regular','us'],clock);
 assert.equal(health.cycle.processed,6);assert.equal(health.cycle.published,0);assert.deepEqual(health.missing,[]);
 const f=fixture({heartbeats});await f.wake(null,{deploy:{context:'production'}});
 assert.equal(f.alerts[0].title,'新闻采编零发布');assert.equal(f.requests.length,0);
});
test('nested OpenAI 400 errors preserve diagnostic code and parameter without leaking URLs or keys',async()=>{
 await assert.rejects(checkedJson({ok:false,status:400,url:'https://api.openai.com/v1/responses',json:async()=>({error:{message:'Cannot download https://cdn.example/a?secret=x Bearer token-value sk-test-value',code:'invalid_image_url',param:'input[0].content[1].image_url'}})}),e=>e.providerCode==='invalid_image_url'&&imageInputFailure(e)&&!e.message.includes('token-value')&&!e.message.includes('cdn.example')&&!e.message.includes('sk-test-value'));
 assert.equal(imageInputFailure(Object.assign(new Error('invalid max_output_tokens'),{statusCode:400})),false);
});
test('vision binds bounded original image bytes instead of asking OpenAI to fetch a remote URL',async()=>{
 const png=Buffer.from([137,80,78,71,13,10,26,10,0]);
 let n=0;const encoded=await visionImage('https://pbs.twimg.com/media/photo.png',{fetcher:async()=>{n++;return new Response(png,{headers:{'content-type':'image/png'}})}});
 assert.equal(encoded,'data:image/png;base64,'+png.toString('base64'));assert.equal(n,1);
 for(const src of ['https://127.0.0.1/photo.png','https://pbs.twimg.com.evil.test/photo.png','http://pbs.twimg.com/photo.png'])await assert.rejects(visionImage(src,{fetcher:()=>assert.fail()}));
 await assert.rejects(visionImage('https://pbs.twimg.com/photo.png',{fetcher:async()=>new Response('bad',{headers:{'content-type':'image/png'}})}),/格式/);
 await assert.rejects(visionImage('https://pbs.twimg.com/photo.png',{maxBytes:8,fetcher:async()=>new Response(png,{headers:{'content-type':'image/png'}})}),/大小/);
});
test('inline image budget still reserves image tokens but does not charge base64 characters as text',()=>{
 const request=image_url=>({model:'gpt-4.1-mini',max_output_tokens:500,input:[{role:'user',content:[{type:'input_text',text:'JSON image review'},{type:'input_image',detail:'low',image_url}]}]});
 const small=budget.estimatePaidRequest('https://api.openai.com/v1/responses',request('data:image/png;base64,'+'A'.repeat(100)));
 const large=budget.estimatePaidRequest('https://api.openai.com/v1/responses',request('data:image/png;base64,'+'A'.repeat(4000000)));
 assert.equal(small.micros,large.micros);assert(small.micros>3000);
 assert.throws(()=>budget.estimatePaidRequest('https://api.openai.com/v1/responses',request('data:image/svg+xml;base64,AAAA')),/unpriced_inline_image/);
});

test('standard copy already at minimum does not commission another search and expansion',()=>{
 assert.equal(needsExpansion({body:'稿'.repeat(800),level:0},800,1500),false);
 assert.equal(needsExpansion({body:'稿'.repeat(799)+' '.repeat(5),level:0},800,1500),true);
 assert.equal(needsExpansion({body:'文'.repeat(3500),level:2},3500,5500),true);
});
test('an optional truncated section is discarded once, without accepting partial JSON',async()=>{
 let calls=0,notices=0;
 const generate=async()=>{calls++;requireCompleted({status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output:[]},3000);};
 assert.equal(await optionalSection(generate,()=>notices++),null);
 assert.equal(calls,1);assert.equal(notices,1);
 assert.throws(()=>requireCompleted({status:'incomplete',incomplete_details:{reason:'max_output_tokens'}},1200),{code:'OUTPUT_TRUNCATED'});
 assert.deepEqual(await optionalSection(async()=>({paragraphs:['事实']}),assert.fail),{paragraphs:['事实']});
 for(const reason of ['content_filter','other']){
  await assert.rejects(optionalSection(async()=>requireCompleted({status:'incomplete',incomplete_details:{reason}},3000),assert.fail),{code:'INCOMPLETE_RESPONSE'});
 }
 await assert.rejects(optionalSection(async()=>{throw Error('budget denied')},assert.fail),/budget denied/);
});

import {directEvidence,recoverableLookup} from './rolling-news.mjs';
test('only unresolved same-day source retrieval failures can be revisited once',()=>{
 const now=Date.parse('2026-12-19T19:05:00Z');
 const row={decision:'review_required',decision_reason:'两次检索未取得可引用来源',raw_payload:{web:true,created_at:'2026-12-19T05:00:00Z'}};
 assert.ok(recoverableLookup(row,now));
 for(const key of ['manual_editor_lock','editor_rejected','draft','lookup_rechecked_at','backlog_review']){
  assert.equal(recoverableLookup({...row,ai_payload:{[key]:true}},now),false);
 }
 for(const override of [{article_id:'published'},{decision:'retry'},{decision_reason:'不合格'},
  {raw_payload:{...row.raw_payload,web:false}},{raw_payload:{...row.raw_payload,created_at:'2026-12-19T04:59:59Z'}}]){
  assert.equal(recoverableLookup({...row,...override},now),false);
 }
});
test('direct evidence requires dated original page, never a title, other URL or social post',async()=>{
 const url='https://www.ice.gov/news/test',t={web:true,url,text:'12月19日'};
 const page={url,text:'December 19, 2026 '+ 'confirmed facts '.repeat(40)};
 for(const p of [null,{...page,text:'December 19, 2026'}, {...page,text:'no date '.repeat(90)},{...page,url:url+'2'}]){
  assert.equal(await directEvidence(t,async()=>p?[p]:[]),null);
 }
 assert.equal(await directEvidence({...t,web:false},async()=>assert.fail()),null);
 assert.deepEqual(await directEvidence(t,async links=>{assert.deepEqual(links,[url]);return [page]}),
 {text:url+'\n'+page.text,refs:[url],pages:[page]});
});

import {collectionStart,screeningReason,supplementNeeded} from './rolling-intake.mjs';
import {rejectLead} from './rolling-news.mjs';
test('rolling 24-hour discovery spans New York midnight and DST without accepting stale or future posts',()=>{
 for(const day of ['2026-03-08','2026-03-09','2026-11-01','2026-11-02']){
  const now=Date.parse(day+'T15:00:00Z');
  assert.equal(collectionStart(now-86400000,now),now-86400000);
  assert.equal(collectionStart(now-600000,now),now-600000);
  assert.equal(screeningReason('hot',{created_at:new Date(now-86400000).toISOString(),text:'警方通报一名司机被处罚'},now),'outside_24h');
  assert.equal(screeningReason('hot',{created_at:new Date(now-86399999).toISOString(),text:'警方通报一名司机被处罚'},now),'');
  assert.equal(screeningReason('hot',{created_at:new Date(now-86399999).toISOString(),text:'警方通报'},now),'off_scope');
  assert.equal(screeningReason('hot',{created_at:new Date(now+1).toISOString(),text:'警方通报一名司机被处罚'},now),'outside_24h');
 }
});
test('exclude syndicated lifestyle, promotion, overseas local stories and rhetoric',()=>{
 for(const text of ['冬季文旅活动点亮城市','冬季健康小贴士','助力企业创新创业，发布年度新品',
 '湖南某地专家支招，守护冬季菜篮子','文旅新体验吸引了许多游客','日本北海道东部发生地震','新加坡一家银行被罚款','商家限时优惠，扫码下单']){
  assert.ok(rejectLead('hot',{text,headline:text,web:true}),text);
 }
 for(const text of ['NO AMNESTY. https://t.co/sample','When your agency partners with ICE, the community is safer.','12 Days of Recaps: 20 arrested last July']){
  assert.ok(rejectLead('us',{text,user:'ICEgov'}),text);
 }
});
test('public interest developments still reach independent review',()=>{
 for(const text of ['理财平台暂停提现，多位用户投诉','吉林文旅活动期间有3名游客被困','教育部门启动学校供餐预算调整',
 '养老结算调研发现跨区支付存在困难','暴雨导致跨省高速入口限行','安徽市场监管部门要求召回一批食品','深圳工人集体罢工，要求结清欠薪',
 '美国公司在上海被查，警方通报案情']){
  assert.equal(rejectLead('hot',{text,web:true,headline:text}),false,text);
 }
 for(const text of ['ICE arrested a suspect in Virginia','A federal court blocked an executive order','特朗普政府同意启动小企业关税退款','ICE探员在纽约拘押一名男子']){
  assert.equal(rejectLead('us',{text}),false,text);
 }
});
test('empty queue refills after 15 minutes and diverse supplements stop at target',async()=>{
 const {collectionDue,leastRecentQueries}=await import('./rolling-intake.mjs');
 assert.equal(supplementNeeded(2,10,90),false);
 assert.equal(supplementNeeded(0,0,14),false);
 assert.equal(supplementNeeded(0,0,15),true);
 assert.equal(supplementNeeded(1,4,30),true);
 assert.equal(collectionDue(0,15),true);
 assert.equal(collectionDue(3,15),true);
 assert.equal(collectionDue(6,15),false);
 assert.deepEqual(leastRecentQueries(['a','b','c'],{a:50}),['b','c']);
});

import {copyKey} from './rolling-intake.mjs';
test('ignore links in duplicate posts without losing changed facts or a new date',()=>{
 const report='12月19日当地交通部门确认因降雪临时封闭10个高速公路入口，已开始除雪。';
 assert.equal(copyKey(report+' https://t.co/abc'),copyKey(report+' https://example.org/1'));
 assert.notEqual(copyKey(report),copyKey(report.replace('10个','8个')));
 assert.notEqual(copyKey(report),copyKey(report.replace('19日','20日')));
 assert.equal(copyKey('同一简短口号'),'');
});


test('X-only intake admits matching status identities and blocks legacy web candidates',async()=>{
 const {xOriginLead,xDeskQueries}=await import('./rolling-intake.mjs');
 const post={user:'whyyoutouzhele',id:'1234567890123456789',url:'https://x.com/whyyoutouzhele/status/1234567890123456789',text:'当日新闻'};
 assert.equal(xOriginLead(post),true);
 for(const patch of [
  {web:true},{url:'https://www.chinanews.com.cn/news/1234567890123456789'},
  {url:'https://x.com.evil.test/whyyoutouzhele/status/1234567890123456789'},
  {url:'https://x.com/whyyoutouzhele/status/5'},{user:'other'},{text:''},
  {url:'https://x.com/whyyoutouzhele'},{id:'hash'}
 ])assert.equal(xOriginLead({...post,...patch}),false);
 assert.equal(xDeskQueries.hotPrimary,'from:whyyoutouzhele');
 assert.match(xDeskQueries.regular,/审查调查/);
 assert.match(xDeskQueries.hotExtra,/from:Reuters/);
 assert.match(xDeskQueries.iceExtra,/from:AP/);
 for(const q of Object.values(xDeskQueries))assert.ok(q.length+32<512);
});


test('broad X searches discard undated commentary and promotional posts before paid editing',async()=>{
 const {xKeywordReason,xDeskQueries}=await import('./rolling-intake.mjs');
 const now=Date.parse('2026-12-19T15:00:00Z'),p=text=>({text,discovery:'x-keyword'});
 assert.equal(xKeywordReason(p('上海警方通报，侦破医保诈骗刑案17起'),now),'');
 assert.equal(xKeywordReason(p('12月19日，杭州地铁发生事故，部分站点封闭'),now),'');
 assert.ok(xKeywordReason(p('很多人以为欧洲的医保很好，其实并不是'),now));
 assert.ok(xKeywordReason(p('1936年12月18日发生了事故'),now));
 assert.equal(xKeywordReason({text:'欠薪现场',discovery:'x-account'},now),'');
 assert.match(xDeskQueries.hotExtra,/from:RFA_Chinese/);
});


test('X post expanded URLs can only serve as bounded evidence pointers',async()=>{
 const {xPostEvidenceLinks}=await import('./rolling-intake.mjs');
 const post={entities:{urls:[{expanded_url:'https://www.reuters.com/world/story/#section'},{expanded_url:'https://x.com/a/status/5'},{expanded_url:'http://example.com'},{expanded_url:'https://t.co/token'},{expanded_url:'https://www.reuters.com/world/story/'}]},note_tweet:{entities:{urls:[{unwound_url:'https://www.zaobao.com.sg/news/story'}]}}};
 assert.deepEqual(xPostEvidenceLinks(post),['https://www.zaobao.com.sg/news/story','https://www.reuters.com/world/story/']);
});


test('only a fresh X length hold with traceable evidence and an almost complete draft may be reopened once',()=>{
 const now=Date.parse('2026-12-19T15:00:00Z');
 const post={user:'Reuters',id:'1234567890123456789',url:'https://x.com/Reuters/status/1234567890123456789',text:'12月19日，具体新进展',created_at:'2026-12-19T12:00:00Z'};
 const row={decision:'review_required',decision_reason:'正文360字，要求400至1500字',raw_payload:post,ai_payload:{draft:{level:0,body:'中'.repeat(360)},evidence:{id:post.id,url:post.url,source:post.text,refs:['https://www.reuters.com/news/story'],pages:[{url:'https://www.reuters.com/news/story',text:'12月19日具体新进展。'.repeat(40)}]}}};
 assert.equal(recoverableLength(row,now),true);
 assert.equal(recoverableLength({...row,decision_reason:'正文700字，要求800至1500字',ai_payload:{...row.ai_payload,draft:{level:0,body:'中'.repeat(700)}}},now),false);
 for(const patch of [{manual_editor_lock:true},{editor_rejected:true},{backlog_review:true},{length_rework_used:true},{rework_length:true},{evidence:null},{draft:{level:0,body:'中'.repeat(300)}}])assert.equal(recoverableLength({...row,ai_payload:{...row.ai_payload,...patch}},now),false);
 assert.equal(recoverableLength({...row,decision_reason:'缺少可追溯的24小时新事实及原文日期'},now),false);
 assert.equal(recoverableLength({...row,raw_payload:{...post,web:true}},now),false);
 assert.equal(recoverableLength(row,now+86400000),false);
});


test('expired site credential does not block the existing GitHub gate from recovering with its job token',async()=>{
 const f=fixture({source:'github-operations-recovery',token:'fixture-token',cooldown:[{details:{outcome:'recovery_blocked',source:'netlify-health-monitor'}}],notifications:[{id:1}]});
 await f.wake(null,{deploy:{context:'production'}});
 assert.equal(f.requests.filter(r=>r.method==='POST').length,1);
 assert.equal(f.records.at(-1).details.source,'github-operations-recovery');
});


test('explicit recovery verification dispatches only a real idle workflow with pending X candidates',async()=>{
 const heartbeats=['hot','regular','us'].map(l=>({...hb(l),published:0}));
 const f=fixture({heartbeats,verifyIdle:true,ready:[{id:1}],token:'fixture-token'});
 await f.wake(null,{deploy:{context:'production'}});
 assert.equal(f.requests.filter(r=>r.method==='POST').length,1);
 assert.equal(f.records.at(-1).details.verification,true);
 assert.ok(f.alerts.some(a=>a.title==='新闻采编恢复链路验收'));
 for(const patch of [{ready:[]},{runs:[{status:'queued'}]},{cooldown:[{details:{outcome:'dispatched'}}]}]){
  const no=fixture({heartbeats,verifyIdle:true,ready:[{id:1}],token:'fixture-token',...patch});await no.wake(null,{deploy:{context:'production'}});assert.equal(no.requests.filter(r=>r.method==='POST').length,0);
 }
});

test('official announcement timestamp resolves an otherwise valid source review without guessing event times',async()=>{
 const {officialAnnouncementAudit,originalMediaEvidence}=await import('./rolling-evidence.mjs');
 const now=Date.parse('2026-12-20T02:41:00Z');
 const post={topic:6,user:'RFA_Chinese',text:'12月19日国务院食安办等四部门约谈哈尔滨市政府主要负责人，要求彻查濒死病猪非法屠宰销售事件。',url:'https://x.com/RFA_Chinese/status/1234567890123456789',created_at:'2026-12-19T16:46:50Z'};
 const page={url:'https://www.samr.gov.cn/xw/zj/art/2026/story.html',text:'发布时间：2026-12-19 11:35 信息来源：市场监管总局\n12月19日，针对哈尔滨市濒死病猪非法屠宰销售事件，国务院食安办、公安部、农业农村部、市场监管总局约谈哈尔滨市政府主要负责人。'};
 const draft={title:'四部门就濒死病猪非法屠宰销售事件约谈哈尔滨市政府主要负责人',body:'市场监管总局12月19日上午发布通报，国务院食安办等四部门约谈哈尔滨市政府主要负责人。'};
 const audit={pass:true,inScope:true,duplicate:false,new_development:true};
 const proof=officialAnnouncementAudit(audit,post,[page],draft,now);
 assert.equal(proof?.freshness_event_date,'2026-12-19T11:35:00+08:00');
 assert.equal(officialAnnouncementAudit(audit,post,[page],draft,now+2*3600000),null);
 for(const patch of [{pass:false},{duplicate:true},{new_development:false}])assert.equal(officialAnnouncementAudit({...audit,...patch},post,[page],draft,now),null);
 assert.equal(officialAnnouncementAudit(audit,post,[{...page,url:'https://www.rfa.org/story'}],draft,now),null);
 assert.equal(officialAnnouncementAudit(audit,post,[{...page,text:page.text.replace('发布时间：','新闻报道：')}],draft,now),null);
 assert.equal(officialAnnouncementAudit(audit,post,[page],{...draft,body:'昨天发生的案件仍在持续。'},now),null);
 const original={url:'https://www.rfa.org/story',text:'12月19日的新闻报道'.repeat(120)};
 assert.deepEqual(originalMediaEvidence(post,[original]),[original]);
 assert.deepEqual(originalMediaEvidence(post,[{...original,url:'https://rfa.org.evil.test/story'}]),[]);
 assert.deepEqual(originalMediaEvidence(post,[{...original,text:'一句话'}]),[]);
});
test('real hour of zero X publications dispatches the same idle workflow even when queue is empty',async()=>{
 const heartbeats=['hot','regular','us'].map(l=>({...hb(l),published:0,processed:0}));
 const f=fixture({heartbeats,publicRows:[],ready:[],token:'fixture-token'});
 await f.wake(null,{deploy:{context:'production'}});
 assert.ok(f.alerts.some(a=>a.title==='新闻采编持续零发布'));
 assert.equal(f.requests.filter(r=>r.method==='POST').length,1);
 assert.equal(f.records.at(-1).details.publicationStalled,true);
 for(const patch of [{runs:[{status:'queued'}]},{cooldown:[{details:{outcome:'dispatched'}}]},{heartbeats:heartbeats.map(x=>({...x,details:{...x.details,budgetDeferred:true}}))}]){
  const q=fixture({heartbeats,publicRows:[],token:'fixture-token',...patch});
  await q.wake(null,{deploy:{context:'production'}});
  assert.equal(q.requests.filter(r=>r.method==='POST').length,0);
 }
});

test('explicit new publisher date is retained, update time is not; close but materially different headline is independent',async()=>{
 const {articleText}=await import('./rolling-evidence.mjs');
 const {dateSources,sameRollingHeadline,recoverableDateHold,verifyArticlePage}=await import('./rolling-news.mjs');
 const content='<meta property="article:published_time" content="2026-12-19T14:35:00+08:00"><meta property="article:modified_time" content="2026-12-20T14:35:00+08:00"><article><p>'+'有根据的事实。'.repeat(80)+'</p></article>';
 const text=articleText(content);
 assert.match(text,/Published: 2026-12-19T14:35:00\+08:00/);assert.doesNotMatch(text,/2026-12-20/);
 assert.equal(dateSources({url:'https://x.com/test/status/1',text:'Dec. 19 new ruling'},[]).length,1);
 assert.equal(sameRollingHeadline('四部门挂牌督办哈尔滨屠宰事件','四部门约谈哈尔滨屠宰事件'),false);
 assert.equal(sameRollingHeadline('四部门就哈尔滨屠宰事件约谈市政府','四部门就哈尔滨屠宰事件约谈市政府。'),true);
 const {sameDayRetell}=await import('./rolling-news.mjs');
 assert.equal(sameDayRetell('美国众议院无异议通过AI芯片出口控制法案，现送总统签署','美国参议院全票通过芯片出口管制法案，众议院21日晚待表决'),true);
 assert.equal(sameDayRetell('宜信创始人唐宁夫妇被批准逮捕，北京警方全力追赃挽损','北京警方批准逮捕宜信实控人唐宁及妻子，追赃挽损工作持续推进'),true);
 assert.equal(sameDayRetell('上海清退非合规网约车引发司机挑单和乘客打车难','上海虹桥站多区域网约车难打，部分乘客等待超一小时后情绪崩溃'),true);
 assert.equal(sameDayRetell('贵州原厅官徐刘蔚被开除党籍公职，涉巨额受贿移送审查','贵州市场监管局原委员徐刘蔚被“双开”，涉嫌犯罪移送审查'),true);
 assert.equal(sameDayRetell('贵州原厅官徐刘蔚被开除党籍公职，涉巨额受贿移送审查','贵州市场监管局原党组成员徐刘蔚被开除党籍公'),true);
 assert.equal(sameDayRetell('美国众议院无异议通过AI芯片出口控制法案，现送总统签署','移民局就南加州芯片失窃案发出扣留'),false);
 assert.equal(sameDayRetell('美国众议院无异议通过AI芯片出口控制法案，现送总统签署','英伟达总裁承认部分芯片非法流入中国，美国加强出口管控'),false);
 assert.equal(sameDayRetell('吉林省委常委邱江接受审查调查','江西省委原常委卢小青正接受审查调查'),false);
 assert.equal(sameDayRetell('特朗普签署公告，明年起美国无烟煤进口关税提升至100%','特朗普延长调查期限，继续查2020年选举'),false);
 assert.equal(sameDayRetell('《沙丘3》中国首映礼取消，因服装设计师称灵感源自达赖喇嘛','《复仇者联盟：末日》中国首映首日票房达2.61亿，退票超百万张'),false);
 assert.equal(sameDayRetell('美国移民局特别行动组完成专业训练，随时准备展开执法行动','路透称休斯敦本周是移民局执法重点'),false);
 const raw_payload={url:'https://x.com/Reuters/status/123',id:'123',user:'Reuters',text:'Direct report',created_at:'2026-12-19T13:00:00Z',linked_urls:['https://www.reuters.com/story']};
 const held={raw_payload,decision:'review_required',decision_reason:'原帖和已取得原文均无可供核对的日期，停止付费写稿'};
 assert(recoverableDateHold(held,Date.parse('2026-12-19T14:00:00Z')));
 assert(!recoverableDateHold({...held,ai_payload:{date_rework_used:true}},Date.parse('2026-12-19T14:00:00Z')));
 const url='https://trrb.net/hot-headlines/rolling-hot-123',title='真实新闻标题已正式发布';
 assert(await verifyArticlePage(url,title,async()=>new Response('<title>'+title+'</title>',{headers:{'content-type':'text/html'}})));
 assert(!await verifyArticlePage(url,title,async()=>new Response('<title>唐人日报首页</title>',{headers:{'content-type':'text/html'}})));
 assert(!await verifyArticlePage('https://trrb.net.evil.test/hot-headlines/rolling-hot-123',title,assert.fail));
});

test('US Eastern byline date does not expire at UTC midnight',async()=>{
 const {datedAction,articleText}=await import('./rolling-evidence.mjs');
 const {dateSources}=await import('./rolling-news.mjs');
 const {intakeReason}=await import('./rolling-intake.mjs');
 const post={topic:1,user:'thehill',text:'Thune calls Heritage Foundation president ill-informed after criticism',url:'https://x.com/thehill/status/123',created_at:'2026-12-19T22:06:00Z'};
 const page={url:'https://thehill.com/homenews/senate/story',text:articleText('<article><div>12/19/26 3:53 PM ET</div><p>Senate Majority Leader John Thune responded Saturday afternoon to criticism of his leadership.</p></article>')};
 assert.equal(intakeReason('us',post),'');
 assert.equal(dateSources(post,[page]).length,1);
 const proof={new_development:true,pass:true,inScope:true,duplicate:false,freshness_event_date:'2026-12-19',freshness_source_url:page.url,freshness_quote:page.text.replace(/\s+/g,' ')};
 assert(datedAction(proof,post,[page],Date.parse('2026-12-20T03:10:00Z')));
 assert(!datedAction(proof,post,[page],Date.parse('2026-12-20T06:00:00Z')));
 assert(!datedAction({...proof,freshness_quote:proof.freshness_quote+' fabricated'},post,[page],Date.parse('2026-12-20T03:10:00Z')));
});

test('an old arrest poster does not take the slot a same-night wire story needs',async()=>{
 const {intakeReason}=await import('./rolling-intake.mjs');
 const now=Date.parse('2026-12-22T05:50:00Z');
 assert.equal(intakeReason('us',{user:'EROLosAngeles',text:'ICE Los Angeles arrested criminal illegal alien Iurii Medvedev, 31, of the Russia, Dec. 18. He is in ICE custody pending removal.'},now),'stale_arrest');
 assert.equal(intakeReason('us',{user:'Reuters',text:'Democratic lawmakers questioned the legal basis for the reported sale of the Red Cross headquarters by the Trump administration.'},now),'');
 assert.equal(intakeReason('us',{user:'ICEgov',text:'He was arrested Dec. 18 and a judge sentenced him Dec. 22.'},now),'');
});

test('a rejected image is excluded and expressly curated licensed archival portrait can be used',async()=>{
 const {findRollingCover}=await import('./rolling-news.mjs');
 const first='https://pbs.twimg.com/media/irrelevant.jpg';
 const curated={url:'https://upload.wikimedia.org/wikipedia/commons/test.jpg',caption:'资料图，美国参议院官方肖像',source_page:'https://commons.wikimedia.org/wiki/File:Test.jpg',license:'Public domain'};
 const t={img:[first],user:'test',url:'https://x.com/test/status/1'};
 const options={fetcher:async()=>new Response('image',{headers:{'content-type':'image/jpeg'}}),sourceImages:async()=>[],approvedCover:curated};
 assert.equal((await findRollingCover(t,null,options))[0],first);
 assert.deepEqual(await findRollingCover(t,null,{...options,exclude:new Set([first])}),[curated.url,curated.caption]);
 assert.equal(await findRollingCover(t,null,{...options,exclude:new Set([first,curated.url])}),undefined);
 assert.equal(await findRollingCover(t,null,{...options,exclude:new Set([first]),approvedCover:{...curated,license:'unknown'}}),undefined);
});
test('a quiet refill cannot erase real articles from the first wave of the same workflow',()=>{
 const lanes=['hot','regular','us'];
 const first=lanes.map(hb),second=first.map(r=>({...r,processed:0,published:0,details:{...r.details,refillPass:true}}));
 const status=newsroomHealth([...second,...first,...first],lanes,clock);
 assert.equal(status.cycle.published,3);assert.equal(status.cycle.processed,3);
});

test('site HTTP 401 backoff keeps operations recovery available, no dispatch when an editor is active',async()=>{
 const cooldown=[{run_at:new Date(clock-2*3600000).toISOString(),details:{outcome:'recovery_blocked',source:'netlify-health-monitor',awaitingOperations:true,deploy:''}}];
 for(const source of ['netlify-health-monitor','github-operations-recovery']){
  const f=fixture({source,cooldown,token:'fixture-token'});
  await f.wake(null,{deploy:{context:'production'}});
  assert.equal(f.requests.length,source==='netlify-health-monitor'?0:2);
  assert.equal(f.records.at(-1).details.outcome,source==='netlify-health-monitor'?'awaiting_operations':'dispatched');
 }
});
test('operations can retry the read but never an ambiguous dispatch',async()=>{
 const requests=[],records=[];
 const wake=createWatchdog({source:'github-operations-recovery',now:()=>clock,log:()=>{},getEnv:()=> 'fixture-token',
  rest:async(table,opts)=>{
   if(table==='automation_controls')return flagRows;
   if(table==='automation_logs'&&opts.method==='POST')records.push(opts.body);
   return [];
  },
  fetcher:async(url,opts)=>{
   requests.push(opts.method||'GET');
   if(requests.length===1||opts.method==='POST')throw Error('fetch failed');
   return {ok:true,json:async()=>({workflow_runs:[]})};
  }});
 await wake(null,{deploy:{context:'production'}});
 assert.deepEqual(requests,['GET','GET','POST']);
 assert.equal(records.at(-1).details.outcome,'recovery_blocked');
});
test('literal date spellings, local midnight, old years, unsupported times and publisher metadata',async()=>{
 const {datedAction,datedPassages}=await import('./rolling-evidence.mjs');
 const {dateSources}=await import('./rolling-news.mjs');
 function check(text,created_at,topic,date,patch={}){
  const source={text,created_at,topic,url:'https://x.com/report/status/123'};
  return datedAction({new_development:true,freshness_source_url:source.url,freshness_event_date:date,freshness_quote:text,...patch},source,[],Date.parse(created_at)+60000);
 }
 const at='2026-12-20T06:00:00Z';
 for(const day of ['2026/12/20','12月20号','2026年12月20日','Dec. 20, 2026']){
  const text=day+'，民政部门宣布增加为困难居民发放的临时救助金。';
  assert(check(text,at,6,'2026-12-20'),day);
  assert.equal(datedPassages({text,url:'https://x.com/news/status/1'}).length,1);
  assert(!check(text,at,6,'2026-12-20',{freshness_quote:text+'伪造'}));
  assert(!check(text,at,6,'2026-12-20T02:13:00Z'));
 }
 assert(!check('2025年12月20号，民政部门宣布为困难居民发放临时救助金。',at,6,'2026-12-20'));
 assert(check('今日，铁路部门宣布恢复因大雪临时停运的部分列车。','2026-12-20T17:30:00Z',6,'2026-12-21'));
 assert(check('Today, the Senate passed the rail funding bill.','2026-12-21T01:10:00Z',1,'2026-12-20'));
 assert(!check('Today, the Senate passed the rail funding bill.','2026-12-21T01:10:00Z',1,'2026-12-21'));
 assert.equal(dateSources({text:'此前的活动'},[{text:'Published: '+at+'\n没有交代事情发生时间。'}]).length,0);
});
