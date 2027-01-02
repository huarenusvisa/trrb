import test from 'node:test';
import assert from 'node:assert/strict';
import {runPool,runDesks} from './rolling-pool.mjs';
import {publicationQueue,runNewsroom,collectionWindow,collectionProgress,refillRequired,teacherLatestWindow} from './rolling-news.mjs';
import {readFileSync} from 'node:fs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const quiet=()=>{};
function queue(lane,n,extra={}){
 return {lane,rows:Array.from({length:n},(_,i)=>lane+i),details:{},maxAttempts:24,
  eligible:()=>true,remaining:()=>100,keys:r=>[r],edit:tick,
  stopAll:e=>e.code==='NEWS_BUDGET_DEFERRED',failed:()=>{},error:assert.fail,...extra};
}
test('any desk alone can occupy six slots, never seven',async()=>{
 for(const lane of ['hot','regular','us']){
  let active=0,high=0;
  const d=queue(lane,12,{edit:async()=>{high=Math.max(high,++active);await tick();active--}});
  await runPool([d],quiet);
  assert.deepEqual([high,d.details.workers,d.details.assigned],[6,6,12]);
 }
});
test('fair initial share, then reclamation and one publication at a time',async()=>{
 const calls=[],serialize=publicationQueue();
 let active=0,high=0;
 const edit=async r=>{calls.push(r);await tick();await serialize(async()=>{high=Math.max(high,++active);await tick();active--})};
 const desks=[queue('hot',18,{edit}),queue('regular',1,{edit}),queue('us',2,{edit})];
 const {peak}=await runPool(desks,quiet);
 assert.deepEqual(calls.slice(0,6),['hot0','regular0','us0','hot1','us1','hot2']);
 assert.equal(desks[0].details.workers,6);
 assert.deepEqual([peak,high,calls.length,new Set(calls).size],[6,1,21,21]);
});
test('skip ineligible material, avoid duplicate paid work across desks and honor attempts',async()=>{
 const calls=[],edit=async r=>{calls.push(r);await tick()};
 await runPool([queue('hot',3,{edit,eligible:r=>r!=='hot0',maxAttempts:1}),
  queue('us',0,{edit,rows:['hot1','us1']}),queue('regular',0)],quiet);
 assert.deepEqual(calls,['hot1','us1']);
});
test('reserve final quota slot and release it after a hold',async()=>{
 let left=1,started=0;
 const d=queue('hot',10,{remaining:()=>left,edit:async()=>{started++;await tick();if(started>1)left--}});
 await runPool([d],quiet);
 assert.deepEqual([started,left,d.details.workers],[2,0,1]);
});
test('budget deferral stops new assignments across desks and settles in-flight items',async()=>{
 let done=0;
 const d=queue('hot',12,{edit:async()=>{throw Object.assign(Error('budget'),{code:'NEWS_BUDGET_DEFERRED'})}});
 const e=queue('us',12,{edit:async()=>{await tick();done++}});
 const {stopped}=await runPool([d,e],quiet);
 assert(stopped);assert.equal(done,3);assert.equal(d.details.assigned+e.details.assigned,6);
});
test('an empty, disabled or failed desk does not strand others or suppress reporting',async()=>{
 let finalized=0;
 async function* desk(q){try{if(!q)return;if(q==='fail')throw Error('offline');yield q}finally{finalized++}}
 const hot=queue('hot',10);
 await assert.rejects(runDesks([desk(null),desk('fail'),desk(hot)],quiet),/offline/);
 assert.equal(finalized,3);assert.equal(hot.details.assigned,10);
 await assert.rejects(runNewsroom(['shared','edit','hot','hot']),/invalid/);
});
test('workflow has one shared editor that keeps the budget and freshness gates',()=>{
 const y=readFileSync(new URL('../.github/workflows/rolling-news.yml',import.meta.url),'utf8');
 assert.equal(y.match(/rolling-news\.mjs shared cycle/g)?.length,1);
 assert.equal(y.match(/rolling-news\.mjs shared edit/g)?.length,1);
 assert.doesNotMatch(y,/matrix\.lane/);
 assert.match(y,/NEWS_BUDGET_ENFORCE: '1'/);
 assert.match(y,/NEWS_REQUIRE_FRESHNESS_EVIDENCE: '1'/);
 assert.match(y,/steps.budget.outputs.collect/);
});

