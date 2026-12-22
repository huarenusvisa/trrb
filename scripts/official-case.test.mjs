import test from 'node:test';
import assert from 'node:assert/strict';
import {officialCase,sameCase} from '../netlify/shared/official-case.mjs';
import {bulletinItems,bulletinProof,caseProof,qualifiedLead} from './official-case.mjs';
import {publishArticle} from './china-hot-li-teacher-ingest.mjs';
import {datedAction} from './rolling-evidence.mjs';
import {bucket,deskConflict,rejectLead} from './rolling-news.mjs';

const headline='财政部原部长测试甲接受纪律审查和监察调查';
const quote='12月18日，中央纪委国家监委通报，'+headline+'。';
const now=Date.parse('2026-12-18T20:03Z');
const url='https://www.chinanews.com.cn/gn/2026/12-18/12345678.shtml';
const bio='https://www.gov.cn/profile/example.html';
const doc={url,pubtime:'2026-12-18 19:01:39',content:quote,title:headline};
const feed=items=>bulletinItems('var docArr='+JSON.stringify(items)+';',now);
const [t]=feed([doc]);
test('only a full minister or higher is the direct subject of the action',()=>{
 for(const title of [headline,'江西省原省长测试乙被留置','江苏省委原书记测试乙被刑事拘留','外交部原部长测试乙被依法抓捕','最高人民检察院依法对河南省原省长测试乙决定逮捕','上海市原市长测试乙落马','四川省政协原主席测试乙被查','北京市委原书记测试甲被捕','国务院原副总理测试乙被逮捕','广西壮族自治区原主席测试甲被采取留置措施']){
  assert(officialCase(title),title);
  assert.equal(bucket(title),2);
  assert(!deskConflict('regular',2,title));
 }
 for(const title of ['广东省原副省长测试乙被查','公安部原副部长测试甲接受纪律审查和监察调查','吉林省委常委、统战部部长测试乙被查','上海市副市长测试乙被查','天津市交通运输委员会原党委委员测试甲被查','湖南省政协原副主席测试乙被开除公职','厅长测试丙被查','广东省省长测试甲妻子被捕','财政部原部长测试甲秘书被查','公安部部长测试甲部署抓捕','财政部部长测试甲决定逮捕嫌疑人','南昌市市长测试乙落马','中央纪委国家监委通报，某官员被查','江西省原省长测试乙涉嫌受贿被判刑','河南省委书记测试乙出访','四川省委书记测试乙落马后被判刑','江西省省长测试乙被免职','美国国防部部长测试乙被查','财政部原部长测试甲尚未被查','财政部部长测试甲家属被查','副部级官员测试甲被留置','公司董事长测试甲被刑事拘留']){
  assert.equal(officialCase(title),null,title);
  assert(rejectLead('regular',{...t,headline:title,text:'中央纪委国家监委通报，'+title}),title);
 }
 assert.equal(officialCase('网传财政部部长测试甲被抓获')?.stage,'传言');
 assert.equal(officialCase('江西省省长测试乙被双开')?.stage,'双开');
 assert.equal(officialCase('有帖文称浙江省委书记测试甲被查')?.stage,'传言');
 assert(!rejectLead('regular',{...t,headline:'江西省省长测试乙被双开',text:'中央纪委国家监委通报，江西省省长测试乙被双开'}));
 assert(!sameCase(headline,'财政部原部长测试甲被逮捕'));
 assert(!sameCase(headline,'财政部原部长测试乙被查'));
 assert(!sameCase('最高检对财政部原部长测试甲决定逮捕','财政部原部长测试甲被逮捕'));
});
test('free preselection drops untrusted, unattributed, stale and mismatched reports',()=>{
 assert(qualifiedLead(t));
 assert(!qualifiedLead({...t,url:'https://www.chinanews.com.cn.example.org/'}));
 assert(!qualifiedLead({...t,text:headline}));
 assert(!qualifiedLead({...t,text:headline+' 12月17日中央纪委国家监委通报，'+headline}));
 assert(!qualifiedLead({...t,text:headline+' 12月18日中央纪委国家监委通报，财政部原副部长测试乙被查'}));
 assert(!qualifiedLead({...t,headline:'国务院总理测试乙出访'}));
 assert.equal(feed([doc,{...doc,pubtime:'2026-12-17 03:00:00'},{...doc,pubtime:'2026-12-19 16:00:00'},{...doc,title:'江西省副省长测试丁被查'}]).length,1);
 assert(!rejectLead('regular',t));
 assert(rejectLead('hot',t));
});
const jobs=[{year:'2005',role:'预算司司长',url:bio,quote:'2005年，测试甲出任预算司司长。'},{year:'2015',role:'财政部部长',url:bio,quote:'2015年，测试甲出任财政部部长。'}];
const pages=[{url:bio,text:jobs.map(j=>j.quote).join('')}];
const d={title:headline,body:quote+'\n\n公开简历显示，测试甲2005年出任预算司司长，2015年出任财政部部长。'};
const review={rank_ok:true,identity_ok:true,stage_ok:true,independent:true,complete:true,dispute:'none',jobs};
const a={freshness_event_date:'2026-12-18',freshness_source_url:url,freshness_quote:quote,new_development:true,case_review:review};
test('require actual source excerpts, two dated roles and verified scope',()=>{
 assert(datedAction(a,t,pages,now));
 assert(caseProof(t,d,a,pages));
 for(const key of ['rank_ok','identity_ok','stage_ok','independent','complete'])assert(!caseProof(t,d,{...a,case_review:{...review,[key]:false}},pages));
 assert(!caseProof(t,d,a,[]));
 assert(!caseProof(t,{...d,body:quote},a,pages));
 assert(!caseProof(t,d,{...a,freshness_quote:headline},pages));
 assert(!caseProof(t,d,{...a,case_review:{...review,jobs:jobs.slice(1)}},pages));
 assert(!caseProof(t,{...d,title:'财政部原部长测试甲已被逮捕'},a,pages));
});
test('controversies need a separate attributed passage and matching source',()=>{
 const extra='2016年，测试甲的预算公开方案受到质疑，其后在听证会上回应。';
 const covered={...d,body:d.body+'\n据听证会记录，'+extra};
 const sources=[{url:bio,text:pages[0].text+extra}];
 const r={...review,dispute:'covered',dispute_url:bio,dispute_quote:extra,dispute_copy:extra,balanced:true};
 assert(caseProof(t,covered,{...a,case_review:r},sources));
 assert(!caseProof(t,d,{...a,case_review:r},sources));
 assert(!caseProof(t,covered,a,sources));
 assert(!caseProof(t,covered,{...a,case_review:r},pages));
 assert(!caseProof(t,covered,{...a,case_review:{...r,balanced:false}},sources));
 assert(!caseProof(t,d,{...a,case_review:{...review,dispute:'unknown'}},sources));
});

test('a thin ministerial bulletin publishes as an ordinary case, not a 3500-character file',async()=>{
 const title='财政部原部长测试甲被查引发关注';
 const lead={text:title,url:'https://x.com/example/status/1'};
 const proof=bulletinProof(lead,{title,body:'中央纪委国家监委通报，财政部原部长测试甲接受审查调查。'});
 assert.equal(proof?.policy,'minister-bulletin-v1');
 assert.equal(proof?.name,'测试甲');
 assert.equal(bulletinProof(lead,{title:'财政部原部长测试乙被查',body:'另一人'}),null);
 assert.equal(bulletinProof(lead,{title,body:'公开简历显示，测试甲2010年任司长。暂无争议。'}),null);
 await assert.rejects(publishArticle({title,status:'published',category_name:'中国政治',content:'甲'.repeat(480),metadata:{official_case:proof}}),/引发关注/);
});

test('publication fails closed even for legacy or manually requeued automation',async()=>{
 for(const title of [headline,'国务院总理测试甲会见访问团','外交部副部长测试甲被查']){
  await assert.rejects(publishArticle({title,status:'published',category_name:'中国政治',content:'资料不足'}),/正省部级/);
 }
});
