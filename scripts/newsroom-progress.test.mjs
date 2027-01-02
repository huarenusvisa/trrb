import test from 'node:test';
import assert from 'node:assert/strict';
import {nyWindow,windowCheck,readyToResume} from '../netlify/functions/_shared/newsroom-progress.mjs';
import {createWatchdog} from '../netlify/functions/rolling-news-watchdog.mjs';
import {createCycle} from './rolling-news-cycle.mjs';
const now=Date.parse('2027-01-02T08:40:00Z');
const slot='2027-01-02-1';
const stamp=min=>new Date(now-min*60000).toISOString();
const lanes=['hot','us','regular'];
const editors=lanes.map(l=>({pipeline:'rolling-'+l,run_at:stamp(25),failed:0,published:l==='hot'?1:0,details:{date:'2027-01-02',combined:3,run:'150',dueShortfall:0}}));
const records=lanes.map(l=>({pipeline:'rolling-'+l+'-collect',run_at:stamp(35),failed:0,details:{intakeSlot:slot,collected:stamp(36),followUp:{read:0,complete:true}}}));
function fixture({queue=[],social=[],intake=records}={}){
 return async (path,req)=>{
  if(path==='news_candidates')return queue;
  if(path==='rpc/social_sync_candidates')return social.includes(req.body.destination)?[{id:'story'}]:[];
  if(path==='automation_controls')return ['global','china_hot','us_news'].map(control_key=>({control_key,enabled:true}));
  if(path==='automation_logs'&&req.query?.pipeline?.includes('rolling-hot-collect'))return intake;
  if(path==='automation_logs'&&req.query?.pipeline?.includes('rolling-hot,'))return editors;
  return [];
 };
}
test('eight windows in New York including the repeated autumn hour',()=>{
 assert.equal(nyWindow(now).slot,slot);
 for (const t of ['2027-11-07T05:30:00Z','2027-11-07T06:30:00Z'])assert.equal(nyWindow(Date.parse(t)).slot,'2027-11-07-0');
 assert.equal(nyWindow(Date.parse('2027-03-14T07:10:00Z')).slot,'2027-03-14-1');
});
test('published once is not a completion if there is unprocessed work',async()=>{
 const r=await windowCheck(fixture({queue:[{decision:'pending'}]}),lanes,now,editors);
 assert(r.recovery);assert.equal(r.outstanding,1);
 assert.equal((await windowCheck(fixture(),lanes,now,editors)).recovery,false);
});
test('one pending platform, lost intake lane or unfinished editor trigger recovery',async()=>{
 for(const f of [{social:['facebook']},{intake:records.slice(1)}])assert((await windowCheck(fixture(f),lanes,now,editors)).recovery);
 assert((await windowCheck(fixture(),lanes,now,editors.slice(1))).recovery);
});
test('manual locks and fresh retries stay fenced',()=>{
 for(const p of [{locked:true},{reject:true},{hold:true},{private_copy:true},{article_id:'linked'},{processed_at:stamp(2)},{next_try:stamp(-1)}])
  assert(!readyToResume({decision:'pending',...p},now));
 assert(readyToResume({decision:'pending',locked:true,handoff:stamp(1)},now));
});
test('idle dispatcher wakes editor only when full collection already ran',async()=>{
 const posts=[];
 const wake=createWatchdog({checkWindow:true,now:()=>now,source:'github-operations-recovery',
  rest:fixture({queue:[{decision:'pending'}]}),getEnv:()=> 'fixture',log:()=>{},
  fetcher:async(url,req)=>{if(req.method==='POST')posts.push(JSON.parse(req.body));return {ok:true,status:204,json:async()=>({workflow_runs:[]})}}});
 await wake(null,{deploy:{context:'production'}});
 assert.deepEqual(posts,[{ref:'main',inputs:{drain_backlog:'true'}}]);
});
test('backlog run cannot open paid intake',async()=>{
 const run=createCycle({env:{NEWS_ROLLING_CLOCK:'1',NEWS_DRAIN_BACKLOG:'1',GITHUB_EVENT_NAME:'push'},database:{rpc:async()=>({x:{enabled:true,remaining_micros:200000},openai:{enabled:true,remaining_micros:200000}})},output:()=>{}});
 assert.equal(await run('budget'),false);
});
test('idle schedule writes two separate GitHub step outputs',async t=>{
 const {mkdtempSync,readFileSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const dir=mkdtempSync(join(tmpdir(),'newsroom-idle-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 t.mock.method(Date,'now',()=>now);
 const path=join(dir,'outputs');
 const rest=async(table,opts)=>{
  if(table==='automation_logs'&&opts.query.select.includes('slot:details'))
   return records.map(r=>({pipeline:r.pipeline,slot,collected:r.details.collected,follow:r.details.followUp}));
  return fixture()(table,opts);
 };
 const run=createCycle({rest,env:{NEWS_ROLLING_CLOCK:'1',GITHUB_EVENT_NAME:'schedule',GITHUB_OUTPUT:path},
  database:{rpc:async()=>({x:{enabled:true,remaining_micros:200000},openai:{enabled:true,remaining_micros:200000}})},output:()=>{}});
 assert.equal(await run('budget'),false);
 assert.equal(readFileSync(path,'utf8'),'recent=true\ncollect=false\n');
});
test('private drafts are neither edited nor used for context',async()=>{
 const {eligibleQueue}=await import('./rolling-evidence.mjs');
 const {companionPosts}=await import('./rolling-supply.mjs');
 const post=id=>({user:'public',id,url:'https://x.com/public/status/'+id,created_at:stamp(10),text:'湖南常德骨科医院职工在不同楼层窗台反映欠薪，楼下铺着黄色安全气垫。'.repeat(4)});
 const visible={raw_payload:post('22'),ai_payload:{private_draft:false}};
 assert.equal(companionPosts(post('21'),[visible],now).length,1);
 for(const row of [{...visible,ai_payload:{private_draft:true}},{raw_payload:post('22'),private_copy:true}]){
  assert.deepEqual(eligibleQueue([row,visible],()=>true,()=>true),[visible]);
  assert.deepEqual(companionPosts(post('21'),[row],now),[]);
 }
});

test('qualified names preserve five distinct safe labels',async()=>{
 const {validTags,retryReady}=await import('./rolling-news.mjs');
 const five=['许艺馨','华为','深圳','职场带教','香港中文大学（深圳）'];
 assert.deepEqual(validTags(five),five);
 const retry={decision:'retry',decision_reason:'five distinct tags required',processed_at:new Date().toISOString(),ai_payload:{tries:1,draft:{tags:five}}};
 assert(retryReady(retry));
 assert(!retryReady({...retry,decision_reason:'fetch failed'}));
 assert.deepEqual(validTags(['甲乙（深圳）','甲乙(深圳)','甲乙（深圳)','甲乙（','甲，乙','甲,乙','<tag>','--','调查']),['甲乙（深圳）']);
});
test('new first-hand replies and appearances reach the parent audit, plain retells do not',async()=>{
 const {sameDayRetell,followupComparisons}=await import('./rolling-news.mjs');
 const old='【跟踪报道】南大碎尸案网传嫌疑人已经交代，南京警方尚未公布破案消息';
 const next='南大碎尸案网传嫌疑人已招供，南京警方回应案件仍在办理';
 const prior='王传福被传失联，比亚迪电子年末公告仍列他为非执行董事';
 const current='王传福现身比亚迪元旦会议，李云飞称现场发出近10亿元红包';
 const list=[old,prior].map(title=>({title}));
 assert.deepEqual([...followupComparisons({text:'南京市公安局刑事侦查局接线人员回答，案子正在办'},next,list)],[old]);
 assert.deepEqual([...followupComparisons({text:'王传福露面给经销商发近10亿红包'},current,list)],[prior]);
 assert.equal(followupComparisons({text:'又传王传福失联'},current,list).size,0);
 assert.equal(followupComparisons({text:next},next,[{title:next}]).size,0);
 assert.equal(sameDayRetell('【跟踪报道】东区学校停课','【跟踪报道】西岭航班延误'),false);
});