test('李老师每三小时采集，窗口盖住上一班',()=>{
 const now=Date.parse('2026-12-21T07:43:00Z');
 const w=teacherLatestWindow(now);
 assert.equal(w.end,now);
 assert.equal(now-w.start,225*60000);
 const y=readFileSync(new URL('../.github/workflows/rolling-news.yml',import.meta.url),'utf8');
 assert.match(y,/cron: '\*\/12 \* \* \* \*'/);
});
test('truncated X results advance, then resume new posts without resetting the window',()=>{
 const now=Date.parse('2026-12-19T22:00:00Z'),key='test';
 const first=collectionWindow([],key,now);
 const older=now-3600000;
 const partial=collectionProgress(first,older,true,key);
 const next=collectionWindow([{details:{feeds:{[key]:partial}}}],key,now+1800000);
 assert.equal(next.end,older);assert.equal(next.feedAt,now);
 const done=collectionProgress(next,Infinity,false,key);
 const after=collectionWindow([{details:{feeds:{[key]:done}}}],key,now+3600000);
 assert.equal(after.start,now-600000);assert.equal(after.end,now+3600000);
});
test('refill shortages in same cycle, but never bypass budget or deadline',()=>{
 const now=Date.now(),deadline=now+15*60000;
 const first=[{pipeline:'rolling-hot',details:{available:3,assigned:3,dueShortfall:45}}];
 assert(refillRequired(first,[],now,deadline));
 assert(!refillRequired(first,[],now,now+1000));
 assert(!refillRequired(first,[{details:{budgetDeferred:true}}],now,deadline));
 assert(!refillRequired([{pipeline:'rolling-hot',details:{available:12,assigned:4,dueShortfall:45}}],[],now,deadline));
});
import {recoverPublication} from './rolling-news.mjs';
import {passages,composeStandard,repairable,bindPassage,relatedCoverage} from './rolling-standard.mjs';
const empty=[{processed:6,published:0,details:{dueShortfall:3}}];
test('zero actually alerts before replenishment and reports only live recovery',async()=>{
 const events=[];
 const result=await recoverPublication(empty,{warning:quiet,withinTime:()=>true,canCollect:async()=>true,notify:async(m,d)=>events.push(d.phase),collect:async()=>events.push('collect'),edit:async()=>{events.push('edit');return [{published:1,details:{liveVerifiedUrls:['https://example.org/story']}}]}});
 assert.deepEqual(events,['first','collect','edit','recovered']);assert.equal(result.verified.length,1);
});
test('zero stops after one automatic re-edit and never buys intake on manual runs or budget pause',async()=>{
 const events=[],options={warning:quiet,withinTime:()=>true,manual:true,canCollect:assert.fail,collect:assert.fail,notify:async(m,d)=>events.push(d.phase),edit:async()=>{events.push('edit');return empty;}};
 await recoverPublication(empty,options);
 await recoverPublication([{...empty[0],details:{dueShortfall:1,budgetDeferred:true}}],options);
 await recoverPublication([{published:1,details:{}}],options);
 await recoverPublication([{published:0,details:{dueShortfall:0}}],options);
 assert.deepEqual(events,['first','edit','exhausted','first','verification']);
});
test('only attributable X statement can bind exact posting time; no override for duplicates or manual holds',()=>{
 const now=Date.now(),t={user:'sample',id:'123',url:'https://x.com/sample/status/123',created_at:new Date(now-60000).toISOString(),topic:1,text:'我已向纽约州总检察长慈善局提交举报，要求查明慈善募捐的资金去向、账目情况与捐款人的意愿是否一致。这只是请求查证。'};
 const row={raw_payload:t,decision:'retry',decision_reason:'标题修订未通过',ai_payload:{draft:{body:'稿件',level:0},evidence:{...t,source:t.text,pages:[]}}};
 assert(repairable(row,now));for(const flag of ['manual_editor_lock','indexed_rework','editor_rejected'])assert(!repairable({...row,ai_payload:{...row.ai_payload,[flag]:true}},now));
 const a={pass:true,duplicate:false,inScope:true,new_development:true,event_index:0,event_kind:'statement',statement_reporting:true};
 const bind=b=>bindPassage({...a,...b},passages(t,[]),t,[],now);
 assert.equal(bind({}).freshness_event_date,t.created_at);
 for(const b of [{pass:false},{duplicate:true},{event_index:2},{event_kind:'action'}])assert(!bind(b).freshness_event_date);
});
test('source-indexed editor only keeps grounded sections and sees full related articles',async()=>{
 const t={text:'四川安全检查通报情况'+ '甲'.repeat(900),url:'https://x.com/sample/status/1',topic:6};
 const d=await composeStandard(t,[],async()=>({title:'新闻',summary:'摘要',en:'report',tags:[],sections:[{refs:[0],text:'甲'.repeat(810)},{refs:[9],text:'无效'}]}),'');
 assert.equal(d.body.length,810);assert.equal(d.level,0);
 assert.equal(relatedCoverage(t,[{title:'四川安全检查',content:'正文'}])[0].body,'正文');
});
test('near-complete draft can recover a missed dated detail without copying invented references',async()=>{
 const {addOmissions}=await import('./rolling-standard.mjs');
 const t={url:'https://x.com/news/status/1',text:'日期和编号应当互相印证。\n检查人员发现登记号码与日期次序相反。\n企业无法提供相邻编号的文书。\n当地已完成隐患整改。'};
 const p='检查人员要求企业出示编号相邻的两份文书，企业未能提供，登记日期也与排列次序不符。';
 const body='甲'.repeat(360);
 const reply={additions:[{refs:[12],after:0,text:'乙'.repeat(45)},{refs:[1,2],after:0,text:p}]};
 assert.equal(await addOmissions(body,t,[],async()=>reply),body+'\n\n'+p);
 assert.equal(await addOmissions('甲'.repeat(450),t,[],assert.fail),'甲'.repeat(450));
 const {shortExpandInstruction}=await import('./rolling-standard.mjs');
 const note=shortExpandInstruction(673);
 assert.match(note,/不得退稿/);
 assert.match(note,/跟帖/);
 assert.match(note,/截帧/);
 assert.match(note,/当地部门/);
});
test('dated X complaint can use the exact post when the event kind is omitted but never for an action or an older date',()=>{
 const now=Date.parse('2026-12-20T04:10Z'),t={user:'sample',id:'101',url:'https://x.com/sample/status/101',created_at:'2026-12-19T23:29:00Z',topic:1,text:'我已正式向纽约州总检察长慈善局举报，并请查证这笔公益捐款的最终用途和账目情况是否符合捐赠者当初的意愿。只要求查证。'};
 const a={pass:true,duplicate:false,inScope:true,new_development:true,event_index:0,statement_reporting:true,freshness_source_url:t.url,freshness_event_date:'2026-12-19'};
 const bind=opts=>bindPassage({...a,...opts},passages(t,[]),t,[],now);
 assert.equal(bind({}).freshness_event_date,t.created_at);
 for(const override of [{event_kind:'action'},{freshness_event_date:'2026-12-17'},{statement_reporting:false},{duplicate:true}])assert.notEqual(bind(override).freshness_event_date,t.created_at);
});
test('prevents invented authorities and future reports without blocking a planned event',async()=>{
 const {sourceGap}=await import('./rolling-standard.mjs');
 const lapse=body=>sourceGap({body},{topic:6,text:'我本人曾被骗。'},[],Date.parse('2026-12-19T14:00Z'));
 assert(lapse('2026年12月27日，最高人民检察院官方网站发布消息。'));
 assert(lapse('相关负责人当日表示将加强监管。'));
 assert(!lapse('2026年12月27日将发布公告。'));
});
test('ICE canonical routes require live title and body, and a retry verifies without republishing',async()=>{
 const {verifyArticlePage,retryVerification,recoveryState}=await import('./rolling-news.mjs');
 const url='https://trrb.net/ice/rolling-us-12345',title='移民执法部门公布调查结果',lead='周五，执法部门公布了最新的调查结果。';
 const fetcher=async()=>new Response('<title>'+title+'</title><article>'+lead+'</article>',{headers:{'content-type':'text/html'}});
 assert(await verifyArticlePage(url,title,fetcher,lead));
 assert(!await verifyArticlePage(url,title,fetcher,'其他文章的首段'));
 const rows=[{published:1,details:{recheck:[{url,title,lead}],liveVerificationPending:[url]}}];
 assert(recoveryState(rows).unverified);
 await retryVerification(rows,(u,t,_,b)=>verifyArticlePage(u,t,fetcher,b));
 assert.deepEqual(recoveryState(rows).verified,[url]);assert.equal(recoveryState(rows).published,1);
});
test('rejects impossible weekdays and internal attribution markup',async()=>{
 const {sourceGap}=await import('./rolling-standard.mjs');
 const reason=body=>sourceGap({body},{topic:0,text:'原帖'},[],Date.parse('2026-12-20T04:00Z'));
 assert(reason('2026年12月19日星期五'));assert(!reason('2026年12月19日星期六'));assert(reason('（来源：报纸，第8引文）'));
});
import {rotateFeeds,thinPool,companionPosts} from './rolling-supply.mjs';
import {weekdayLead,datedAction} from './rolling-evidence.mjs';
test('rotate new and effective X groups, enforce cooling and top up a pool with fewer than six stories',()=>{
 const now=Date.now(),old=now-3600000;
 const history=[{details:{xQueryAttempts:{a:old,b:old,c:now},feedResult:{a:{read:20,added:1},b:{read:10,added:6}}}}];
 assert.deepEqual(rotateFeeds(['a','b','c','d'],history,now,3),['d','b','a']);
 assert(thinPool([{details:{available:5,dueShortfall:1}}]));
 assert(!thinPool([{details:{available:6,dueShortfall:1}}]));
});
test('reuse matching X background but never date from it or include an editor hold',()=>{
 const now=Date.now(),t={id:'123',user:'a',url:'https://x.com/a/status/123',created_at:new Date(now-1e4).toISOString(),text:'Airport immigration passenger records lawsuit filed federal'};
 const p={...t,id:'124',user:'b',url:'https://x.com/b/status/124',text:t.text+' The records were collected across all flights.'};
 assert.equal(companionPosts(t,[{raw_payload:p}],now)[0].context_only,true);
 assert.deepEqual(companionPosts(t,[{raw_payload:p,ai_payload:{manual_editor_lock:true}},{raw_payload:t}],now),[]);
});
test('weekday date requires same-day original publication, matching X link, live attribution and exact supported quote',()=>{
 const now=Date.parse('2026-12-20T04:20Z'),url='https://thehill.com/news/story/';
 const t={id:'123',topic:1,user:'thehill',url:'https://x.com/thehill/status/123',linked_urls:[url],created_at:'2026-12-20T01:00:02Z',text:'Response'};
 const p={url,text:'Published: 2026-12-20T00:34:13+00:00\nA government spokesperson demanded an apology Saturday after the committee published additional information about the action.\n'+'f'.repeat(900)};
 const m=weekdayLead(t,p,now);
 assert.equal(m.freshness_event_date,'2026-12-19');
 const a={...m,pass:true,inScope:true,duplicate:false,new_development:true};
 assert(datedAction(a,t,[p],now));assert(!datedAction({...a,freshness_quote:m.freshness_quote+' invented'},t,[p],now));
 for(const text of [p.text.replace('Saturday','last Saturday'),p.text.replace('Saturday','Friday'),p.text.replace('Published:','Updated:'),p.text.replace('12-20','12-13')])assert(!weekdayLead(t,{...p,text},now));
 assert(!weekdayLead({...t,linked_urls:[]},p,now));
});
test('a refused optional X expansion cannot stall six editors or trigger repeated reads',async()=>{
 const {optionalX}=await import('./rolling-supply.mjs');
 const state={},completed=[];
 let calls=0;
 const read=async()=>{calls++;throw Object.assign(Error('NEWS_BUDGET_DEFERRED'),{code:'NEWS_BUDGET_DEFERRED'})};
 await runPool([queue('hot',18,{edit:async r=>{await optionalX(read,state);completed.push(r);}})],quiet);
 assert(state.xSupplementPaused);assert(calls<=6);assert.equal(completed.length,18);
 await assert.rejects(optionalX(async()=>{throw Error('unrelated')},{}),/unrelated/);
});
test('retry only an internally contradictory scope finding',async()=>{
 const {scopeMismatch}=await import('./rolling-supply.mjs');
 const review={inScope:false,pass:true,duplicate:false,new_development:true,reason:'符合时效和报道范围。'};
 assert(scopeMismatch(review));
 for(const change of [{reason:'不符合报道范围。'},{pass:false},{duplicate:true},{inScope:true}])assert(!scopeMismatch({...review,...change}));
});

