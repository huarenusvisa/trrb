import {plan,isHot,similar,validate,bucket,checkedJson} from '../scripts/rolling-news.mjs';
import assert from 'node:assert/strict';
import {lanePlan,chinaLane} from '../scripts/rolling-news.mjs';
for(const [h,n] of [[5,12],[8,27],[11,45],[17,75],[21,95],[23,100]])assert.equal(plan(h,59),n);
let previous=0;
for(let j=0;j<1440;j++){
 const h=Math.floor(j/60),m=j%60;
 const n=plan(h,m);
 assert(n>=previous&&n<=previous+1);
 assert.equal(n,lanePlan(h,m,true)+lanePlan(h,m,false));
 previous=n;
}
assert.equal(previous,100);
assert.equal(lanePlan(23,59,true),60);
assert.equal(lanePlan(23,59,false),40);
assert.equal(chinaLane({category_name:'中国政治',title:'习近平'}),'regular');
assert.equal(chinaLane({source_account:'@whyyoutouzhele',primary_section:'hot-headlines'}),'hot');
for(const primary_section of ['us-politics','ice','iceandpolice','immigrate'])assert.equal(chinaLane({primary_section}),null);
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

import {quotas,xiOpen,topicsFor} from '../scripts/rolling-news.mjs';
assert.deepEqual(quotas,{hot:60,regular:40,xiMax:8});
for(let i=0;i<=8;i++){
 const rows=Array.from({length:15},(_,j)=>({primary_section:'china-politics',desk_topic:j<i?'3':'2'}));
 assert.equal(xiOpen(rows),i<8);
 assert.deepEqual(topicsFor(false,rows),i<8?[2,3]:[2]);
 assert.deepEqual(topicsFor(true,rows),[6]);
}
assert.equal(chinaLane({primary_section:'hot-headlines',title:'习近平会见外宾'}),'regular');
assert.equal(chinaLane({primary_section:'china-politics',source_account:'@whyyoutouzhele'}),'regular');
for(const hot of [true,false]){
 let last=0;
 for(let m=0;m<1440;m++){let due=lanePlan(Math.floor(m/60),m%60,hot);assert(due>=last&&due<=last+1);last=due}
}
console.log('100 articles: 60 headlines, 40 politics including optional 0-8 Xi stories passed');

const {validTags,editorialFailure}=await import('../scripts/rolling-news.mjs');
assert.equal(validTags([' 北京 ','北京','教育','政策','学校','招生']).length,5);
assert.equal(validTags(['北京','北京','教育','政策','学校']).length,4);
assert.equal(editorialFailure(new Error('no usable image')),true);
assert.equal(editorialFailure(Object.assign(new Error('正文须改写'),{statusCode:400})),true);
assert.equal(editorialFailure(new Error('HTTP 401 api.openai.com')),false);
assert.equal(editorialFailure(new Error('publication readback')),false);

const {findRollingCover}=await import('../scripts/rolling-news.mjs');
let imageRequests=[];
const fakeFetch=async url=>{imageRequests.push(String(url));return new Response('image',{headers:{'Content-Type':'image/jpeg'}})};
assert.deepEqual(await findRollingCover({img:['https://pbs.twimg.com/media/example.jpg'],user:'source'},null,{fetcher:fakeFetch,sourceImages:async()=>assert.fail('original photo must win')}),['https://pbs.twimg.com/media/example.jpg','原帖配图或视频画面，来源 @source']);
imageRequests=[];
assert.equal(await findRollingCover({img:['http://127.0.0.1/private'],url:''},null,{fetcher:fakeFetch,sourceImages:async()=>[]}),undefined);
assert.equal(imageRequests.length,0);
const sourceCover=await findRollingCover({img:[],url:'https://www.bbc.com/news/story'},null,{fetcher:fakeFetch,sourceImages:async()=>[{url:'https://ichef.bbci.co.uk/news/photo.jpg'}]});
assert.equal(sourceCover[0],'https://ichef.bbci.co.uk/news/photo.jpg');
console.log('original/source image priority and unsafe image rejection passed');

assert.equal(await findRollingCover({img:[],url:''},'Beijing',{fetcher:async()=>Response.json({query:{pages:{}}}),sourceImages:async()=>[]}),undefined);

for(const host of ['i2.chinanews.com.cn','i2.chinanews.com']){
 const value=await findRollingCover({img:[],url:'https://www.chinanews.com.cn/sh/story.shtml'},null,{fetcher:fakeFetch,sourceImages:async()=>[{url:'https://'+host+'/photo.jpg'}]});
 assert.equal(value[0],'https://'+host+'/photo.jpg');
}
console.log('China News original image domains accepted');
