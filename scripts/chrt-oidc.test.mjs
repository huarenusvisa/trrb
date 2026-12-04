import test from 'node:test';
import assert from 'node:assert/strict';
import {createChrtPoster} from './chrt-oidc.mjs';
const environment={ACTIONS_ID_TOKEN_REQUEST_URL:'https://oidc.example/token',ACTIONS_ID_TOKEN_REQUEST_TOKEN:'job-credential'};
test('renews before token expiry and retains bounded batches unchanged',async()=>{
 let now=0,minted=0;const sent=[];
 const post=createChrtPoster({environment,clock:()=>now,fetchImpl:async(url,init)=>{
  if(String(url).startsWith('https://oidc.example')){minted++;return Response.json({value:'identity-'+minted});}
  sent.push({token:init.headers.Authorization,body:JSON.parse(init.body)});return Response.json({ok:true});
 }});
 await post([{id:1}]);now=179999;await post([{id:2}]);now=180000;await post([{id:3}]);
 assert.equal(minted,2);assert.deepEqual(sent.map(x=>x.token),['Bearer identity-1','Bearer identity-1','Bearer identity-2']);
 assert.deepEqual(sent[2].body,{records:[{id:3}],syncMode:'upsert'});
});
test('refreshes once after a 401 without retrying other errors',async()=>{
 let minted=0,calls=0;
 const post=createChrtPoster({environment,fetchImpl:async(url)=>{
  if(String(url).startsWith('https://oidc.example'))return Response.json({value:'identity-'+(++minted)});
  return new Response('',{status:++calls===1?401:503});
 }});
 assert.equal((await post([{id:1}])).status,503);assert.equal(minted,2);assert.equal(calls,2);
});
test('does not send records when OIDC minting fails',async()=>{
 let calls=0;const post=createChrtPoster({environment,fetchImpl:async()=>{calls++;return new Response('',{status:403});}});
 await assert.rejects(post([]),/OIDC: 403/);assert.equal(calls,1);
});
