import test from 'node:test';
import assert from 'node:assert/strict';
import {createCycle,collectionAllowed} from './rolling-news-cycle.mjs';
function fixture({paused=false,pending=false,status=204,failBudget=false}={}){
 let now=Date.parse('2026-12-18T18:00:00Z');const calls=[],records=[],sleeps=[];
 const env={SUPABASE_URL:'https://db.test',SUPABASE_SERVICE_ROLE_KEY:'offline-db',GITHUB_REPOSITORY:'huarenusvisa/trrb',GITHUB_RUN_ID:'42',GITHUB_SHA:'offline',GITHUB_TOKEN:'ephemeral-offline'};
 const run=createCycle({env,now:()=>now,sleep:async ms=>{assert(ms<=10000);sleeps.push(ms);now+=ms;},output:()=>{},database:{rpc:async()=>{if(failBudget)throw Error('offline');return {openai:{enabled:true,remaining_micros:0},x:{enabled:true,remaining_micros:100000}};}},fetcher:async(url,options={})=>{
 calls.push({url,options});
 if(url.includes('automation_controls'))return Response.json([{control_key:'global',enabled:!paused},{control_key:'china_hot',enabled:true}]);
 if(url.includes('automation_logs')){records.push(JSON.parse(options.body));return new Response(null,{status:201});}
 if(url.endsWith('/dispatches'))return new Response(null,{status});
 return Response.json({workflow_runs:[{id:42,created_at:'2026-12-18T18:00:00Z',status:'in_progress'},...(pending?[{id:43,status:'queued'}]:[])]});
 }});return {run,calls,records,sleeps};
}
test('continuation waits ten minutes, queues once and never persists the temporary token',async()=>{
 const f=fixture();assert.equal(await f.run('continue'),'queued');
 assert.equal(f.sleeps.reduce((a,b)=>a+b,0),600000);assert.equal(f.calls.filter(x=>x.url.endsWith('/dispatches')).length,1);
 assert.equal(f.records.at(-1).details.outcome,'next_cycle_queued');assert(!JSON.stringify(f.records).includes('ephemeral-offline'));
 assert(f.calls.filter(x=>x.url.startsWith('https://db')).every(x=>!JSON.stringify(x.options).includes('ephemeral-offline')));
});
test('paused controls and an existing queued cycle do not dispatch duplicates',async()=>{
 for(const options of [{paused:true},{pending:true}]){const f=fixture(options);await f.run('continue');assert(!f.calls.some(x=>x.url.endsWith('/dispatches')));}
});
test('a rejected dispatch is not retried or reported as queued',async()=>{
 const f=fixture({status:403});await assert.rejects(f.run('continue'),/403/);assert.equal(f.calls.filter(x=>x.url.endsWith('/dispatches')).length,1);assert(!f.records.some(x=>x.details.outcome==='next_cycle_queued'));
});
test('budget preflight fails closed; no provider call when either budget is unavailable',async()=>{
 const allowed={openai:{enabled:true,remaining_micros:25000},x:{enabled:true,remaining_micros:25000}};
 assert(collectionAllowed(allowed));assert(!collectionAllowed({...allowed,openai:{enabled:true,remaining_micros:0}}));assert(!collectionAllowed({}));
 for(const failBudget of [false,true]){const f=fixture({failBudget});assert.equal(await f.run('budget'),false);assert.equal(f.calls.length,0);}
});
