import {plan,isHot,similar,validate,bucket,checkedJson} from '../scripts/rolling-news.mjs';
import assert from 'node:assert/strict';
import {lanePlan,chinaLane,newsLane,laneTopics,sectionFor} from '../scripts/rolling-news.mjs';
for(const [h,n] of [[2,15],[5,30],[8,45],[11,60],[17,90],[21,110],[23,120]])assert.equal(plan(h,59),n);
let previous=0;
for(let j=0;j<1440;j++){
 const h=Math.floor(j/60),m=j%60;
 const n=plan(h,m);
 assert(n>=previous&&n<=previous+2);
 assert.equal(n,lanePlan(h,m,true)+lanePlan(h,m,false)+lanePlan(h,m,'us'));
 previous=n;
}
assert.equal(previous,120);
assert.equal(lanePlan(23,59,true),84);
assert.equal(lanePlan(23,59,false),12);
assert.equal(lanePlan(23,59,'us'),24);
const {workerCount}=await import('../scripts/rolling-pool.mjs');
assert.equal(workerCount,6);
assert.deepEqual(laneTopics('us',[]),[0,1]);
assert.equal(sectionFor('us',0),'iceandpolice');
assert.equal(sectionFor('us',1),'us-politics');
assert.throws(()=>sectionFor('us',4),/unavailable/);
assert.throws(()=>sectionFor('hot',0),/unavailable/);
assert.throws(()=>sectionFor('regular',1),/unavailable/);
for(const topic of [0,1])assert.equal(newsLane({automation_source:'rolling-us',primary_section:sectionFor('us',topic),metadata:{desk_topic:topic}}),'us');
assert.equal(newsLane({automation_source:'rolling-us',primary_section:'immigrate',metadata:{desk_topic:4}}),null);
assert.equal(newsLane({automation_source:'rolling-hot',primary_section:'iceandpolice',category_name:'ICE执法与警情'}),null);
assert.throws(()=>laneTopics('bia',[]),/unknown lane/);
const {searchStart}=await import('../scripts/rolling-news.mjs');
const cursorNow=Date.parse('2026-12-18T15:00:00Z');
const cursorHistory=[{details:{feeds:{ice:{feedAt:cursorNow-600000,fullAt:cursorNow-3600000},politics:{feedAt:cursorNow-900000,fullAt:cursorNow-3600000}}}}];
assert.equal(searchStart(cursorHistory,'ice',cursorNow,43200000).start,cursorNow-1200000);
assert.equal(searchStart(cursorHistory,'politics',cursorNow,43200000).start,cursorNow-1500000);
assert.equal(searchStart(cursorHistory,'unknown',cursorNow,43200000).start,cursorNow-43200000);
assert.equal(chinaLane({category_name:'中国政治',title:'习近平'}),null);
assert.equal(chinaLane({source_account:'@whyyoutouzhele',primary_section:'hot-headlines'}),'hot');
for(const primary_section of ['us-politics','ice','iceandpolice','immigrate'])assert.equal(chinaLane({primary_section}),null);
for(const a of [{category_name:'中国热门头条'},{source_account:'@whyyoutouzhele'},{primary_section:'hot-headlines'},{automation_source:'rolling-hot'}])assert(isHot(a));
assert(!isHot({primary_section:'us-politics',source_account:'@DOJ_EOIR'}));
assert(similar('移民法官在纽约就职','移民法官在纽约就职。'));assert(!similar('华人捐款','移民政策'));
assert.equal(bucket('习近平会见特朗普'),3);
let a={title:'纽约法庭新增法官',en:'Court',summary:'移民法庭',body:'甲'.repeat(3500),tags:['法院','移民','纽约','法官','美国'],level:2};
assert.equal(validate(a,false).count,3500);
validate({...a,level:0,body:'甲'.repeat(400)},false);
validate({...a,level:0,body:'甲'.repeat(1500)},false);
assert.throws(()=>validate({...a,level:0,body:'甲'.repeat(399)},false));
assert.throws(()=>validate({...a,level:0,body:'甲'.repeat(1501)},false));
assert.throws(()=>validate({...a,title:'争议'},false));assert.throws(()=>validate({...a,tags:['法院']},false));
for(const [level,n,max] of [[0,400,1500],[2,3500,5500]]){validate({...a,level,body:'甲'.repeat(n)},true);validate({...a,level,body:'甲'.repeat(max)},true);assert.throws(()=>validate({...a,level,body:'甲'.repeat(n-1)},true));assert.throws(()=>validate({...a,level,body:'甲'.repeat(max+1)},true))}
assert.throws(()=>validate({...a,level:1,body:'甲'.repeat(2000)},true))
console.log('schedule, exclusions, deduplication and publishing limits passed')

assert.deepEqual(await checkedJson({ok:true,json:async()=>({data:[1]})}),{data:[1]});
await assert.rejects(checkedJson({ok:false,status:400,url:'https://api.x.com/2/tweets/search/recent',json:async()=>({title:'Invalid Request',errors:[{message:'query operator is invalid'}]})}),/HTTP 400 api.x.com: Invalid Request.*query operator is invalid/);
await assert.rejects(checkedJson({ok:false,status:502,url:'https://api.x.com/2/tweets/search/recent',json:async()=>{throw Error('not JSON')}}),/HTTP 502 api.x.com/);
await assert.rejects(checkedJson({ok:false,status:401,url:'https://api.openai.com/v1/responses',json:async()=>({detail:'Bearer secret-value sk-test-secret'})}),e=>!e.message.includes('secret-value')&&!e.message.includes('sk-test-secret')&&e.message.includes('[redacted]'));
await assert.rejects(checkedJson({ok:false,status:400,url:'https://api.x.com/2/tweets/search/recent',json:async()=>({detail:'x'.repeat(3000)})}),e=>e.message.length<=500);

