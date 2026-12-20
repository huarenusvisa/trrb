import test from 'node:test';
import assert from 'node:assert/strict';
import {runPool,runDesks} from './rolling-pool.mjs';
import {publicationQueue,runNewsroom,collectionWindow,collectionProgress,refillRequired} from './rolling-news.mjs';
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