test('state AG announcement of federal action can document a statement, not yesterday’s filing',async()=>{
 const {officialStatementLead,intakeReason}=await import('./rolling-intake.mjs');
 const {datedAction}=await import('./rolling-evidence.mjs');
 const t={topic:1,id:'123',url:'https://x.com/Okla_OAG/status/123',user:'Okla_OAG',created_at:new Date(Date.now()-600000).toISOString(),text:'I am the first state Attorney General to bring an action under the Transparency Act II, but surely not the last. The people deserve transparency.'};
 assert(officialStatementLead(t));assert.equal(intakeReason('us',t),'');
 assert(!officialStatementLead({...t,user:'random'}));
 assert(!officialStatementLead({...t,text:'Last year '+t.text}));
 const a={new_development:true,statement_reporting:true,freshness_source_url:t.url,freshness_quote:t.text,freshness_event_date:t.created_at};
 assert(datedAction(a,t));assert(!datedAction({...a,statement_reporting:false},t));
 assert(!datedAction({...a,freshness_quote:'an invented first person announcement of a court ruling'},t));
});

test('X account reads are metered once for missing authors, never inferred or charged for filtered posts',async()=>{
 const {authorCache,collectAuthors}=await import('./rolling-supply.mjs');
 const {requestEstimate,responseCost}=await import('./news-cost-model.mjs');
 const now=Date.now();
 const history=[{details:{xAuthorLookups:{'1':{username:'one',at:now-600000},'2':{username:'old',at:now-14400000},'4':{username:'bad!',at:now}}}}];
 const cache=authorCache(history,now), state={};
 assert.deepEqual([...cache.keys()],['1']);
 const requested=[];
 const lookup=async ids=>{requested.push(ids);return {data:[{id:'2',username:'two'},{id:'5',username:'unrequested'}]}};
 const posts=['1','2','2','3'].map(author_id=>({author_id}));
 const result=await collectAuthors(posts,cache,state,lookup,now);
 assert.deepEqual([...result],[['1','one'],['2','two']]);assert.equal(state.xMissingAuthors,1);
 await collectAuthors(posts.slice(0,3),cache,state,lookup,now);
 await collectAuthors([],cache,state,lookup,now);
 assert.deepEqual(requested,[['2','3']]);assert.equal(state.xAuthorCacheHits,3);
 assert.equal(requestEstimate('https://api.x.com/2/tweets/search/recent?max_results=10&expansions=attachments.media_keys').micros,50000);
 const users=requestEstimate('https://api.x.com/2/users?ids=2,3');
 assert.equal(users.micros,20000);assert.equal(responseCost(users,{data:[{id:'2'}]}).micros,10000);
 await assert.rejects(collectAuthors([{author_id:'?'}],cache,state,lookup,now),/invalid X author/);
});