const {reviewCopy}=await import('../scripts/rolling-news.mjs');
const short=()=>({...a,level:0,body:'甲'.repeat(365)});
assert.equal((await reviewCopy(short(),true,async reason=>{assert.match(reason,/365.*400/);return '甲'.repeat(520)})).count,520);
assert.match((await reviewCopy(short(),true,async()=>null)).reason,/365/);
assert.match((await reviewCopy(short(),true,async()=>'甲'.repeat(399))).reason,/399/);
assert.equal((await reviewCopy(short(),true,async()=>'甲'.repeat(1500))).count,1500);
assert.match((await reviewCopy(short(),true,async()=>'甲'.repeat(1501))).reason,/1501/);
assert.match((await reviewCopy(short(),true,async()=>'https://example.org'+'甲'.repeat(805))).reason,/标记/);
await assert.rejects(reviewCopy(short(),true,async()=>{throw Error('HTTP 429')}),/HTTP 429/);
assert.equal((await reviewCopy(a,false,async()=>assert.fail())).count,3500);
console.log('editorial repair, review and failure propagation passed');

import {quotas,xiOpen,topicsFor,supplementOrder,biaLead,commissionedStatus,commissionedNote,rejectLead,clearSourceMarkers} from '../scripts/rolling-news.mjs';
assert.deepEqual(quotas,{hot:84,regular:12,us:24,xiMax:5});
assert.equal(supplementOrder({}),null);
assert.equal(supplementOrder({NEWS_SUPPLEMENT_HOT:'0',NEWS_SUPPLEMENT_ICE:'',NEWS_SUPPLEMENT_TRUMP:'no',NEWS_SUPPLEMENT_BIA:'0'}),null);
assert.deepEqual(supplementOrder({NEWS_SUPPLEMENT_HOT:'20',NEWS_SUPPLEMENT_ICE:'5',NEWS_SUPPLEMENT_TRUMP:'5',NEWS_SUPPLEMENT_BIA:'5'}),{hot:20,ice:5,trump:5,bia:5});
assert.equal(supplementOrder({NEWS_SUPPLEMENT_BIA:'99'}).bia,40);
assert.equal(supplementOrder({NEWS_SUPPLEMENT_URL:'https://example.com/nope'}),null);
assert.equal(commissionedStatus({NEWS_SUPPLEMENT_URL:'https://x.com/leige88888/status/2135245595191427490?s=46'}),'2135245595191427490');
assert.deepEqual(supplementOrder({NEWS_SUPPLEMENT_URL:'https://x.com/leige88888/status/2135245595191427490'}),{hot:0,ice:0,trump:0,bia:0});
assert.match(commissionedNote({id:'2135245595191427490'},{NEWS_SUPPLEMENT_URL:'https://x.com/leige88888/status/2135245595191427490'}),/12月14日/);
assert.equal(commissionedNote({id:'1'},{NEWS_SUPPLEMENT_URL:'https://x.com/leige88888/status/2135245595191427490'}),'');
{
 const env={NEWS_SUPPLEMENT_URL:'https://x.com/fomoooomi/status/2135358442017521762'};
 const lead={id:'2135358442017521762',text:'网传上海副市长张小宏与一名账号存在私下交往，尚无权威证实。'};
 const previous=process.env.NEWS_SUPPLEMENT_URL;
 process.env.NEWS_SUPPLEMENT_URL=env.NEWS_SUPPLEMENT_URL;
 try{
  assert.match(commissionedNote(lead,env),/我爹和市长/);
  assert.match(commissionedNote(lead,env),/不要用网传/);
  assert.equal(rejectLead('hot',lead),false);
  assert.match(commissionedNote({id:'2136145719719571545'},{NEWS_SUPPLEMENT_URL:'https://x.com/juntaohello/status/2136145719719571545'}),/许艺馨的父亲称女儿离世/);
  assert.match(commissionedNote({id:'2136091853980103123'},{NEWS_SUPPLEMENT_URL:'https://x.com/whyyoutouzhele/status/2136091853980103123'}),/不写制作方法/);
  const dirty='网传原帖X账号@Fomoooomi称，网名翠五最美业主写道我爹和市长关系好。来源：https://x.com/fomoooomi/status/1 据帖文 anna167167167';
  const clean=clearSourceMarkers(dirty,'Fomoooomi');
  const {publicCopyViolation}=await import('../netlify/shared/reader-copy.mjs');
  assert.equal(publicCopyViolation({title:'网传上海副市长打牌照片',summary:'有帖文称关系未经证实',body:clean},{user:'Fomoooomi'}),false);
  assert.match(clean,/翠五最美业主/);
  assert.match(clean,/我爹和市长/);
  assert.doesNotMatch(clean,/Fomoooomi|原帖|X账号|来源/i);
 }finally{if(previous===undefined)delete process.env.NEWS_SUPPLEMENT_URL;else process.env.NEWS_SUPPLEMENT_URL=previous;}
 assert.equal(rejectLead('hot',lead),true);
}
assert.equal(biaLead({text:'The BIA designated Matter of Chen as precedent',url:'https://x.com/DOJ_EOIR/status/1'}),true);
assert.equal(biaLead({text:'ICE arrested 12 people in Chicago',url:'https://x.com/ICEgov/status/2'}),false);
const {biaHeadline,biaParts,biaDeepCopy,writeBiaDeep,biaSectionText,sameBiaStory}=await import('../scripts/rolling-news.mjs');
const titleStandard=(await import('../netlify/functions/_shared/news-writing-standard.js')).default;
for(const title of [biaHeadline('很长的判例标题，还带第二个逗号和问号？'),biaHeadline('')]){
 assert.equal(titleStandard.titleStyleErrors(title).length,0,title);
 assert.ok([...title.replace(/\s/g,'')].length<=32,title);
 assert.match(title,/移民上诉委员会/);
}
assert.equal(biaParts.length,4);
assert.match(biaDeepCopy,/事情的原因/);
assert.match(biaDeepCopy,/移民上诉委员会的判决/);
assert.match(biaDeepCopy,/移民法庭为什么这样判/);
assert.match(biaDeepCopy,/对后期移民案件的影响/);
assert.match(biaDeepCopy,/不得以材料不够为由改成短讯/);
assert.doesNotMatch(biaDeepCopy,/材料不够就少写/);
assert.equal(sameBiaStory('移民上诉委员会拒绝伊朗申请人调取，确认首次毒品违法不免除驱逐','移民上诉委员会裁定，维持萨尔瓦多家庭群体否定'),false);
assert.equal(sameBiaStory('移民上诉委员会拒绝伊朗申请人调取，确认首次毒品违法不免除驱逐','移民上诉委员会裁定，伊朗首次毒品违法不免除驱逐'),true);
assert.equal(sameBiaStory('移民上诉委员会裁定，该案裁决要点','移民上诉委员会裁定，另一裁决要点'),false);
assert.equal(biaSectionText({paragraphs:['甲'.repeat(79),'乙'.repeat(80)]}),'乙'.repeat(80));
{
 const block=(i,n)=>Array.from({length:n},(_,k)=>String.fromCharCode(0x4e00+i*40+(k%40))).join('');
 const seen=new Map();
 const body=await writeBiaDeep(async prompt=>{
  const m=prompt.match(/现在只写第(\d)段/);
  assert.ok(m,prompt.slice(0,60));
  const i=Number(m[1]);
  const n=(seen.get(i)||0)+1; seen.set(i,n);
  if(n===2)assert.match(prompt,/不到880/);
  return {paragraphs:[block(i-1,n===1?120:960)]};
 },'裁决材料');
 const han=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
 assert.equal([...seen.values()].reduce((a,b)=>a+b,0),8);
 assert.ok(han(body)>=3500&&han(body)<=5500,String(han(body)));
 assert.equal((body.match(/\n\n/g)||[]).length,3);
}
{
 const block=(i,n)=>Array.from({length:n},(_,k)=>String.fromCharCode(0x5000+i*40+(k%40))).join('');
 const body=await writeBiaDeep(async prompt=>{
  const m=prompt.match(/现在只写第(\d)段/);
  assert.ok(m);
  return {paragraphs:[block(Number(m[1])-1,2000)]};
 },'裁决材料');
 const han=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
 assert.ok(han(body)<=5500&&han(body)>=3500,String(han(body)));
}
{
 const block=(i,n)=>Array.from({length:n},(_,k)=>String.fromCharCode(0x5400+i*40+(k%40))).join('');
 let pads=0;
 const body=await writeBiaDeep(async prompt=>{
  const m=prompt.match(/现在只写第(\d)段/);
  if(m)return {paragraphs:[block(Number(m[1])-1,800)]};
  assert.match(prompt,/还差至少/);
  pads++;
  return {paragraphs:[block(8,420)]};
 },'裁决材料');
 const han=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
 assert.equal(pads,1);
 assert.ok(han(body)>=3500&&han(body)<=5500,String(han(body)));
}
const {intakeReason}=await import('../scripts/rolling-intake.mjs');
const biaPost={text:'The Board designated Matter of Chen as a BIA precedent on asylum.',user:'DOJ_EOIR',url:'https://x.com/DOJ_EOIR/status/1',id:'1',created_at:new Date().toISOString()};
const previousBia=process.env.NEWS_SUPPLEMENT_BIA;
delete process.env.NEWS_SUPPLEMENT_BIA;
assert.equal(intakeReason('us',biaPost),'no_action');
process.env.NEWS_SUPPLEMENT_BIA='5';
assert.equal(intakeReason('us',biaPost),'');
if(previousBia===undefined)delete process.env.NEWS_SUPPLEMENT_BIA;else process.env.NEWS_SUPPLEMENT_BIA=previousBia;
for(let i=0;i<=5;i++){
 const rows=Array.from({length:15},(_,j)=>({primary_section:'china-politics',desk_topic:j<i?'3':'2'}));
 assert.equal(xiOpen(rows),i<5);
 assert.deepEqual(topicsFor(false,rows),i<5?[2,3]:[2]);
 assert.deepEqual(topicsFor(true,rows),[6]);
}
assert.equal(chinaLane({primary_section:'hot-headlines',title:'习近平会见外宾'}),'regular');
assert.equal(chinaLane({primary_section:'china-politics',source_account:'@whyyoutouzhele'}),'regular');
for(const hot of [true,false,'us']){
 let last=0;
 for(let m=0;m<1440;m++){let due=lanePlan(Math.floor(m/60),m%60,hot);assert(due>=last&&due<=last+2);last=due}
}
console.log('120 articles: 84 headlines, up to 12 verified full minister or higher cases, 24 US news; six workers passed');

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
assert.deepEqual(await findRollingCover({img:['https://pbs.twimg.com/media/example.jpg'],user:'source'},null,{fetcher:fakeFetch,sourceImages:async()=>assert.fail('no source pages to fetch without links')}),['https://pbs.twimg.com/media/example.jpg','相关影像']);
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

