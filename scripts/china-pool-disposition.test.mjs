import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../netlify/functions/china-hot-pool-admin.js',import.meta.url),'utf8');
function setup(candidate={id:8589,decision:'review_required',updated_at:'v1',raw_text:'original',ai_payload:{last_generated_draft:{content:'draft'}}}){
 const calls=[];const exports={};
 vm.runInNewContext(source,{exports,require:()=>({authenticateAdmin:async()=>({user:{id:'editor'}}),safeText:(s,n)=>String(s||'').slice(0,n),rest:async(table,options)=>{calls.push({table,...options});if(options.method==='PATCH')return[{id:candidate.id}];return[candidate];}})});
 return{calls,call:async(input)=>{const r=await exports.handler({httpMethod:'POST',body:JSON.stringify(input)});return{status:r.statusCode,data:JSON.parse(r.body)};}};
}
test('assigned batch listing bypasses latest-200 cutoff but remains inside original window',async()=>{
 const s=setup();assert.equal((await s.call({action:'list',batch:'20261208-81'})).status,200);
 const q=s.calls[0].query;assert.equal(q.limit,'81');assert.equal(q.pipeline,'eq.china-hot-li-teacher-v2');assert.match(q.and,/2026-12-08T05:00:00Z/);assert.match(q.and,/2026-12-08T19:39:08.619Z/);assert.equal(q.decision,undefined);assert.match(q.id,/8517,8518/);assert.match(q.id,/8597\)$/);
});
test('duplicate disposition preserves source and draft, records destination and locks automatic retries',async()=>{
 const s=setup();const r=await s.call({action:'close_review',id:8589,updated_at:'v1',disposition:'duplicate',reason:'同一被告同一起诉，无实质新进展，合并已刊原稿',merged_url:'https://trrb.net/a/original'});assert.equal(r.status,200);
 const patch=s.calls.find(c=>c.method==='PATCH');assert.equal(patch.body.decision,'duplicate');assert.equal(patch.body.ai_payload.last_generated_draft.content,'draft');assert.equal(patch.body.ai_payload.manual_editor_lock,true);assert.equal(patch.body.raw_text,undefined);assert.equal(patch.query.updated_at,'eq.v1');assert.ok(!s.calls.some(c=>c.method==='DELETE'));
});
test('stale revisions and published articles cannot be closed',async()=>{
 assert.equal((await setup().call({action:'close_review',id:8589,updated_at:'old'})).status,409);
 assert.equal((await setup({id:8589,decision:'published'}).call({action:'close_review',id:8589})).status,409);
});
test('duplicate without public destination or specific evidence is rejected',async()=>{
 const s=setup();assert.equal((await s.call({action:'close_review',id:8589,updated_at:'v1',disposition:'duplicate',reason:'同一案件没有实质新进展，重复已刊原稿'})).status,400);
 assert.equal((await s.call({action:'close_review',id:8589,updated_at:'v1',disposition:'unsupported',reason:'不发'})).status,400);
});