test('read-only X balance is private, once per day and cannot grant collection credit',async()=>{
 const {reconcileReader}=await import('./rolling-supply.mjs');
 const {createBudgetFetch}=await import('./news-budget-preload.mjs');
 let record=null,charges=0,hits=0;
 const db={checkpointRead:async()=>record,checkpointWrite:async(key,payload)=>{record={payload}}};
 const fetcher=createBudgetFetch({rpc:async()=>{charges++;return {allowed:false,reason:'daily_cap'}},nativeFetch:async req=>{
  hits++;assert.equal(req.url,'https://api.x.com/2/usage/credits');assert.equal(req.method,'GET');
  assert.equal(req.redirect,'error');return Response.json({data:{total_balance:25,private_field:'ignored'}});
 }});
 const opts={db,token:'example',day:'2026-12-19',fetcher};
 await reconcileReader(opts);await reconcileReader(opts);
 assert.deepEqual(record.payload,{day:'2026-12-19',status:200,balance_usd:25});assert.equal(hits,1);
 await assert.rejects(fetcher('https://api.x.com/2/tweets/search/recent?max_results=10'),/daily_cap/);
 await assert.rejects(fetcher('https://api.x.com/2/usage/credits?fake=1',{redirect:'error'}),/unpriced_x_endpoint/);
 assert.equal(charges,1);assert.equal(hits,1);
 await reconcileReader({...opts,day:'2026-12-20',fetcher:async()=>new Response(null,{status:403})});
 assert.deepEqual(record.payload,{day:'2026-12-20',status:403});
});