const {deskConflict,sameDayRetell}=await import('../scripts/rolling-news.mjs');
assert(deskConflict('regular',2,'江西南昌推动打造六城战略，激发城市持续活力'));
assert(deskConflict('regular',2,'长沙黑石村安置房面积缩水，村民促纪委介入调查'));
assert(deskConflict('regular',2,'省委书记因安置房项目受贿被查'));
assert(!deskConflict('regular',2,'河南省委原书记测试甲被查'));
assert(deskConflict('us',0,'哈尔滨中央大街灯饰亮灯','Ice sculptures attract visitors'));
assert(deskConflict('us',0,'黄河以南将迎雨雪冰冻天气'));
assert(deskConflict('us',0,'佛州选民虚报美国公民身份','HSI参与调查'));
assert(!deskConflict('us',0,'美国ICE谴责暴力威胁联邦执法人员'));
assert.equal(deskConflict('us',0,'数千名索马里难民将被移送','政府称已经着手','DHSgov\nDHS begins removal of refugees without permanent residency'),'');
assert.equal(deskConflict('us',1,'美国国会通过新法案'),'美国时政只收总统、副总统、国务卿、最高法院、州长、白宫幕僚长和内阁部长');
assert.equal(deskConflict('us',1,'白宫幕僚长米勒派手下接触民主党','《华盛顿邮报》报道米勒派人谈药价'),'');
assert.equal(deskConflict('us',1,'司法部长公布年度执法重点'),'');
assert.equal(deskConflict('us',1,'众议院民主党领袖拒绝会面'),'美国时政只收总统、副总统、国务卿、最高法院、州长、白宫幕僚长和内阁部长');
assert.equal(deskConflict('us',1,'尼日利亚总统下令关闭部分与尼日尔边境口岸','边境移民被安置'),'外国国内新闻不属于美国执法或美国政治');
assert.equal(deskConflict('us',1,'特朗普宣布对进口无烟煤加征关税','白宫以国家安全为由'),'');
for(const title of ['新泽西男子共谋分销可卡因获刑','纽约法拉盛跻身十大购物商圈','加州奥克兰两名八旬华人接连遇袭']){
 assert(deskConflict('us',1,title));
 assert(deskConflict('hot',6,title));
}
assert(!deskConflict('hot',6,'美国警方刑事起诉焚烧五星红旗的两名男子','棕榈滩县看守所12月14日入所记录'));
assert.equal(deskConflict('hot',6,'美国网红贵州行，省台制作宣传内容'),'');
assert(deskConflict('us',1,'美国网红贵州行，省台制作宣传内容'));
for (const title of ['四家中企计划登陆港交所，优艾智合拟融资超一亿美元','坦桑尼亚码头建设项目吸纳当地工人，中方提供培训提升技能','辽宁舰航母完成两月远海训练，创中国海军海上部署纪录','巴斯夫广东湛江一体化基地全面投产，打造绿色低碳石化产业']) {
  assert.equal(deskConflict('hot',6,title), '拒绝广告及宣传稿');
}
assert(!deskConflict('hot',6,'上海市场监管局通报某品牌奶粉检出风险并召回'));
assert.equal(deskConflict('hot',6,'青海省人大常委会原副主任鸟成云接受审查调查','公开报道称其为副部级'),'');
assert.equal(deskConflict('hot',6,'江苏省生态环境厅党组成员、副厅长王燕枫接受审查调查'),'');
assert.equal(deskConflict('hot',6,'基金委副主任闫金定被开除公职，涉嫌受贿移送检察'),'');
assert.equal(sameDayRetell('中央纪委监委发布通报，工行河北副行长李明海正接受纪律审查','江苏生态环境厅副厅长王燕枫接受纪律审查'),false);
assert.equal(sameDayRetell('中央纪委监委发布通报，工行河北副行长李明海正接受纪律审查','基金委副主任闫金定被开除公职，涉嫌受贿移送检察'),false);
assert.equal(sameDayRetell('中央纪委监委发布通报，工行河北副行长李明海正接受纪律审查','青海人大原副主任鸟成云接受审查调查'),false);
assert.equal(sameDayRetell('岳阳执法人员用天线仪检查烟花爆竹','本科同学微信要求好友报送姓名和手机号'),false);
assert.equal(sameDayRetell('岳阳执法人员用天线仪检查烟花爆竹','西安有视频称信达辰樾府澜苑工人站上高层楼体外侧讨薪'),false);
const {commissionedHold,verifiedDisciplineDraft,keepCommissionedLead,commissionedDesk}=await import('../scripts/rolling-news.mjs');
const {prioritizeQueue}=await import('../scripts/rolling-priority.mjs');
const {publicCopyViolation}=await import('../netlify/shared/reader-copy.mjs');
const {isChinaPolitical}=await import('../netlify/shared/editorial-topics.mjs');
const priorSupplement=process.env.NEWS_SUPPLEMENT_URL;
process.env.NEWS_SUPPLEMENT_URL='https://x.com/wangwenhaha0518/status/2135986499581862273';
const wechatPost={id:'2135986499581862273',created_at:'2026-12-24T06:30:40.000Z'};
assert.equal(commissionedHold(wechatPost,Date.parse('2026-12-25T18:08:00Z')),true);
assert.equal(commissionedHold(wechatPost,Date.parse('2026-12-26T08:00:00Z')),false);
assert.equal(commissionedHold({id:'2136452079371931653',created_at:'2026-12-25T13:20:43.000Z'},Date.parse('2026-12-25T18:08:00Z')),false);
process.env.NEWS_SUPPLEMENT_URL='';
assert.equal(commissionedHold(wechatPost,Date.parse('2026-12-25T18:08:00Z')),false);
process.env.NEWS_SUPPLEMENT_URL='https://x.com/satireorcry1/status/2135869307993125017';
const treePost={id:'2135869307993125017',created_at:'2026-12-23T22:45:00.000Z'};
assert.equal(commissionedHold(treePost,Date.parse('2026-12-25T19:30:00Z')),true);
assert.equal(commissionedHold(treePost,Date.parse('2026-12-25T23:00:00Z')),false);
assert.equal(commissionedHold(wechatPost,Date.parse('2026-12-25T19:30:00Z')),false);
if(priorSupplement===undefined)delete process.env.NEWS_SUPPLEMENT_URL;else process.env.NEWS_SUPPLEMENT_URL=priorSupplement;
process.env.NEWS_SUPPLEMENT_URL='https://x.com/wangwenhaha0518/status/2135986499581862273';
const wechatRow={id:14570,decision:'pending',raw_payload:{id:'2135986499581862273',user:'Wangwenhaha0518',url:'https://x.com/Wangwenhaha0518/status/2135986499581862273',text:'多年不联系的本科男同学发消息：',created_at:'2026-12-24T06:30:40.000Z',topic:6}};
const agedOut=prioritizeQueue([wechatRow],()=>[],Date.parse('2026-12-25T18:22:00Z'));
assert.equal(agedOut.length,0);
const restored=keepCommissionedLead(agedOut,[wechatRow],()=>true);
assert.equal(restored[0]?.raw_payload.id,'2135986499581862273');
assert.equal(keepCommissionedLead(agedOut,[wechatRow],()=>false).length,0);
const ahead={raw_payload:{id:'1'},decision:'pending'};
assert.equal(keepCommissionedLead([wechatRow,ahead],[wechatRow],()=>true)[0].raw_payload.id,'2135986499581862273');
assert.equal(keepCommissionedLead([ahead,wechatRow],[wechatRow],()=>true)[0].raw_payload.id,'2135986499581862273');
if(priorSupplement===undefined)delete process.env.NEWS_SUPPLEMENT_URL;else process.env.NEWS_SUPPLEMENT_URL=priorSupplement;
for(const [id,user] of [['2136452079371931653','jacy71139567'],['2135986499581862273','Wangwenhaha0518']]){
 const draft=verifiedDisciplineDraft(id);
 assert.equal(draft.topic,6);
 assert.equal(draft.level,0);
 const checked=validate(draft,true);
 assert(checked.count>=400&&checked.count<=1500,id+' '+checked.count);
 assert.equal(deskConflict('hot',6,draft.title,draft.summary),'');
 assert.equal(isChinaPolitical({title:draft.title,summary:draft.summary,content:draft.body}),false);
 assert.equal(publicCopyViolation(draft,{user}),false,id);
 assert(!/有帖文称|网传消息称|推文称|^网传|局长/.test(draft.title+draft.body));
}
{
 const draft=verifiedDisciplineDraft('2136291150633828485');
 assert.equal(draft.topic,1);
 assert.equal(draft.level,0);
 const checked=validate(draft,true);
 assert(checked.count>=400&&checked.count<=1500,'miller '+checked.count);
 assert.equal(deskConflict('us',1,draft.title,draft.summary),'');
 assert.equal(isChinaPolitical({title:draft.title,summary:draft.summary,content:draft.body}),false);
 assert.equal(publicCopyViolation(draft,{user:'LaoYangLunDao'}),false);
 assert(!/有帖文称|网传消息称|推文称|^网传|原帖|达成协议/.test(draft.title+draft.body));
 process.env.NEWS_SUPPLEMENT_URL='https://x.com/laoyanglundao/status/2136291150633828485';
 assert.equal(commissionedDesk(),'us');
 delete process.env.NEWS_SUPPLEMENT_URL;
}
assert.equal(sameDayRetell('宜信创始人唐宁夫妇被批准逮捕，北京警方全力追赃挽损','北京警方批准逮捕宜信实控人唐宁及妻子，追赃挽损工作持续推进'),true);
assert.equal(deskConflict('hot',6,'河南省委原书记测试甲被查'),'政治稿不得转入热门头条');
assert.equal(deskConflict('hot',6,'湖南省政协原副主席张灼华被开除公职'),'政治稿不得转入热门头条');
assert(!rejectLead('hot',{text:'江苏省生态环境厅党组成员、副厅长王燕枫接受纪律审查和监察调查'}));
assert(rejectLead('hot',{text:'湖南省委书记王志军主持会议，通报处分'}));
assert.notEqual(bucket('POLICE NOTICE'),0);

