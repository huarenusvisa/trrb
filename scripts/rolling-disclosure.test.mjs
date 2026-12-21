import test from 'node:test';
import assert from 'node:assert/strict';
import {disclosureLead,disclosureInstructions,disclosureError,disclosureAudit} from './rolling-disclosure.mjs';

const t={id:'2134861416741937301',topic:6,user:'whyyoutouzhele',url:'https://x.com/whyyoutouzhele/status/2134861416741937301',
 text:'12月19日，安徽安庆一名美团外卖骑手拍视频记录下大雪天送餐的接单价格。视频中，其连续抢下的两个订单收入仅为2.6元（含基础费用2.2元、红包雨0.4元）至2.7元左右。画面显示，室外正下着大雪，骑手头盔和面罩上积满雪花，地面已有明显积雪。',
 img:['https://pbs.twimg.com/amplify_video_thumb/2134637095905828864/img/_N2VtNR20sXa939u.jpg'],discovery:'x-account',created_at:'2026-12-21T04:00:00.000Z',references:[]};
const now=Date.parse(t.created_at)+12*60000;
const d={title:'安徽安庆一名骑手雪中接单每单约2.6元至2.7元',body:'美东时间12月20日（北京时间12月21日）公开的视频显示，12月19日，安徽安庆一名外卖骑手拍下雪中接单的画面，两笔订单每单约2.6元至2.7元。'};
const audit={pass:true,duplicate:false,inScope:true,new_development:true,event_kind:'disclosure',freshness_source_url:t.url,freshness_quote:t.text.split('。')[0]+'。',freshness_event_date:t.created_at};