test('do not mix city personnel news with a taxi story, but preserve related quotes',async()=>{
 const {relatedQuote}=await import('./rolling-news.mjs');
 const t={topic:6,text:'12月20日，上海市出租车和合规网约车统一管理。'};
 assert(!relatedQuote(t,{text:'12月7日上海市委书记任职消息'}));
 assert(relatedQuote(t,{text:'网约车司机反映客流量出现变化'}));
});
test('attributed US cabinet policy briefing is eligible only with an official source and concrete development',async()=>{
 const {officialStatementLead,intakeReason}=await import('./rolling-intake.mjs');
 const t={topic:1,user:'StateDept',text:'SECRETARY RUBIO on SHIPPING: The United States has secured an agreement for the restoration of navigation and the President negotiated this agreement.'};
 assert(officialStatementLead(t));assert.equal(intakeReason('us',t),'');
 assert(!officialStatementLead({...t,user:'other'}));
 assert(!officialStatementLead({...t,text:t.text+' Last year.'}));
});
test('avoid previously assembled stock portraits, keep a relevant chart',async()=>{
 const {stockMismatch}=await import('./rolling-evidence.mjs');
 assert(stockMismatch('https://pbs.twimg.com/media/old.jpg','资料图，人物拼图，非现场合照'));
 assert(!stockMismatch('https://pbs.twimg.com/media/oil.jpg','中东原油日均出口量图'));
});