for(const text of ['吉林市企业研发造雪机和碳纤维滑雪板推动冰雪装备全链发展','从造雪机到雪板关键部件 吉林冰雪装备全链崛起','浙江安吉，如何“人与青山两不负”？','安吉生态警长张忠心每日巡护山林详细记录环境隐患','品牌新品限时优惠','13部门部署核技术产业发展，拟设基金并推进核医疗医保准入','七部门基层卫生规划设2030年儿科覆盖目标，医保支付向基层倾斜']){
 for(const lane of ['regular','hot']){
  assert(rejectLead(lane,{text}),text);
  assert(deskConflict(lane,2,text),text);
 }
 assert.equal(chinaLane({title:text,category_name:'中国政治'}),null);
}
assert(rejectLead('hot',{url:'https://www.chinanews.com.cn/sh/2026/12-18/10751224.shtml?a=1',text:'换了标题'}));
for(const text of ['吉林企业宣布召回存在故障的造雪机','安吉生态警长巡护途中救出被困游客','上海市场监管局通报某品牌奶粉检出风险并召回','上海地铁宣布上调票价，市民通勤成本增加','河北警方侦破制毒案并抓获21人','广东湛江石化基地发生泄漏并爆炸，现场已停产，3名工人受伤'])assert(!rejectLead('hot',{text}),text);
for(const text of ['四家中企计划登陆港交所，优艾智合拟融资超一亿美元','坦桑尼亚码头建设项目吸纳当地工人，中方提供培训提升技能','辽宁舰航母完成两月远海训练，创中国海军海上部署纪录','湖南省委书记王志军主持会议，通报处分','英伟达发布新一代芯片并宣布扩大产能','巴斯夫广东湛江一体化基地全面投产，打造绿色低碳石化产业','巴斯夫称基地无事故全面投产，打造绿色低碳石化产业'])assert(rejectLead('hot',{text}),text);
const {recentChinaDateline,xKeywordReason}=await import('../scripts/rolling-intake.mjs');
const deskNow=Date.parse('2026-12-22T17:42:00Z');
const xingtai='12月21日，河北邢台国家电网任泽区供电公司，有网友发视频称因电力局发生安全事故且已三个月未获处理，多名家属在门口维权。随后有特警到场将多名人员强制带走。';
const huafa='12月21日晚，华发股份发布公告，控股股东华发集团直接持有的股票已全部被司法冻结。';
const chip='美国众议院331票赞成通过对华芯片管制法案。12月21日，美国国会通过出口管制法案。习近平与特朗普在迈阿密共进晚餐。中国外交部发布通稿。';
const wage='网友投稿：12月21日，黑龙江哈尔滨，因城发投集团拖欠农民工工资，多名人员聚集讨薪。';
const mauritania='12月3日，中国与非洲国家毛里塔尼亚签署协议，承诺无偿提供2亿元人民币。';
assert.equal(intakeReason('hot',{text:xingtai},deskNow),'');
assert.equal(intakeReason('hot',{text:huafa},deskNow),'');
assert.equal(intakeReason('hot',{text:chip},deskNow),'');
assert.equal(intakeReason('hot',{text:wage},deskNow),'');
assert.equal(intakeReason('hot',{text:mauritania},deskNow),'off_scope');
assert.equal(intakeReason('hot',{text:'12月18日，上海大学发布采购公告，拟建设跨境网络行为审计系统。'},deskNow),'off_scope');
assert(!rejectLead('hot',{text:xingtai}));
assert(!rejectLead('hot',{text:huafa}));
assert(!rejectLead('hot',{text:chip}));
assert(!rejectLead('hot',{text:wage}));
assert(rejectLead('hot',{text:'北京发生火灾后，习近平会见外宾并指示救援'}));
assert.equal(recentChinaDateline(xingtai,deskNow)?.day,21);
assert.equal(recentChinaDateline('12月22日，哈尔滨有人讨薪',deskNow)?.day,22);
assert.equal(recentChinaDateline(mauritania,deskNow),null);
assert.equal(recentChinaDateline('12月18日，上海大学采购跨境审计系统',deskNow),null);
assert.equal(xKeywordReason({discovery:'x-keyword',text:xingtai},deskNow),'');
assert.equal(xKeywordReason({discovery:'x-keyword',text:'12月3日，毛里塔尼亚一处工地发生火灾'},deskNow),'keyword_no_dated_evidence');
for(const text of ['习近平会见美国总统','李强主持国务院常务会议','Xi Jinping meets visiting delegation','湖南省政协原副主席张灼华被开除公职'])assert(rejectLead('regular',{text}),text);
for(const text of ['美国友人赛考斯称中美元首已播种合作种子','上海市委常委会传达学习习近平总书记重要讲话','中共中央发布人事政策','法官公开宣判五件涉黑案件'])assert(rejectLead('regular',{text}),text);

