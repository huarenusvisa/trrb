import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readerArticle,readerText,publicCopyViolation} from '../netlify/shared/reader-copy.mjs';
import {normalizeDraft,attributedClaim,evidenceImages,canRecheckDisclosure,evidenceDecision} from './rolling-editor.mjs';

test('reader fields remove source accounts, links and mechanical photo credits; internal evidence is untouched',()=>{
 const example='X账号“李老师不是你老师”发布了一段视频。据该帖，骑手一单2.6元。';
 const row={title:example,summary:'社交平台账号Some_1发布消息',content:example,publication_html:'<p>'+example+'</p><p>来源 @Some_1</p>',
 image_alt:'雪中的街口；原帖配图或视频画面，来源 @example',seo_description:'据推特用户“某人”称',keywords:['骑手','@Some_1'],
 source_account:'@Some_1',source_name:'别名',source_url:'https://x.com/Some_1/status/123',metadata:{editorial_depth:'standard',research_urls:['private'],freshness_source_url:'private'},source_article_updated_at:'2026-12-20'};
 const copy=structuredClone(row),safe=readerArticle(row);
 assert.deepEqual(copy,row);
 assert.equal(safe.image_alt,'雪中的街口');
 assert.match(safe.publication_html,/一单2.6元/);
 assert.doesNotMatch(JSON.stringify(safe),/账号|李老师|Some_1|来源|原帖|@|推特|private|别名|x\.com/);
 assert.equal(safe.source_article_updated_at,row.source_article_updated_at);
 assert.equal(safe.metadata.editorial_depth,'standard');
 assert.deepEqual(readerArticle(safe),safe);
});
test('preserve institutions, quotes, addresses, non-social links, and real news about accounts',()=>{
 for(const s of ['市民的银行账号被冻结。','联系 help@example.com 或 abc.123@example.com','白宫发言人否认上述报道','社交媒体账号被盗后，警方接到报案。','<a href="https://gov.example/path">公报</a>','报价2.6元，包含4角红包'])assert.equal(readerText(s),s);
 assert.equal(readerText('视频<a href="https://x.com/user/status/123">原帖</a>画面'),'视频画面');
 assert.equal(readerText('美国国土安全部通过官方推特账号发布声明'),'美国国土安全部发布声明');
});
test('a personal allegation keeps attribution in title and lead without its username',()=>{
 const d={title:'举报人称已向监管部门提交投诉',summary:'据投诉人称',body:'举报人称，投诉已提交，尚无立案信息。',en:'Complainant Reports Filing a Complaint',tags:['纽约']};
 assert(normalizeDraft(d,{user:'sample2026'}));assert(attributedClaim(d));
 assert(!attributedClaim({...d,body:'监管机构已立案。'}));
 for(const key of ['title','en','summary','body','caption','image_alt','seo_title','seo_description','tags'])assert(publicCopyViolation({...d,[key]:'@foo'},{user:'foo'}));
 assert(publicCopyViolation({title:'账号sample2026表示'},{user:'sample2026'}));
});
const stamp='2026-12-21T04:00:00.000Z',now=Date.parse(stamp)+10000;
const t={topic:6,user:'news',created_at:stamp,id:'2134861416741937301',url:'https://x.com/news/status/2134861416741937301',text:'12月19日，安徽安庆一名骑手拍下大雪天送餐的画面。画面显示，路口有明显积雪。',img:['https://pbs.twimg.com/media/abc.jpg'],references:[],discovery:'x-account'};
test('read only matching fresh X photos, never third-party redirects or background images',()=>{
 assert.deepEqual(evidenceImages({...t,img:[...t.img,...t.img,'https://pbs.twimg.com.attacker.tld/media/test.jpg','file:///abc']},now),t.img);
 assert.deepEqual(evidenceImages({...t,web:true},now),[]);
 assert.deepEqual(evidenceImages(t,now+86400000),[]);
});
test('only an audited mechanical date hold may be returned to editing once',()=>{
 const review={pass:true,inScope:true,duplicate:false,new_development:true,event_kind:'disclosure',freshness_event_date:stamp,freshness_source_url:t.url,freshness_quote:t.text};
 const draft={body:'12月19日，安徽安庆一名骑手拍下雪中送餐的画面。美东时间12月20日晚公开的视频显示路口有积雪。'};
 const r={raw_payload:t,decision:'review_required',decision_reason:'缺少可追溯的24小时新事实及原文日期',ai_payload:{draft,review}};
 assert(canRecheckDisclosure(r,now));
 for(const key of ['disclosure_rework','manual_editor_lock','editor_rejected','backlog_review','editor_supplied_copy'])assert(!canRecheckDisclosure({...r,ai_payload:{...r.ai_payload,[key]:true}},now));
 assert(!canRecheckDisclosure({...r,article_id:'123'},now));
 assert.equal(evidenceDecision(review,t,[],draft,now)?.incident_date,'2026-12-19');
 assert(!evidenceDecision({...review,duplicate:true},t,[],draft,now));
 assert(!evidenceDecision(review,t,[],{body:'昨天在安庆下雪了。'},now));
});

import {intakeReason} from './rolling-intake.mjs';
test('skip dated daily digests before editing and retain reports about the event',()=>{
 for(const text of ['12月21日（星期一）新聞情報簡報\n1.多个地区','12月20日 红叶简讯'])assert.equal(intakeReason('hot',{text}),'roundup');
 assert.notEqual(intakeReason('hot',{text:t.text}),'roundup');
});
test('外国国内、行情预测和一个人的帖子不进中国热门',()=>{
 assert.equal(intakeReason('hot',{text:'韩国12月前20天芯片出口同比增237.3%。'}),'off_desk');
 assert.equal(intakeReason('hot',{text:'马来西亚政府将网络安全威胁级别提升至警戒水平。'}),'off_desk');
 assert.equal(intakeReason('hot',{text:'一名司机称近3天日均流水达1100元。'}),'not_news');
 assert.equal(intakeReason('hot',{text:'12月21日，上海警方通报一名司机因拒载被处罚。'}),'');
});
test('suppress source names and handles in captions, news leads and accessible text',()=>{
 for(const s of ['据账号“SampleDesk”称','X account SampleDesk posted','<img src="/image" alt="雪地，来源 @SampleDesk">','社交媒体账号称ICE拘押期间52人死亡','推特用户号召民众提供线索'])assert.doesNotMatch(readerText(s),/SampleDesk|账号|推特|Twitter/);
 assert.equal(readerText('<img src="/image" alt="雪地，来源 @SampleDesk">'),'<img src="/image" alt="雪地">');
 assert(!publicCopyViolation({title:'联系 help@example.com'},{}));
});
