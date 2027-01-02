import test from 'node:test';
import assert from 'node:assert/strict';
import {createCycle,collectionAllowed,pendingIntake,intakeDue,intakeSlot} from './rolling-news-cycle.mjs';
import {readFileSync} from 'node:fs';
function fixture({failBudget}){
 const calls=[];
 const run=createCycle({env:{},output:()=>{},database:{rpc:async name=>{assert.equal(name,'news_paid_budget_status');if(failBudget)throw Error('offline');return {openai:{enabled:true,remaining_micros:0},x:{enabled:true,remaining_micros:100000}};}},fetcher:async url=>calls.push(url)});
 return {run,calls};
}
test('one native scheduler, no paid runner waiting or recursive triggers',async()=>{
 const file=readFileSync(new URL('../.github/workflows/rolling-news.yml',import.meta.url),'utf8');
 assert.match(file,/cron: '\*\/12 \* \* \* \*'/);
 assert.doesNotMatch(file,/actions: write|continue-cycle/);
 assert.match(file,/push:\n    branches: \[main\]\n    paths: \['\.github\/workflows\/rolling-news\.yml'\]\n  workflow_dispatch:/);
 assert.match(file,/gate:\n    if: github.event_name != 'push' \|\| contains\(github.event.head_commit.message, '\[newsroom-recovery\]'\)/);
 assert.equal(file.match(/steps.budget.outputs.recent != 'true'/g).length,2);
 assert.doesNotMatch(file.split('name: Collect, edit and verify')[1],/continue-on-error/);
 assert.match(file,/cancel-in-progress: false/);
 await assert.rejects(fixture({}).run('continue'), /Invalid/);
});
test('overlapping schedule and recovery skip paid work only after a complete recent run',async()=>{
 const {justCompleted}=await import('./rolling-news-cycle.mjs');
 const now=Date.now();
 const rows=['rolling-us','rolling-hot','rolling-regular'].map(pipeline=>({pipeline,run:'A',failed:0,run_at:new Date(now-60000).toISOString()}));
 assert(await justCompleted(async()=>rows,now));
 for(const patch of [{run:'B'},{failed:1},{pipeline:'rolling-us-collect'},{run_at:new Date(now-16*60000).toISOString()},{run_at:'invalid'}]){
  assert.equal(await justCompleted(async()=>[{...rows[0],...patch},...rows.slice(1)],now),false);
 }
 for(const event of ['push','schedule']){
  const run=createCycle({env:{GITHUB_EVENT_NAME:event},rest:async()=>rows,database:{rpc:async()=>assert.fail()},output:()=>{}});
  assert.equal(await run('budget'),false);
 }
});
test('budget preflight fails closed; no provider call when either budget is unavailable',async()=>{
 const allowed={openai:{enabled:true,remaining_micros:25000},x:{enabled:true,remaining_micros:150000}};
 assert(collectionAllowed(allowed));assert(!collectionAllowed({...allowed,x:{enabled:true,remaining_micros:149999}}));assert(!collectionAllowed({...allowed,openai:{enabled:true,remaining_micros:0}}));assert(!collectionAllowed({}));
 for(const failBudget of [false,true]){const f=fixture({failBudget});assert.equal(await f.run('budget'),false);assert.equal(f.calls.length,0);}
});

test('New York calendar has eight collection windows even across DST',async()=>{
 for(const [start,hours] of [['2026-12-28T05:00Z',24],['2026-03-08T05:00Z',23],['2026-11-01T04:00Z',25]]){
  const log=[];
  for(let tick=0;tick<hours*5;tick++){
   const now=Date.parse(start)+tick*720000;
   if(await intakeDue(async()=>log,now))log.push(...['hot','us','regular'].map(l=>({pipeline:'rolling-'+l+'-collect',slot:intakeSlot(now),collected:'ok',follow:{read:0}})));
  }
  assert.equal(log.length,8*3);
 }
});
test('manual order bypasses intake interval but respects X spend guard',async()=>{
 const status={x:{enabled:true,remaining_micros:150000},openai:{enabled:true,remaining_micros:30000}};
 const run=createCycle({env:{NEWS_ROLLING_CLOCK:'1',GITHUB_EVENT_NAME:'workflow_dispatch',NEWS_MANUAL_ORDER:'true'},database:{rpc:async()=>status},rest:async()=>{throw Error('unexpected poll')}});
 assert.equal(await run('budget'),true);
 status.x.remaining_micros=1000;
 assert.equal(await run('budget'),false);
});

test('social delivery follows newsroom and retries only incomplete destinations',async()=>{
 const {duePlatforms}=await import('./social-window.mjs');
 const slot='2026-12-29-0';
 for (const done of [[],['facebook'],['x'],['x','facebook']]){
  const due=await duePlatforms(slot,async (table,{method,body,query})=>{
   if(table==='social_sync_start')return [{platform:'x'},{platform:'facebook'}];
   assert.equal(table,'rpc/social_sync_candidates');
   assert.equal(method,'POST');
   assert.deepEqual(query,{select:'id',limit:1});
   return done.includes(body.destination)?[]:[{id:'article-after-previous-send'}];
  });
  assert.deepEqual(due,['x','facebook'].filter(p=>!done.includes(p)));
 }
 await assert.rejects(duePlatforms('bad',async()=>assert.fail()),/Invalid/);
 assert.deepEqual(await duePlatforms(slot,async()=>[]),['x','facebook']);
 const workflow=name=>readFileSync(new URL('../.github/workflows/'+name+'.yml',import.meta.url),'utf8');
 assert.match(workflow('rolling-news'),/social:\n    needs: desk/);
 for(const w of ['operations-control-plane','social-news-publish'])assert.doesNotMatch(workflow(w),/social_news_publish\.py/);
});

test('resume only missing desks or follow-up searches, including pre-upgrade slots',async()=>{
 const now=Date.now(),slot=intakeSlot(now);
 const rows=[{slot,pipeline:'rolling-hot-collect',collected:'ok'}];
 const rest=async()=>rows;
 assert.deepEqual(await pendingIntake(rest,now),['hot:follow','regular:primary','us:all']);
 rows.push({slot,pipeline:'rolling-hot-collect',follow:{read:0,complete:true}},
  {slot,pipeline:'rolling-us-collect',follow:{read:4},failed:1});
 assert.deepEqual(await pendingIntake(rest,now),['regular:primary','us:primary']);
 rows.push({slot,pipeline:'rolling-us-collect',collected:'ok'});
 assert.deepEqual(await pendingIntake(rest,now,['hot','us']),[]);
 for(let i=0;i<3;i++)rows.push({slot,pipeline:'rolling-regular-collect',failed:1});
 assert.deepEqual(await pendingIntake(rest,now),[]);
});
test('tracker and social sync cannot hold the collection and editing lock',()=>{
 const y=readFileSync(new URL('../.github/workflows/rolling-news.yml',import.meta.url),'utf8');
 assert.doesNotMatch(y,/^concurrency:/m);
 assert.match(y,/desk:\n    concurrency:\n      group: rolling-news-cycle\n      cancel-in-progress: false/);
 assert.match(y,/tracker:\n    concurrency:\n      group: rolling-news-tracker\n      cancel-in-progress: false/);
 assert.match(y,/group: social-news-/);
});
