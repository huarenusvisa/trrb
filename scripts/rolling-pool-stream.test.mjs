import test from 'node:test';
import assert from 'node:assert/strict';
import {runDesks,workerCount} from './rolling-pool.mjs';

const quiet=()=>{};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function latch(){
 let open;
 const wait=new Promise(resolve=>{open=resolve});
 return {wait,open};
}
function queue(lane,n,extra={}){
 return {lane,rows:Array.from({length:n},(_,i)=>lane+i),details:{},maxAttempts:24,
  eligible:()=>true,remaining:()=>100,keys:r=>[r],edit:tick,
  stopAll:e=>e.code==='NEWS_BUDGET_DEFERRED',failed:quiet,error:assert.fail,...extra};
}
async function* desk(q,gate,closed=quiet){
 try{
  if(gate)await gate.wait;
  yield q;
 }finally{await closed(q.details)}
}
test('publish even a single ready story before a slow desk finishes preparing',async()=>{
 for(const count of [1,2]){
  const slow=latch(),published=[],closed=[];
  const edit=async row=>{await Promise.resolve();published.push(row)};
  const a=queue('hot',count,{edit}),b=queue('us',1,{edit});
  const run=runDesks([desk(b,slow,d=>closed.push(d.assigned)),desk(a,null,d=>closed.push(d.assigned))],quiet);
  await tick();
  const before=published.slice();
  slow.open();
  await run;
  assert.deepEqual(before,a.rows);
  assert.deepEqual(published,[...a.rows,...b.rows]);
  assert.deepEqual(closed,[1,count]);
 }
});
test('a late desk gets the next free slot under the same six-worker cap',async()=>{
 const slow=latch(),gates=Array.from({length:6},latch);
 let active=0,peak=0;
 const order=[];
 async function edit(row){
  const i=order.push(row)-1;
  peak=Math.max(peak,++active);
  if(i<6)await gates[i].wait;
  else await tick();
  active--;
 }
 const a=queue('hot',18,{edit}),b=queue('us',10,{edit});
 const run=runDesks([desk(a),desk(b,slow)],quiet);
 await tick();
 const first=order.slice();
 slow.open();await tick();
 const busy=order.length;
 gates[0].open();await tick();
 const firstHandoff=order[6];
 for(const gate of gates)gate.open();
 await run;
 assert.deepEqual(first,a.rows.slice(0,6));
 assert.equal(busy,6);
 assert.equal(firstHandoff,'us0');
 assert.equal(peak,workerCount);
 assert.equal(order.length,28);
 assert.equal(active,0);
 for(const d of [a,b])assert.equal(d.details.sharedPeak,6);
});
test('idle slots resume with global claims intact, respecting quota and attempt limits',async()=>{
 const slow=latch(),seen=[];
 let left=1;
 const first=queue('hot',1,{keys:()=>['story-1','text-A'],edit:async r=>seen.push(r)});
 const late=queue('us',7,{
  keys:r=>[r,({us0:'story-1',us1:'text-A'})[r]||'fact-'+r],
  eligible:r=>r!=='us2',maxAttempts:2,remaining:()=>left,
  edit:async r=>{seen.push(r);await tick();if(r==='us4')left--}
 });
 const run=runDesks([desk(first),desk(late,slow)],quiet);
 await tick();slow.open();await run;
 assert.deepEqual(seen,['hot0','us3','us4']);
 assert.equal(late.details.workers,1);
 assert.equal(late.details.assigned,2);
 assert.equal(left,0);
});
test('all initially ready desks still share the first wave fairly',async()=>{
 const order=[],edit=async r=>{order.push(r);await tick()};
 const desks=[queue('hot',18,{edit}),queue('regular',1,{edit}),queue('us',2,{edit})];
 await runDesks(desks.map(d=>desk(d)),quiet);
 assert.deepEqual(order.slice(0,6),['hot0','regular0','us0','hot1','us1','hot2']);
 assert.equal(order.length,21);
});
test('budget stop reaches late desks, while in-flight edits and all cleanups settle',async()=>{
 const slow=latch(),inflight=latch(),order=[],closed=[];
 const close=async d=>{await tick();closed.push({...d})};
 const hot=queue('hot',10,{edit:async r=>{
  order.push(r);
  if(r==='hot0')throw Object.assign(Error('budget'),{code:'NEWS_BUDGET_DEFERRED'});
  await inflight.wait;
 }});
 const late=queue('us',8,{edit:async r=>order.push(r)});
 const run=runDesks([desk(hot,null,close),desk(late,slow,close)],quiet);
 await tick();slow.open();await tick();
 const early=closed.length;
 inflight.open();await run;
 assert.equal(early,0);
 assert.deepEqual(order,hot.rows.slice(0,6));
 assert.deepEqual(closed.map(d=>[d.assigned,d.sharedStopped]),[[6,true],[0,true]]);
});
test('failed preparation and finalizer cannot orphan a successful sibling',async()=>{
 let closed=0,finished=0;
 async function* broken(){try{await tick();throw Error('prepare failed')}finally{closed++}}
 const slow=latch();
 const good=queue('hot',9,{edit:async()=>{await tick();finished++}});
 const run=assert.rejects(runDesks([broken(),desk(good,slow,async()=>{await tick();closed++;throw Error('close failed')})],quiet),/prepare failed/);
 await tick();slow.open();await run;
 assert.deepEqual([closed,finished,good.details.assigned],[2,9,9]);
});
test('a failed start report is propagated after active work and cleanup',async()=>{
 let finished=0,closed=false;
 const q=queue('hot',3,{edit:async()=>{await tick();finished++}});
 await assert.rejects(runDesks([desk(q,null,()=>{closed=true})],()=>{throw Error('logger failed')}),/logger failed/);
 assert.equal(finished,3);
 assert(closed);
});
