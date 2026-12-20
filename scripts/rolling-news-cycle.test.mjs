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
 assert.doesNotMatch(file,/push:|actions: write|continue-cycle/);
 assert.match(file,/cancel-in-progress: false/);
 await assert.rejects(fixture({}).run('continue'), /Invalid/);
});
test('budget preflight fails closed; no provider call when either budget is unavailable',async()=>{
 const allowed={openai:{enabled:true,remaining_micros:25000},x:{enabled:true,remaining_micros:150000}};
 assert(collectionAllowed(allowed));assert(!collectionAllowed({...allowed,x:{enabled:true,remaining_micros:149999}}));assert(!collectionAllowed({...allowed,openai:{enabled:true,remaining_micros:0}}));assert(!collectionAllowed({}));
 for(const failBudget of [false,true]){const f=fixture({failBudget});assert.equal(await f.run('budget'),false);assert.equal(f.calls.length,0);}
});