test('Anqing post is recent in New York on the 20th and China on the 21st, incident stays on the 19th',()=>{
 const proof=disclosureLead(t,now);
 assert.deepEqual(proof,{eventDate:'2026-12-19',publicationTime:t.created_at,nyDate:'2026-12-20',chinaDate:'2026-12-21',source:t.url,quote:t.text,user:t.user});
 assert.equal(disclosureError(t,d,now),'');
 const checked=disclosureAudit(audit,t,d,now);
 assert.equal(checked.incident_date,'2026-12-19');
 assert.equal(checked.disclosed_at,t.created_at);
 assert.equal(checked.freshness_event_date,t.created_at);
 assert.equal(checked.freshness_quote,audit.freshness_quote);
 assert.ok(!('incident_date' in audit));
 const instructions=disclosureInstructions(t,now);
 for(const item of ['美东时间2026年12月20日','北京时间2026年12月21日','2026年12月19日','每单','disclosure',t.created_at,t.url])assert.ok(instructions.includes(item));
});
test('rolling window is tied to the X creation time, not to now, midnight or a rewritten timestamp',()=>{
 const at=Date.parse(t.created_at);
 assert.equal(disclosureLead(t,at-1),null);
 assert.ok(disclosureLead(t,at+86399999));
 assert.equal(disclosureLead(t,at+86400000),null);
 assert.equal(disclosureLead({...t,created_at:new Date(now).toISOString()},now),null);
 assert.equal(disclosureLead({...t,created_at:'2026-12-21T04:00:00'},now),null);
 assert.equal(disclosureLead({...t,created_at:'2026-12-20T23:00:00-05:00'},now)?.eventDate,'2026-12-19');
});
test('invalid, stale, ambiguous, planned or same-day incidents stay out of this exception',()=>{
 for(const date of ['12月18日','12月22日','12月21日','2025年12月19日','12月32日','12月19日和12月20日','12月19日将于','昨天','近日','']){
  const lead={...t,text:t.text.replace('12月19日',date)};
  assert.equal(disclosureLead(lead,now),null,date);
  assert.equal(disclosureInstructions(lead,now),'');
 }
 assert.ok(disclosureLead({...t,text:t.text.replace('12月19日','2026年12月20日')},now));
});
test('New Year resolves month-only dates to the preceding calendar year and supports attached photos',()=>{
 const at=Date.parse('2027-01-01T01:00:00.000Z');
 const id=((BigInt(at)-1288834974657n)<<22n).toString();
 const lead={...t,id,url:t.url.replace(t.id,id),created_at:new Date(at).toISOString(),discovery:'x-keyword',img:['https://pbs.twimg.com/media/abc.jpg'],text:'12月31日，安徽安庆一名居民拍下积雪照片。画面显示，当地路面覆盖积雪。'};
 assert.equal(disclosureLead(lead,at+1000)?.eventDate,'2026-12-31');
 assert.equal(disclosureLead({...lead,text:lead.text.replace('12月31日','2027年12月31日')},at+1000),null);
});
test('reject non-X, missing media, other desks, quotes and evidence detached from a scene',()=>{
 for(const patch of [{user:'different'},{web:true},{url:t.url.replace('x.com','example.org')},{topic:1},{discovery:'web'},{references:['123']},{referenced_tweets:[{type:'retweeted'}]},{img:[]},{img:['https://pbs.twimg.com.example.org/media/foo.jpg']},{img:['https://pbs.twimg.com/profile_images/abc.jpg']},{text:'12月19日，一名外卖骑手发文讨论了行业的变化，并给出关于下雪天配送的个人看法。'}]){
  assert.equal(disclosureLead({...t,...patch},now),null,JSON.stringify(patch));
 }
 for(const prefix of ['网传','转发','回顾','旧视频','首次曝光','去年','RT @abc ','资料图','12月19日，某账号发布视频。']){
  assert.equal(disclosureLead({...t,text:prefix+t.text},now),null,prefix);
 }
});
test('no invented first report or conflated incident and publication clocks',()=>{
 for(const [from,to] of [['美东时间','当地时间'],['12月20日','12月19日'],['北京时间12月21日','北京时间12月20日'],['12月19日','12月20日'],['公开','首次披露'],['视频显示，','视频显示，\n']]){
  assert.ok(disclosureError(t,{...d,body:d.body.replace(from,to)},now),from);
 }
 assert.ok(disclosureError(t,{...d,title:'安庆骑手视频首曝'},now));
});
test('do not turn the two individual prices into a total in any field',()=>{
 for(const patch of [{body:d.body.replace('每单约','合计约')},{title:'骑手两单收入仅2.6元'},{summary:'两单一共2.7元'},{en:'Delivery courier made 2.7 yuan combined'},{summary:'当天净收入仅2.6元'}]){
  assert.match(disclosureError(t,{...d,...patch},now),/每单/);
  assert.equal(disclosureAudit(audit,t,{...d,...patch},now),null);
 }
});
test('an independently passed, traceable disclosure is mandatory',()=>{
 for(const patch of [{pass:false},{duplicate:true},{inScope:false},{new_development:false},{event_kind:'action'},{freshness_source_url:t.url+'123'},{freshness_event_date:'2026-12-19'},{freshness_quote:'12月19日，安徽安庆一名美团外卖骑手拍视频记录下大雪天送餐的总收入。'},{freshness_quote:t.text.split('。')[1]}]){
  assert.equal(disclosureAudit({...audit,...patch},t,d,now),null,JSON.stringify(patch));
 }
});
test('both public clock orderings pass without mentioning a post, platform or source account',()=>{
 const lead='当地时间12月19日，安徽安庆一名骑手拍下雪天接单的画面，每单约2.60元至2.70元。美东时间12月20日，这段视频公开。';
 assert.equal(disclosureError(t,{...d,body:lead},now),'');
 const published='12月19日，安徽安庆一名美团外卖骑手拍下了大雪中接单的经过。美东时间12月20日晚公开的视频和截图显示，其中一单的接单价为2.6元，包含4角钱的红包。据视频说明，骑手接连抢到两笔订单，另一单的价格约为2.7元。';
 const approved=disclosureAudit(audit,t,{...d,body:published},now);
 assert.equal(approved.disclosure_account,t.user);
 assert.equal(approved.disclosure_post_id,t.id);
 assert.equal(approved.disclosed_at,t.created_at);
 assert.equal(approved.incident_date,'2026-12-19');
 assert.equal(approved.freshness_quote,audit.freshness_quote);
 assert.equal(approved.freshness_source_url,t.url);
 for(const body of [published.replace('其中一单','两单合计'),published.replace('2.7元','2.2元'),published.replace('2.6元','0.4元')]){
  assert.equal(disclosureAudit(audit,t,{...d,body},now),null);
 }
});
test('account identity, platform, URLs and references to the post stay off every public field',()=>{
 for(const patch of [{lead:'据网友消息'},{cover:['https://example.org/image.jpg','来源 @example']},{title:'李老师不是你老师发布现场视频'},{en:'Rider posted on X'},{body:'据该帖，'+d.body},{body:d.body+'\n\n据推文显示，该骑手当时正在送餐。'},{summary:'据原帖称'},{caption:'视频来自 Ｘ 账号'},{image_alt:'原帖画面，来源 @someone'},{image_caption:'据发帖者介绍'},{tags:['下雪','whyyoutouzhele']},{tags:['送餐','微博']},{seo_keywords:'现场视频,推特'},{keywords:['送餐','＠another']},{summary:t.url}]){
  assert.match(disclosureError(t,{...d,...patch},now),/社交账号/,JSON.stringify(patch));
  assert.equal(disclosureAudit(audit,t,{...d,...patch},now),null);
 }
 assert.equal(disclosureError(t,{...d,caption:'骑手在雪中送餐，视频截图。',tags:['外卖','配送平台']},now),'');
});
const rider=text=>({...t,text:'12月19日，安徽一名外卖骑手拍视频记录雪中接单的情况。'+text});
const priceDraft=text=>({title:'一名骑手拍下雪天接单画面',body:d.body.split('，两笔订单')[0]+'，'+text});
test('derive decimal ranges from the source, without freezing the amounts or confusing components with orders',()=>{
 const source=rider('两单配送费为4.15元（含基础费用3元、奖励1.15元）至5元左右。');
 assert.match(disclosureInstructions(source,now),/每单约4\.15元至5元/);
 assert.equal(disclosureError(source,priceDraft('每单4.15到5元。'),now),'');
 assert.match(disclosureError(source,priceDraft('两单合计4.15元。'),now),/每单/);
 assert.match(disclosureError(source,priceDraft('每单3元至5元。'),now),/每单/);
});
test('two specified prices retain their order and are not turned into a range',()=>{
 for(const text of ['两笔订单分别为3.25元、4元。','第一单3.25元，其中基础费用3元、红包0.25元，第二单4元。']){
  const source=rider(text);
  assert.match(disclosureInstructions(source,now),/分别为3\.25元和4元/);
  assert.equal(disclosureError(source,priceDraft('第一单3.25元，第二单4元。'),now),'');
  assert.equal(disclosureError(source,priceDraft('两单分别为3.25元和4元。'),now),'');
  assert.match(disclosureError(source,priceDraft('每单约3.25元至4元。'),now),/分别/);
  assert.match(disclosureError(source,priceDraft('两单分别为4元和3.25元。'),now),/分别/);
 }
});
test('a unit price with its base amount and bonus is not three orders',()=>{
 const source=rider('每单2.6元，其中基础费用2.2元、红包0.4元。');
 assert.match(disclosureInstructions(source,now),/每单约2\.6元/);
 assert.doesNotMatch(disclosureInstructions(source,now),/分别为|2\.2元|0\.4元/);
 assert.equal(disclosureError(source,priceDraft('每单2.6元，其中基础费用2.2元、红包0.4元。'),now),'');
 assert.match(disclosureError(source,priceDraft('三笔订单分别为2.6元、2.2元、0.4元。'),now),/每单/);
});
