import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {retireObsoleteNewsRuns} from './news-retire-obsolete-runs.mjs';
const sha='a'.repeat(40),old='b'.repeat(40);
function fixture({responds=false,moved=false}={}){
 const writes=[];let mainReads=0;
 return {writes,options:{repository:'owner/repo',sha,token:'fixture',delay:async()=>{},request:async(url,options)=>{
  const path=new URL(url).pathname;
  if(options.method==='POST'){writes.push(path);return new Response(null,{status:202});}
  if(path.endsWith('/git/ref/heads/main'))return Response.json({object:{sha:moved&&++mainReads>1?old:sha}});
  if(path.endsWith('/actions/workflows/operations-control-plane.yml/runs'))return Response.json({workflow_runs:[
   {id:1,name:'TRRB Operations [push]',head_branch:'main',head_sha:old,status:'in_progress'},
   {id:2,name:'TRRB Operations [push]',head_branch:'main',head_sha:sha,status:'in_progress'},
   {id:3,name:'TRRB Operations [push]',head_branch:'feature',head_sha:old,status:'in_progress'},
   {id:4,name:'TRRB Operations [maintenance]',head_branch:'main',head_sha:old,status:'in_progress'}]});
  if(path.endsWith('/actions/runs/1'))return Response.json({status:responds?'completed':'in_progress',head_sha:old});
  throw new Error(`Unexpected ${path}`);
 }}};
}
test('only obsolete main news producers that ignore normal cancellation can be forced',async()=>{
 const f=fixture();const result=await retireObsoleteNewsRuns(f.options);
 assert.deepEqual(f.writes,['/repos/owner/repo/actions/runs/1/cancel','/repos/owner/repo/actions/runs/1/force-cancel']);
 assert.deepEqual(result.retired,[{id:1,method:'force-requested'}]);
});
test('a responding run never gets forced, and a superseded verifier never cancels anything',async()=>{
 const normal=fixture({responds:true});await retireObsoleteNewsRuns(normal.options);assert.equal(normal.writes.length,1);
 const moved=fixture({moved:true});await retireObsoleteNewsRuns(moved.options);assert.deepEqual(moved.writes,[]);
});
test('the producer caller remains cancellable and the existing verifier owns retirement',()=>{
 const control=readFileSync('.github/workflows/operations-control-plane.yml','utf8');
 assert.match(control,/if: \$\{\{ !cancelled\(\) && needs\.automation-gate.result/);
 const verify=readFileSync('.github/workflows/news-forward-fix-install.yml','utf8');
 assert.match(verify,/news-retire-obsolete-runs.mjs/);assert.doesNotMatch(verify,/\/dispatches/);
});
