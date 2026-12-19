// Only editors share capacity. Each lane keeps its own quota and eligibility checks.
export const workerCount=6;

export async function runPool(desks, report=console.log) {
 const seen=new Set();
 let next=0, active=0, peak=0, stopped=false;
 const queues=desks.map(d=>({...d,active:0,cursor:0,attempted:0,peak:0}));
 function take(){
  for(let n=0;n<queues.length&&!stopped;n++){
   const q=queues[next];
   next=(next+1)%queues.length;
   if(q.remaining()<=q.active)continue;
   while(q.cursor<q.rows.length&&q.attempted<q.maxAttempts){
    const row=q.rows[q.cursor++];
    if(!q.eligible(row))continue;
    const keys=q.keys(row);
    if(keys.some(k=>seen.has(k)))continue;
    // No await between checking eligibility and claiming a row.
    for(const k of keys)seen.add(k);
    q.attempted++;
    q.peak=Math.max(q.peak,++q.active);
    peak=Math.max(peak,++active);
    return {q,row};
   }
  }
 }
 async function worker(){
  for(let job;(job=take());){
   const {q,row}=job;
   try{
    await q.edit(row);
   }catch(error){
    if(q.stopAll(error))stopped=true;
    try{await q.failed(row,error)}catch(failure){q.error(failure)}
   }finally{
    active--;q.active--;
   }
  }
 }
 const running=Array.from({length:workerCount},worker);
 report(JSON.stringify({event:'rolling-pool-start',limit:workerCount,active,
   lanes:Object.fromEntries(queues.map(q=>[q.lane,q.active]))}));
 const results=await Promise.allSettled(running);
 for(const q of queues)Object.assign(q.details,{
  workers:q.peak,assigned:q.attempted,sharedWorkerLimit:workerCount,sharedPeak:peak,sharedStopped:stopped
 });
 const rejected=results.find(r=>r.status==='rejected');
 if(rejected)throw rejected.reason;
 return {peak,stopped};
}

// A desk yields its filtered queue once. Its finally block records the
// outcome even when the queue was empty or a sibling failed to prepare.
export async function runDesks(desks,report=console.log){
 const ready=await Promise.allSettled(desks.map(d=>d.next()));
 const queues=ready.filter(r=>r.status==='fulfilled'&&!r.value.done).map(r=>r.value.value);
 const failures=ready.filter(r=>r.status==='rejected').map(r=>r.reason);
 try{
  if(queues.length)await runPool(queues,report);
 }finally{
  for(const r of await Promise.allSettled(desks.map(d=>d.return()))){
   if(r.status==='rejected')failures.push(r.reason);
  }
 }
 if(failures.length)throw failures[0];
}
