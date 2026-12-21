import test from 'node:test';
import assert from 'node:assert/strict';
import {createCycle,collectionAllowed} from './rolling-news-cycle.mjs';
import {readFileSync} from 'node:fs';
function fixture({failBudget}){
 const calls=[];
 const run=createCycle({env:{},output:()=>{},database:{rpc:async name=>{assert.equal(name,'news_paid_budget_status');if(failBudget)throw Error('offline');return {openai:{enabled:true,remaining_micros:0},x:{enabled:true,remaining_micros:100000}};}},fetcher:async url=>calls.push(url)});
 return {run,calls};
}
test('one native scheduler, no paid runner waiting or recursive triggers',async()=>{
 const file=readFileSync(new URL('../.github/workflows/rolling-news.yml',import.meta.url),'utf8');
 assert.match(file,/cron: '13,43 [*] [*] [*] [*]'/);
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
