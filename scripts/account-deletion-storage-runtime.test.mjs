import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {deleteOwnedStorage}=require('../netlify/functions/_shared/delete-owned-storage.cjs');
const config={userId:'verified-user',baseUrl:'https://db.example',serviceKey:'server-key'};
test('storage deletion groups exact owned paths and rechecks until empty',async()=>{
 const batches=[[{bucket_id:'job-images',name:'verified-user/a.jpg'},{bucket_id:'job-images',name:'verified-user/b.jpg'},{bucket_id:'private-media',name:'verified-user/c.png'}],[]],removed=[];
 await deleteOwnedStorage({...config,rest:async(route,options)=>{assert.equal(route,'rpc/account_deletion_owned_storage');assert.deepEqual(options.body,{p_user_id:'verified-user'});return batches.shift();},requestJson:async(url,options)=>{assert.equal(options.method,'DELETE');removed.push([url,JSON.parse(options.body).prefixes]);}});
 assert.deepEqual(removed,[['https://db.example/storage/v1/object/job-images',['verified-user/a.jpg','verified-user/b.jpg']],['https://db.example/storage/v1/object/private-media',['verified-user/c.png']]]);
 assert.equal(batches.length,0);
});
test('no owned objects means no Storage API deletion',async()=>{
 await deleteOwnedStorage({...config,rest:async()=>[],requestJson:async()=>assert.fail('must not delete unrelated files')});
});
test('stalled storage cleanup is bounded and never claims completion',async()=>{
 let passes=0;
 await assert.rejects(deleteOwnedStorage({...config,rest:async()=>{passes++;return [{bucket_id:'private',name:'owned.png'}];},requestJson:async()=>[]}),/not complete/);
 assert.equal(passes,20);
});
function handler(shared){
 const context={exports:{},process:{env:{}},require:path=>path.includes('delete-owned-storage')?{deleteOwnedStorage}:shared,JSON,Date,Error,encodeURIComponent};
 vm.runInNewContext(fs.readFileSync(new URL('../netlify/functions/delete-account.js',import.meta.url),'utf8'),context);
 return context.exports.handler;
}
test('failed file cleanup prevents Auth deletion and success audit',async()=>{
 let authDeletes=0,audits=0;
 const run=handler({SUPABASE_URL:config.baseUrl,SERVICE_KEY:config.serviceKey,safeText:x=>String(x||''),rest:async(route)=>{if(route==='rpc/account_deletion_owned_storage')return [{bucket_id:'private',name:'owned.png'}];if(route==='account_deletion_audit')audits++;return null;},requestJson:async(url,options)=>{if(url.endsWith('/auth/v1/user'))return {id:'verified-user'};if(url.includes('/storage/'))throw Error('storage unavailable');if(options.method==='DELETE')authDeletes++;}});
 const result=await run({httpMethod:'POST',headers:{authorization:'Bearer session'},body:JSON.stringify({confirm:'DELETE',source:'ios'})});
 assert.equal(result.statusCode,500);assert.match(JSON.parse(result.body).error,/storage unavailable/);assert.equal(JSON.parse(result.body).deleted,undefined);assert.equal(authDeletes,0);assert.equal(audits,0);
});
test('client user ID is ignored and Auth deletion follows verified empty storage',async()=>{
 const operations=[];
 const run=handler({SUPABASE_URL:config.baseUrl,SERVICE_KEY:config.serviceKey,safeText:x=>String(x||''),rest:async(route,options)=>{operations.push(route);if(route==='rpc/account_deletion_owned_storage'){assert.equal(options.body.p_user_id,'verified-user');return [];}return null;},requestJson:async(url)=>{if(url.endsWith('/auth/v1/user'))return {id:'verified-user'};assert.equal(url,'https://db.example/auth/v1/admin/users/verified-user');operations.push('auth-delete');return {};}});
 const result=await run({httpMethod:'POST',headers:{authorization:'Bearer session'},body:JSON.stringify({confirm:'DELETE',source:'ios',userId:'other-user'})});
 assert.equal(result.statusCode,200,result.body);assert.equal(JSON.parse(result.body).deleted,true);
 assert.deepEqual(operations,['account_deletion_requests','rpc/account_deletion_owned_storage','auth-delete','account_deletion_audit']);
});