const {priorityLead,eligibleQueue,articleText,readCache,evidencePages,editEvidence}=await import('../scripts/rolling-evidence.mjs');
const lead={id:'source',url:'https://www.chinanews.com.cn/gn/2026/12-18/report.shtml',web:true,created_at:'2026-12-18T10:00:00Z',text:'12月18日，中央纪委国家监委通报，财政部原部长测试甲接受纪律审查和监察调查'};
assert(priorityLead(lead));
assert(!rejectLead('regular',lead));
assert(rejectLead('hot',lead));
assert(!priorityLead({...lead,text:'李强主持召开国务院常务会议'}));
assert(!priorityLead({...lead,text:'七部门基层卫生规划设2030年儿科覆盖目标'}));
assert(!priorityLead({...lead,text:'上海市委常委会传达学习习近平总书记重要讲话'}));
assert(!priorityLead({...lead,text:'派驻纪检组组长李强接受审查调查'}));
assert(!priorityLead({...lead,url:'https://example.com'}));
assert.equal(newsLane({category_name:'ICE执法与警情',primary_section:'us-crime'}),'us');
const q={raw_payload:lead};
assert.deepEqual(eligibleQueue([{...q,article_id:1},{...q,ai_payload:{manual_editor_lock:true}},q,{raw_payload:{...lead,text:'other',url:lead.url+'?utm_source=x'}}],()=>true,()=>true),[q]);
const memo={...q,ai_payload:{evidence:{url:lead.url,id:lead.id,source:lead.text,at:new Date().toISOString(),refs:[lead.url],text:'facts'}}};
assert.equal(readCache(memo).text,'facts');
assert.equal(readCache(memo,Date.now()+91*60000),null);
assert.equal(readCache({...memo,raw_payload:{...lead,text:'changed'}}),null);
const evidence='李强监誓。'.repeat(45);
assert.equal(articleText('<script><p>'+evidence+'</p></script><article><p>'+evidence+'</p></article>'),evidence);
let gets=0;
const pages=await evidencePages(['http://127.0.0.1','https://www.gov.cn.attacker.test','https://user@www.gov.cn/',lead.url,lead.url+'?utm_medium=news'],async(url,opts)=>{
 gets++;assert.equal(url,lead.url);assert.equal(opts.redirect,'manual');
 return new Response('<article><p>'+evidence+'</p></article>',{headers:{'Content-type':'text/html'}})
});
assert.equal(gets,1);assert.equal(pages[0].text,evidence);
const detailInput={draft:{},source:lead.text,research:{text:evidence,refs:[lead.url,'https://www.gov.cn/report']},ask:async()=>({independent:false}),compose:()=>assert.fail()};
assert.equal(await editEvidence(detailInput),null);
const sections=Array.from({length:6},(_,i)=>({question:'记录'+i,facts:'有出处的事实',refs:[i%2]}));
assert.equal(await editEvidence({...detailInput,ask:async()=>({independent:true,sections}),compose:async opt=>{assert.equal(opt.research.depth_assignment.sections.length,6);return {content:'full'}}}),'full');