test('a high-volume X feed checks new posts before a stale page and retains both unread slices',()=>{
 const now=Date.parse('2026-12-21T02:41:00Z'),hour=3600000,key='busy';
 const old={feedAt:now-13*hour,fullAt:now-16*hour,backlogStart:now-25*hour,backlogEnd:now-19*hour};
 const windowAt=(c,at)=>collectionWindow([{details:{feeds:{[key]:c}}}],key,at);
 const head=windowAt(old,now);
 assert.equal(head.end,now);
 assert.equal(head.start,old.feedAt-600000);
 for(const partial of [false,true]){
  const done=collectionProgress(head,now-hour,partial,key);
  assert.equal(done.feedAt,now);
  let next=windowAt(done,now+60000);
  if(partial){
   assert.equal(next.end,now-hour);
   next=windowAt(collectionProgress(next,Infinity,false,key),now+120000);
  }
  assert.equal(next.end,old.backlogEnd);
  assert(next.start>=now-24*hour);
  assert.equal(windowAt(done,now+7*hour).end,now+7*hour);
 }
});
test('locked, rejected and backlog items neither occupy a seat nor hide an empty queue',async()=>{
 const {eligibleQueue}=await import('./rolling-evidence.mjs');
 const items=Array.from({length:7},(_,n)=>({raw_payload:{id:String(n+1),url:'https://x.com/news/status/'+(n+1),text:'source '+n},ai_payload:n===6?{}:{[['backlog_review','editor_rejected','manual_editor_lock'][n%3]]:true}}));
 assert.deepEqual(eligibleQueue(items,()=>true,()=>true),[items[6]]);
});
test('a skip ends composition, US topics can change within the US desk only, oversized drafts shrink',async()=>{
 const lead={topic:0,url:'https://x.com/news/status/1',text:'政策文件'.repeat(240)};
 const draft=(n,topic)=>({title:'政策',en:'Policy',tags:[],topic,summary:'摘要',sections:[{text:'字'.repeat(n),refs:[0]}]});
 let calls=0;
 const stopped=await composeStandard(lead,[],async()=>{calls++;return {skip:true}},'');
 assert.equal(calls,1);assert.equal(stopped.skip,true);
 const edited=await composeStandard(lead,[],async prompt=>{
  if(++calls===2)return draft(2045,0);
  assert.match(prompt,/缩至/);return draft(1020,1);
 },'');
 assert.equal(edited.body.length,1020);assert.equal(edited.topic,1);
 for(const [before,after] of [[6,1],[1,2],[0,'1']]){
  const d=await composeStandard({...lead,topic:before},[],async()=>draft(950,after),'');
  assert.equal(d.topic,before);
 }
});
test('a finished draft is not padded, and a draft under 400 takes one documented sentence only',async()=>{
 const {completeOrdinary}=await import('./rolling-news.mjs');
 const t={text:'铁路部门表示，因本次停运办理退票的旅客可免交退票费。',url:'https://x.com/rail/status/1'};
 const done='字'.repeat(450)+'。';
 assert.equal(await completeOrdinary(done,t,[],async()=>{throw new Error('finished copy must not be padded')}),done);
 const body='字'.repeat(365)+'。';
 const good='铁路部门表示，受影响旅客退票可免手续费。';
 const run=(quote,text)=>completeOrdinary(body,t,[],async(prompt,search,tokens)=>{
  assert.match(prompt,/还差35个/);assert.equal(search,false);assert.equal(tokens,1400);
  return {additions:[{source:0,quote,text,after:0},{source:0,quote,text,after:0}]};
 });
 assert.equal(await run(t.text,good),body+'\n\n'+good);
 assert.equal(await run('虚构原文'.repeat(8),good),body);
 assert.equal(await run(t.text,'铁路部门还将向旅客发放200元补贴。'),body);
});

