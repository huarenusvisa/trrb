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