const {stockMismatch,datedAction,repeatedClaims}=await import('../scripts/rolling-evidence.mjs');
assert(!priorityLead({...lead,text:'许昆林当选中共辽宁省委书记'}));
assert(!priorityLead({...lead,text:'中国证监会主席吴清主持召开专家企业家座谈会'}));
assert(!priorityLead({...lead,text:'中国证监会公布资本市场投资者保护意见'}));
assert(stockMismatch('https://upload.wikimedia.org/US_Army_Hengyang_1954.jpg','资料图'));
assert(stockMismatch('https://example.org/img.jpg','1954年美国军方绘制的衡阳市及周边地形地图'));
assert(!stockMismatch('https://www.news.cn/img.jpg','2026年12月18日现场资料图'));
const sentence='截至目前国家卫健委尚未对骑手的休息及工作时间安排作出进一步回应';
assert(repeatedClaims(sentence+'\n\n'+sentence.replace('进一步','新的')));
assert(!repeatedClaims(sentence));
const timed={...lead,topic:2,text:'12月18日，李强主持召开国务院常务会议，听取公立医院改革进展汇报。',created_at:'2026-12-18T12:26:04.000Z'};
const verified={new_development:true,freshness_event_date:'2026-12-18',freshness_source_url:timed.url,freshness_quote:timed.text};
const instant=Date.parse('2026-12-18T23:45:00Z');
assert(datedAction(verified,timed,[],instant));
assert(datedAction(verified,timed,[],instant+3600000));
assert(!datedAction({...verified,new_development:false},timed,[],instant));
assert(!datedAction({...verified,freshness_event_date:'2026-12-15'},timed,[],instant));
assert(!datedAction({...verified,freshness_quote:timed.text+'假内容'},timed,[],instant));
assert(!datedAction({...verified,freshness_source_url:'https://example.com/other'},timed,[],instant));
assert(!datedAction(verified,timed,[],instant+86400000));
const wireNow=Date.parse('2026-12-22T18:10:00Z');
const wirePost={id:'2135188149542306300',user:'AP',url:'https://x.com/AP/status/2135188149542306300',created_at:'2026-12-22T01:38:19.000Z',text:'A federal judge has ordered the release of a woman held in immigration detention since agents arrested her one month ago.'};
const wireAudit={new_development:true,wire_disclosure:true,freshness_event_date:wirePost.created_at,freshness_source_url:wirePost.url,freshness_quote:wirePost.text.slice(0,180)};
assert(datedAction(wireAudit,wirePost,[],wireNow));
assert(!datedAction({...wireAudit,wire_disclosure:false},wirePost,[],wireNow));
const precedentPost={id:'9',user:'DOJ_EOIR',url:'https://x.com/DOJ_EOIR/status/9',created_at:'2026-12-22T12:00:00.000Z',text:'The Board of Immigration Appeals designated Matter of Chen as a precedent decision on asylum.'};
const precedentAudit={new_development:true,bia_precedent:true,freshness_event_date:precedentPost.created_at,freshness_source_url:precedentPost.url,freshness_quote:precedentPost.text.slice(0,180)};
assert(datedAction(precedentAudit,precedentPost,[],wireNow));
assert(!datedAction({...precedentAudit,bia_precedent:false},precedentPost,[],wireNow));
const officialPost={id:'2134011424720789844',user:'DOJ_EOIR',url:'https://x.com/DOJ_EOIR/status/2134011424720789844',created_at:'2026-12-18T19:42:26.000Z',text:'BIA Publishes Decision – Matter of S-D-F-, et al., 30 I&N Dec. 353 (BIA 2026)'};
const officialAudit={new_development:true,bia_precedent:true,freshness_event_date:officialPost.created_at,freshness_source_url:officialPost.url,freshness_quote:officialPost.text.slice(0,180)};
assert(datedAction(officialAudit,officialPost,[],wireNow));
assert(!datedAction(officialAudit,{...officialPost,id:'1'},[],wireNow));

