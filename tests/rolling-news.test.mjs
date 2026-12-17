import {plan,isHot,similar,validate,bucket,checkedJson} from '../scripts/rolling-news.mjs';
import assert from 'node:assert/strict';
for(const [h,n] of [[5,12],[8,27],[11,45],[17,75],[20,90],[21,95],[22,97],[23,100]])assert.equal(plan(h,59),n);
let previous=0;
for(let hour=0;hour<24;hour++){
 const target=hour<6?2:hour<9?5:hour<12?6:hour<22?5:hour===22?2:3;
 const start=previous;
 for(let minute=0;minute<60;minute++){
   const value=plan(hour,minute);
   assert(value>=previous&&value<=previous+1);
   assert(value<=start+target);
   previous=value;
 }
 assert.equal(previous-start,target);
}
assert.equal(previous,100);
assert.equal(plan(21,0),91);
assert.equal(plan(22,0),96);
assert.equal(plan(23,0),98);
for(const a of [{category_name:'中国热门头条'},{source_account:'@whyyoutouzhele'},{primary_section:'hot-headlines'},{automation_source:'rolling-hot'}])assert(isHot(a));
assert(!isHot({primary_section:'us-politics',source_account:'@DOJ_EOIR'}));
assert(similar('移民法官在纽约就职','移民法官在纽约就职。'));assert(!similar('华人捐款','移民政策'));
assert.equal(bucket('习近平会见特朗普'),3);
let a={title:'纽约法庭新增法官',en:'Court',summary:'移民法庭',body:'甲'.repeat(3500),tags:['法院','移民','纽约','法官','美国'],level:2};
assert.equal(validate(a,false).count,3500);
assert.throws(()=>validate({...a,title:'争议'},false));assert.throws(()=>validate({...a,tags:['法院']},false));
for(const [level,n] of [[0,800],[1,1500],[2,3500]]){validate({...a,level,body:'甲'.repeat(n)},true);assert.throws(()=>validate({...a,level,body:'甲'.repeat(n-1)},true))}
console.log('schedule, exclusions, deduplication and publishing limits passed')

assert.deepEqual(await checkedJson({ok:true,json:async()=>({data:[1]})}),{data:[1]});
await assert.rejects(checkedJson({ok:false,status:400,url:'https://api.x.com/2/tweets/search/recent',json:async()=>({title:'Invalid Request',errors:[{message:'query operator is invalid'}]})}),/HTTP 400 api.x.com: Invalid Request.*query operator is invalid/);
await assert.rejects(checkedJson({ok:false,status:502,url:'https://api.x.com/2/tweets/search/recent',json:async()=>{throw Error('not JSON')}}),/HTTP 502 api.x.com/);
await assert.rejects(checkedJson({ok:false,status:401,url:'https://api.openai.com/v1/responses',json:async()=>({detail:'Bearer secret-value sk-test-secret'})}),e=>!e.message.includes('secret-value')&&!e.message.includes('sk-test-secret')&&e.message.includes('[redacted]'));
await assert.rejects(checkedJson({ok:false,status:400,url:'https://api.x.com/2/tweets/search/recent',json:async()=>({detail:'x'.repeat(3000)})}),e=>e.message.length<=500);

const {reviewCopy}=await import('../scripts/rolling-news.mjs');
const short=()=>({...a,level:0,body:'甲'.repeat(765)});
assert.equal((await reviewCopy(short(),true,async reason=>{assert.match(reason,/765.*800/);return '甲'.repeat(920)})).count,920);
assert.match((await reviewCopy(short(),true,async()=>null)).reason,/765/);
assert.match((await reviewCopy(short(),true,async()=>'甲'.repeat(799))).reason,/799/);
assert.match((await reviewCopy(short(),true,async()=>'甲'.repeat(1501))).reason,/1501/);
assert.match((await reviewCopy(short(),true,async()=>'https://example.org'+'甲'.repeat(805))).reason,/标记/);
await assert.rejects(reviewCopy(short(),true,async()=>{throw Error('HTTP 429')}),/HTTP 429/);
assert.equal((await reviewCopy(a,false,async()=>assert.fail())).count,3500);
console.log('editorial repair, review and failure propagation passed');