test('the final headline must establish the China connection for a foreign event',async()=>{
 const {deskConflict}=await import('./rolling-news.mjs');
 for(const headline of ['新加坡政府委派调查官彻查云服务商超速国际事务','韩国公布12月芯片出口数据','多伦多警方逮捕涉案少年']){
  assert(deskConflict('hot',6,headline));
 }
 assert.equal(deskConflict('hot',6,'韩国公布对华芯片出口数据'),'');
 assert.equal(deskConflict('hot',6,'新加坡公布航班调整方案','中国赴新旅客可改签上海始发航班'),'');
});
test('one worker’s turnover is not group income, and tags cannot import another article’s caption',async()=>{
 const {sourceGap}=await import('./rolling-standard.mjs');
 const t={text:'一名“双证”合规司机发布视频称，自己近三天的日均流水达到1100元。',topic:6};
 const reason=(title,body='一名司机称近三天日均流水达到1100元。')=>sourceGap({title,body},t,[]);
 assert(reason('上海新版出租汽车条例实施司机收入显著增加'));
 assert(reason('上海一名司机称日赚1100元'));
 assert(reason('上海一名司机称日均流水1100元','司机们都感到高兴，行业整体回暖。'));
 assert.equal(reason('上海一名司机称近三天日均流水1100元'),'');
 const publisher=readFileSync(new URL('./rolling-news.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(publisher,/image_alt:'ilike/);
 assert.match(publisher,/await titleArt\(d.title/);
});
test('a corrected report can distinguish individual receipts, operating costs and the city data',async()=>{
 const {sourceGap}=await import('./rolling-standard.mjs');
 const t={text:'一名“双证”合规司机发视频称，近3天日均流水达到1100元。',topic:6};
 const d={title:'上海一名司机称近3天日均流水达1100元',summary:'原帖没有列出司机的营运成本。',body:'交通部门介绍了日均订单和营收情况，没有给出全市司机的平均净收入。'};
 assert.equal(sourceGap(d,t,[]),'');
 assert(sourceGap({...d,title:'上海司机收入显著增加'},t,[]));
});
test('a short US lane does not leave the daily count short',async()=>{
 const {catchUpCeiling}=await import('./rolling-news.mjs');
 assert.equal(catchUpCeiling('hot',{due:24,laneCount:9,combinedDue:33,published:9,daily:100,laneQuota:70}),39);
 assert.equal(catchUpCeiling('us',{due:6,laneCount:0,combinedDue:33,published:9,daily:100,laneQuota:20}),8);
 assert.equal(catchUpCeiling('regular',{due:3,laneCount:0,combinedDue:33,published:9,daily:100,laneQuota:10}),10);
});

import {handoffAssignment,continueEditing,backlogQueue} from './rolling-news.mjs';
test('scheduled and recovery edits continue after a publication, without collecting or double-counting',async()=>{
 const wave=(n,lane='hot')=>({pipeline:'rolling-'+lane,published:1,processed:1,details:{assigned:1,available:6,liveVerifiedUrls:['https://trrb.net/test/'+n]}});
 for(const forced of [false,true]){
  const first=[wave(1),{...wave(99,'us'),published:0,processed:0,details:{available:1,assigned:1}}];
  const options={forced,canEdit:async()=>true,withinTime:()=>true,edit:async(lanes,pass)=>{
   assert.deepEqual(lanes,['hot']);return [wave(pass)];
  }};
  const state=await recoverPublication(first,{resume:()=>continueEditing(first,options),
   withinTime:options.withinTime,notify:assert.fail,collect:assert.fail,canCollect:assert.fail,edit:assert.fail});
  assert.equal(state.published,forced?4:2);
  assert.equal(state.verified.length,state.published);
 }
});
test('no fresh work, time, permission or progress stops a drain and API holds stop every lane',async()=>{
 const r={pipeline:'rolling-hot',processed:1,published:1,details:{assigned:1,available:12}};
 const opts={forced:true,withinTime:()=>true,canEdit:async()=>true,edit:assert.fail};
 for(const item of [{...r,processed:0,published:0},{...r,failed:1},
   ...[{available:1},{assigned:0},{budgetDeferred:true},{sharedStopped:true}].map(d=>({...r,details:{...r.details,...d}}))]){
  assert.deepEqual(await continueEditing([item],opts),[]);
 }
 assert.deepEqual(await continueEditing([r],{...opts,withinTime:()=>false}),[]);
 assert.deepEqual(await continueEditing([r],{...opts,canEdit:async()=>false}),[]);
 const blocked={...r,details:{...r.details,budgetDeferred:true}};
 assert.deepEqual(await continueEditing([r],{...opts,edit:async()=>[r,blocked]}),[r,blocked]);
});
test('rotate the oldest eligible row forward, preserve urgent news and skip earlier claims',()=>{
 const rows=[1,2,3,4,5].map(id=>({raw_payload:{id:String(id),url:'https://x.com/editor/status/'+id,
  text:'text'+id,created_at:new Date(Date.now()-id*60000).toISOString()}}));
 const ordered=backlogQueue(rows,new Set(['id:4']),t=>t.id==='1');
 assert.deepEqual(ordered.map(r=>r.raw_payload.id),['1','2','5','3']);
});
test('only an untouched, explicitly expiring X intake is handed off and the lock update uses compare-and-set',async()=>{
 const now=Date.now(),at=delta=>new Date(now+delta).toISOString();
 const t={id:'2139225175761776643',text:'source',url:'https://x.com/editor/status/2139225175761776643',created_at:at(-600000),user:'editor',topic:6,intake_run:'123456'};
 const p={manual_editor_lock:true,auto_handoff_at:at(-1000)};
 const row={id:23,pipeline:'rolling-hot',external_id:'rolling:'+t.id,source_level:'priority_social',raw_payload:t,
  source_url:t.url,source_account:'@editor',raw_text:t.text,decision:'pending',decision_reason:'',created_at:at(-50000),updated_at:at(-50000),ai_payload:p};
 for(const change of [{decision:'review_required'},{updated_at:at(-30000)},{processed_at:at(-2000)},{article_id:'already-linked'},
   {decision_reason:'held'},{raw_text:'new copy'},{raw_payload:{...t,intake_run:null}},{raw_payload:{...t,created_at:at(-90000000)}},
   ...[{manual_editor_lock:true},{...p,auto_handoff_at:at(1000)},{...p,auto_handoff_at:'invalid'},
    {...p,editor_rejected:true},{...p,draft:{}},{...p,backlog_review:true}].map(ai_payload=>({ai_payload}))]){
  assert.equal(await handoffAssignment({...row,...change},assert.fail,now),false);
 }
 assert.equal(await handoffAssignment(row,async(table)=>{assert.equal(table,'articles');return [{id:'private'}]},now),false);
 for(const ok of [true,false]){
  assert.equal(await handoffAssignment(row,async(table,req)=>{
   if(table==='articles'){assert.equal(req.query.status,undefined);return [];}
   assert.equal(table,'news_candidates');assert.equal(req.method,'PATCH');
   assert.equal(req.query.updated_at,'eq.'+row.updated_at);
   assert.equal(req.query.ai_payload,'eq.'+JSON.stringify(p));assert.equal(req.query.article_id,'is.null');
   assert.deepEqual(req.body.ai_payload,{auto_handoff_run:'123456'});
   return ok?[{id:23}]:[];
  },now),ok);
 }
});

import {finalCopyStop} from './rolling-news.mjs';
test('close only automatic final-pass stale, foreign and duplicate repairs without suppressing fresh developments',()=>{
 const now=Date.now();
 const row=(title,flags={},text=title)=>({decision:'pending',raw_payload:{id:'123',user:'test',url:'https://x.com/test/status/123',topic:6,text,created_at:new Date(now-30000).toISOString()},
  ai_payload:{publish_repair_used:true,context_final_pass:true,context_expand:true,context_expand_tries:2,draft:{title,body:'短稿'},...flags}});
 const prior=[{title:'人民银行公布央行法修订稿，明确金融制裁反制权利'}];
 const stop=(...args)=>finalCopyStop(row(...args),prior,now)?.[0];
 assert.equal(stop('玻利维亚西部车坠谷致10死5伤'),'archived');
 assert.equal(stop('智利巴士坠谷致10死5伤，其中两人为中国公民'),undefined);
 assert.equal(stop('清廷申斥多地学生停课聚众'),'archived');
 assert.equal(stop('清廷档案首次公开展出'),undefined);
 assert.equal(stop('央行法修订明确金融制裁反制权利'),'duplicate');
 assert.equal(stop('央行法修订后正式生效，金融制裁反制权利实施'),undefined);
 assert.equal(stop('学校公布事故调查结果'),undefined);
 assert.equal(stop('学校公布事故调查结果',{context_expand_tries:3}),'review_required');
 for(const flag of ['editor_supplied_copy','manual_editor_lock','editor_rejected','backlog_review']){
  assert.equal(stop('玻利维亚西部车坠谷',{[flag]:true}),undefined);
 }
});