{
 const {dateSources,completeOrdinary}=await import('../scripts/rolling-news.mjs');
 const source={url:'https://test.invalid/a',text:'12月19日，铁路部门宣布增派工作人员，帮助雨雪天气中受影响的旅客办理退票和改签手续。'};
 const page={url:'https://test.invalid/b',text:'December 19, 2026. Rail staff announced more customer service desks at the station.'};
 assert.equal(dateSources({text:'旧闻回顾'},[]).length,0);
 assert.deepEqual(dateSources(source,[page]).map(s=>s.url),[source.url,page.url]);
 const text='据铁路部门通报，车站将增加服务人员，为在雨雪天气中需要退票或改签的旅客办理相应手续。';
 const item={source:0,quote:source.text,text,after:0};
 const d=short();
 let calls=0;
 const result=await reviewCopy(d,true,()=>completeOrdinary(d.body,source,[page],async(prompt,search)=>{
  calls++;
  assert.equal(search,false);
  assert.match(prompt,/还差35个/);
  return {additions:[item,item]};
 }));
 assert.equal(calls,1);
 assert.ok(result.count>=400);
 assert.equal(d.body,short().body+'\n\n'+text);
 assert.equal(await completeOrdinary(d.body,source,[],assert.fail),d.body);
 const original=short().body;
 for(const patch of [{quote:'编造的日期和事实完全没有出现在原始资料中的句子'},{source:1},{after:-1},{after:2},{text:'乙'.repeat(740)},{text:text+' https://invalid.example'},{text:'甲'.repeat(60)}]){
  assert.equal(await completeOrdinary(original,source,[page],async()=>({additions:[{...item,...patch}]})),original);
 }
 const fail=code=>async()=>{throw Object.assign(new Error(code),{code})};
 assert.equal(await completeOrdinary(original,source,[],fail('OUTPUT_TRUNCATED')),original);
 await assert.rejects(completeOrdinary(original,source,[],fail('BUDGET_LIMIT')),/BUDGET_LIMIT/);
 console.log('Bounded evidence supplement, date preflight and cost guard passed');
}
{
 const {selectReviewed}=await import('../scripts/rolling-news.mjs');
 const parts=['19日停运的是经京九铁路运行的D3197次和D3198次。','未经确认的原因','已购停运车票的旅客可免费退票。'];
 const review={reject:false,keep:[2,0],drop:[1]};
 assert.deepEqual(selectReviewed(parts,review),[parts[0],parts[2]]);
 for(const invalid of [{reject:true},{keep:[2]},{keep:[2,3]},{drop:[0]},{changes:[{index:0,text:'省略车次'}]}]){
  assert.deepEqual(selectReviewed(parts,{...review,...invalid}),[]);
 }
 console.log('Paragraph selection preserves approved facts and fails closed on incomplete reviews');
}

