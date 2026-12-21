import test from 'node:test';
import assert from 'node:assert/strict';
import {prioritizeQueue,dateProbeDue,dateProbePayload,mixParallelSources} from './rolling-priority.mjs';

const now=Date.parse('2026-12-21T04:12:00Z'),hour=3600000;
const dates=(t,pages)=>[t,...pages].filter(x=>/\d+月\d+日/.test(x.text));
function make(id,text='12月20日，安徽安庆公交线路因暴雪停运。',age=hour){
 return {id,decision:'pending',raw_payload:{id:String(id),topic:6,user:'localnews',
  text,created_at:new Date(now-age).toISOString(),url:'https://x.com/localnews/status/'+id},
  ai_payload:{}};
}
function withProof(row,extra={}){
 const t=row.raw_payload;
 row.ai_payload.evidence={id:t.id,url:t.url,source:t.text,at:new Date(now-1000).toISOString(),
  refs:['https://x.com/bus/status/567'],text:'公告',pages:[
   {url:'https://x.com/bus/status/567',text:'12月20日，安徽安庆公交线路因暴雪停运。'.repeat(12),...extra}
  ]};
 return row;
}
const ordered=rows=>prioritizeQueue(rows,dates,now).map(r=>r.id);

test('李老师不是你老师的最新帖排在其他线索前面',()=>{
 const other=withProof(make(1));
 const teacher=make('2134900000000000001','12月21日，上海一名网约车司机称新规实施后乘客打车变难。',2*hour);
 teacher.raw_payload.user='whyyoutouzhele';
 teacher.raw_payload.url='https://x.com/whyyoutouzhele/status/2134900000000000001';
 assert.deepEqual(ordered([other,teacher]),[teacher.id,1]);
});
test('其他来源和李老师交替编辑，不能被一个账号占满',()=>{
 const teacher=make('2134900000000000001','12月21日，上海一名网约车司机称新规实施后乘客打车变难。',2*hour);
 teacher.raw_payload.user='whyyoutouzhele';
 teacher.raw_payload.url='https://x.com/whyyoutouzhele/status/2134900000000000001';
 const second=make('2134900000000000002','12月21日，北京地铁因设备故障延误。',hour);
 second.raw_payload.user='whyyoutouzhele';
 second.raw_payload.url='https://x.com/whyyoutouzhele/status/2134900000000000002';
 const other=withProof(make(1)),extra=make(9,'12月21日，广东一工厂拖欠工资，工人停工。',hour);
 assert.deepEqual(mixParallelSources([teacher,second,other,extra]).map(r=>r.id),[teacher.id,1,second.id,9]);
 assert.deepEqual(mixParallelSources([other,extra]).map(r=>r.id),[1,9]);
});
test('recent disclosure and dated sources beat bare links, weak repairs and old retries',()=>{
 const clip=make('2134861416741937301','12月19日，安徽安庆一名骑手拍下雪中送餐视频。画面显示地面已有明显积雪。',12*60000);
 Object.assign(clip.raw_payload,{discovery:'x-account',references:[],img:['https://pbs.twimg.com/media/abc.jpg']});
 const fresh=make(1,undefined,2000),link=make(2,'交通消息，详见链接。',500);
 link.raw_payload.linked_urls=['https://example.com'];
 const retry=make(3);retry.ai_payload={indexed_rework:true,tries:2};
 const rows=[retry,link,fresh,clip];
 assert.deepEqual(ordered(rows),[clip.id,1,2,3]);
 assert.deepEqual(rows.map(r=>r.id),[3,2,1,clip.id]);
});

test('verified cache ties a near-finished repair to the lead without allowing unlimited retries',()=>{
 const repair=withProof(make(1));
 Object.assign(repair.ai_payload,{draft:{level:0,body:'汉'.repeat(765)},indexed_rework:true});
 const fresh=make(2,undefined,2000),strong=withProof(make(3));
 assert.deepEqual(ordered([fresh,repair,strong]),[3,1,2]);
 repair.ai_payload.omission_repair=true;
 assert.deepEqual(ordered([repair,fresh]),[2,1]);
});
test('stale, background, mismatched and unrelated cached pages earn no priority',()=>{
 const lead=make(1,undefined,2000),unrelated=withProof(make(2),{text:'本地博物馆增加馆藏数量。'.repeat(20)});
 const background=withProof(make(3),{context_only:true}),stale=withProof(make(4)),wrong=withProof(make(5));
 stale.ai_payload.evidence.at=new Date(now-2*hour).toISOString();
 wrong.ai_payload.evidence.source='另一篇';
 assert.deepEqual(ordered([unrelated,background,stale,wrong,lead]),[1,2,3,4,5]);
});
test('explicit editorial copy stays first, locked or expired work never enters either queue',()=>{
 const copy=make(1);copy.ai_payload.editor_supplied_copy=true;
 const locked=['manual_editor_lock','backlog_review','editor_rejected'].map((key,i)=>{
  const r=make(i+2);r.ai_payload[key]=true;return r;
 });
 const invalid=[...locked,{...make(5),article_id:'published'},make(6,undefined,24*hour),make(7,undefined,-1)];
 assert.deepEqual(ordered([...invalid,withProof(make(8)),copy]),[1,8]);
 for(const row of invalid)assert.equal(dateProbeDue({...row,decision:'review_required'},0,now),false);
});
test('postpone checks with a ready story, reserve before I/O, cap retries and keep prior evidence',()=>{
 const row=make(1);
 assert.equal(dateProbeDue(row,0,now),false);
 row.decision='review_required';
 row.ai_payload.x_corroboration_attempted=true;
 assert.equal(dateProbeDue(row,1,now),false);
 assert.equal(dateProbeDue(row,0,now),true);
 const reservation=dateProbePayload(row,now);
 assert.equal(row.ai_payload.date_probe_count,undefined);
 assert.equal(reservation.x_corroboration_attempted,true);
 row.ai_payload=reservation;
 assert.equal(dateProbeDue(row,0,now+hour-1),false);
 assert.equal(dateProbeDue(row,0,now+hour),true);
 row.ai_payload=dateProbePayload(row,now+hour);
 assert.equal(row.ai_payload.date_probe_count,2);
 assert.equal(dateProbeDue(row,0,now+2*hour),false);
 for(const p of [{date_rework_used:true},{date_probe_count:1},{date_probe_at:'invalid'},{date_probe_count:-1}]){
  assert.equal(dateProbeDue({...row,ai_payload:p},0,now),false);
 }
});
