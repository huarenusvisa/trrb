// Only editors share capacity. Each lane keeps its own quota and eligibility checks.
export const workerCount=6;

export async function runPool(desks,report=console.log){
 return schedule(desks,report,false);
}

async function schedule(desks,report,stream){
 const seen=new Set(), waiting=new Set(), failures=[];
 let next=0, active=0, peak=0, stopped=false;
 // Fixed positions keep the round-robin cursor valid when a late lane joins.
 const queues=Array(desks.length).fill(null);
 const register=(d,i)=>{queues[i]={...d,active:0,cursor:0,attempted:0,peak:0}};
 const waitForDesk=()=>new Promise(resolve=>waiting.add(resolve));
 let pending=stream?desks.length:0;
 async function prepare(d,i){
  try{
   const {value,done}=await d.next();
   if(!done)register(value,i);
  }catch(error){failures.push(error)}
  finally{
   pending--;
   for(const wake of waiting)wake();
   waiting.clear();
  }
 }
 const preparing=stream?desks.map(prepare):[];
 if(!stream)desks.forEach(register);
 function take(){
  for(let n=0;n<queues.length&&!stopped;n++){
   const q=queues[next];
   next=(next+1)%queues.length;
   if(!q||q.remaining()<=q.active)continue;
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
  while(!stopped){
   const job=take();
   if(!job){
    // No work now. Let the same idle slots serve a later lane without
    // creating a second pool or losing claims made by the first one.
    if(!pending)return;
    await waitForDesk();
    continue;
   }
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
 while(pending&&!queues.some(Boolean))await waitForDesk();
 const running=Array.from({length:workerCount},worker);
 async function announce(){
  if(!stream||queues.some(Boolean))await report(JSON.stringify({event:'rolling-pool-start',limit:workerCount,active,
   lanes:Object.fromEntries(queues.filter(Boolean).map(q=>[q.lane,q.active])),preparing:pending}));
 }
 // Settle preparations too, even if the budget stops every worker early.
 const results=await Promise.allSettled([...running,...preparing,announce()]);
 for(const q of queues.filter(Boolean))Object.assign(q.details,{
  workers:q.peak,assigned:q.attempted,sharedWorkerLimit:workerCount,sharedPeak:peak,sharedStopped:stopped
 });
 const rejected=results.find(r=>r.status==='rejected');
 if(rejected)throw rejected.reason;
 if(failures.length)throw failures[0];
 return {peak,stopped};
}

// A desk yields its filtered queue once. Keep generators open through the
// last edit so every finally block receives the settled pool statistics.
export async function runDesks(desks,report=console.log){
 const failures=[];
 try{await schedule(desks,report,true)}catch(error){failures.push(error)}
 const closed=await Promise.allSettled(desks.map(async d=>d.return()));
 for(const r of closed)if(r.status==='rejected')failures.push(r.reason);
 if(failures.length)throw failures[0];
}