{
 const {quotedEvidenceRows,corroborationQuery,officialStatementLead,publicAccountabilityLead,intakeReason,freshQueryRotation,hotSupplementGroups,xDeskQueries,xKeywordReason,keywordGroups}=await import('../scripts/rolling-intake.mjs');
 const t={topic:1,user:'ProjectHekaton',text:'我已通过两个渠道正式举报：募捐平台、纽约州总检察长慈善局。在此也呼吁大家要求公开账目。不是指控谁犯罪，而是要求查证善款用途。'};
 assert(publicAccountabilityLead(t));assert.equal(intakeReason('us',t),'');
 assert.equal(intakeReason('us',{...t,discovery:'x-public-accountability',text:'Trump announced a policy today; the post is unrelated to formal accountability complaints.'}),'not_public_accountability');
 assert(officialStatementLead({user:'HSI_HQ',text:'Today our office announced an enforcement action and released further information about the operation and federal court documents.'}));
 assert(!officialStatementLead({user:'unknown',text:'Today our office announced an enforcement action and released further information about the operation and federal court documents.'}));
 assert(!publicAccountabilityLead({...t,text:'大家以后应该去举报慈善机构，要求公开账目。'}));
 const x={id:'123',user:'reporter',url:'https://x.com/reporter/status/123',text:'南京地铁 S1号线 禄口机场的列车发生故障。'};
 assert.equal(corroborationQuery(x,['南京地铁','S1号线']),'"南京地铁" "S1号线" -from:reporter -is:retweet -is:reply');
 assert.equal(corroborationQuery(x,['南京地铁','from:unknown']),null);
 const fixture={data:{id:'123',author_id:'1',referenced_tweets:[{type:'quoted',id:'124'}]},includes:{users:[{id:'1',username:'reporter'},{id:'2',username:'witness'}],tweets:[{id:'124',author_id:'2',text:'Earlier post with attributable background',created_at:'2026-12-19T12:00:00Z'},{id:'125',author_id:'2',text:'Unrelated',created_at:'2026-12-19T12:00:00Z'}]}};
 assert.equal(quotedEvidenceRows(x,fixture).length,1);assert.equal(quotedEvidenceRows(x,fixture)[0].context_only,true);
 assert(hotSupplementGroups.length>=8);assert(xDeskQueries.usChinesePublic.includes('ProjectHekaton'));
 assert(keywordGroups.has(xDeskQueries.hotViral));
 const viral={discovery:'x-keyword',text:'2026年12月21日，浙江台州黄岩吾悦广场，一名男子引爆煤气罐。据网友爆料，他的公司被冻结。',created_at:'2026-12-22T20:05:35.000Z'};
 assert.equal(xKeywordReason(viral,Date.parse('2026-12-22T21:40:00-05:00')),'');
 assert.equal(intakeReason('hot',viral),'');
 const now=Date.now();assert.deepEqual(freshQueryRotation(['a','b','c'],{a:now-1000,b:now-31*60000},now,3,true),['c','b']);
 const {xLinkedEvidence,articleText,evidencePages,originalPageTimestamp,datedAction,datedPassages}=await import('../scripts/rolling-evidence.mjs');
 const json=JSON.stringify({'@type':'NewsArticle',datePublished:'2026-12-19T15:00:00-05:00',dateModified:'2026-12-20T15:00:00-05:00'});
 const html='<script type="application/ld+json">'+json+'</script><article><p>'+evidence+'</p></article>';
 assert(articleText(html).startsWith('Published: 2026-12-19T15:00:00-05:00'));
 assert(!articleText(html).includes('2026-12-20T15:00:00-05:00'));
 const fake={text:'Read https://t.co/abcd1234'};
 const redirect=location=>new Response(null,{status:302,headers:{location}});
 assert.deepEqual(await xLinkedEvidence(fake,async()=>redirect('https://thehill.com/story/')),['https://thehill.com/story/']);
 assert.deepEqual(await xLinkedEvidence(fake,async()=>redirect('http://127.0.0.1/')),[]);
 assert.deepEqual(await evidencePages(['https://thehill.com/a'],async()=>redirect('https://untrusted.example/a')),[]);
 let pdfAccept='';
 const decision='移民上诉委员会于2026年12月15日公布Matter of测试一号裁决，不承认该特定社会群体。'.repeat(5);
 const linkedPdf=await evidencePages(['https://www.justice.gov/eoir/media/1/dl?inline'],async(url,opts)=>{
  pdfAccept=opts.headers.Accept;
  assert.match(url,/justice\.gov\/eoir\/media\/1\/dl/);
  return new Response('<article><p>'+decision+'</p></article>',{headers:{'content-type':'text/html; charset=utf-8'}});
 });
 assert.match(pdfAccept,/application\/pdf/);
 assert.match(linkedPdf[0].text,/Matter of测试一号/);
 assert.deepEqual(await evidencePages(['https://www.justice.gov/eoir/file.pdf'],async()=>new Response('not-a-pdf',{headers:{'content-type':'application/pdf'}})),[]);
 const actual=await evidencePages(['https://thehill.com/a'],async(url)=>url.endsWith('/a')?redirect('https://thehill.com/b'):new Response(html,{headers:{'content-type':'text/html'}}));
 assert.equal(actual[0].url,'https://thehill.com/b');
 const page={url:'https://www.dw.com/zh/example/a-100',text:'Published: 2026-12-19T13:46:47.053Z\n片方周六（12月19日）宣布取消原定下周的中国首映礼及相关观影活动。'};
 const source={topic:6,url:'https://x.com/reporter/status/1',created_at:'2026-12-19T14:09:34Z',text:'片方周六宣布取消首映礼。'};
 const review={new_development:true,freshness_source_url:page.url,freshness_event_date:'2026-12-19',freshness_quote:page.text.split('\n')[1]};
 assert.equal(originalPageTimestamp(page),'2026-12-19T13:46:47.053Z');
 assert.deepEqual(datedPassages(source,[page]),[{url:page.url,quote:review.freshness_quote}]);
 assert.deepEqual(datedPassages(source,[{...page,context_only:true}]),[]);
 assert(datedAction(review,source,[page],Date.parse('2026-12-20T03:36:00Z')));
 assert(!datedAction(review,source,[{...page,context_only:true}],Date.parse('2026-12-20T03:36:00Z')));
 assert(!datedAction(review,source,[page],Date.parse('2026-12-20T15:00:00Z')));
}

{
 const {newStage}=await import('../scripts/rolling-news.mjs');
 const iowa='爱荷华州两名洪都拉斯籍男子因谋杀案被ICE逮捕';
 for(const other of ['新奥尔良警方年底通报谋杀案从上年同期124起降至74起','加州一名印度男子因虐待儿童等罪获刑半年，出狱后被ICE拘押等候递解程序','旧金山大学护理项目负责人遭ICE拘押三个多月','得州一男子被控在马厩内性侵马匹，ICE要求县方在放人前移交羁押'])assert.equal(sameDayRetell(iowa,other),false);
 assert(sameDayRetell(iowa,iowa));
 assert(sameDayRetell(iowa,'爱荷华州洪都拉斯籍嫌犯遭逮捕'));
 assert(newStage('南城工厂爆炸案开庭','南城工厂爆炸案嫌疑人被捕'));
 assert(!newStage('南城工厂爆炸案开审','南城工厂爆炸案开庭'));
}

{
 const officialPage='https://xgw.csu.edu.cn/info/1228/17375.htm';
 const original='https://xgw.csu.edu.cn/__local/foo.jpg';
 const post='https://pbs.twimg.com/media/test.jpg';
 const mock=async url=>url===officialPage?new Response('<article><img src="/logo.png"><img src="https://evil.example.org/a.jpg"><img src="/__local/foo.jpg"></article>',{headers:{'Content-Type':'text/html'}}):fakeFetch(url);
 const lead={img:[post],linked_urls:[officialPage]};
 const chosen=await findRollingCover(lead,null,{fetcher:mock});
 assert.equal(chosen[0],original);
 assert.equal(chosen[2],officialPage);
 assert.equal((await findRollingCover(lead,null,{fetcher:mock,exclude:new Set([original])}))[0],post);
 assert.equal((await findRollingCover(lead,null,{fetcher:async u=>u===officialPage?new Response('',{status:404}):fakeFetch(u)}))[0],post);
}
