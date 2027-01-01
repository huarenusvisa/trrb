import assert from 'node:assert/strict';
import test from 'node:test';
import {series,compare,dateOf,bingReport} from './bing-loss.mjs';
const row=(Query,Clicks,AvgImpressionPosition,Date='2026-12-25',Impressions=100)=>({Query,Clicks,AvgImpressionPosition,Date,Impressions});
const prior='2026-12-18';
test('position loss has positive sign, disappearance is not zero, missing rank remains unknown',()=>{
 const r=compare(series([row('词',25,2,prior),row('词',10,8),row('旧词',4,4,prior),row('新词',6,3),row('未知',5,0,prior),row('未知',4,5)],'query'));
 assert.equal(r.loss[0].dc,-15);assert.equal(r.rank[0].dp,6);assert.equal(r.absent,1);assert.equal(r.missing[0].now,undefined);assert.equal(r.loss[1].dp,null);
 assert.equal(dateOf('/Date(1798156800000-0800)/'),'2026-12-25');
});
test('no comparison across gaps, section rank weighted by impressions',()=>{
 const rows=[row('https://trrb.net/news/a',1,3),row('https://trrb.net/news/b',3,7,undefined,300),row('https://fake.net/news/',4,9)];
 assert.equal(compare(series(rows,'section')).prior,null);
 const x=compare(series([...rows,row('https://trrb.net/news/a',6,2,prior)],'section'));
 assert.equal(x.loss[0].now.p,6);assert.equal(x.loss[0].now.c,4);
});
test('missing day is preserved alongside real zero and failed fetch keeps prior report',async()=>{
 const data=[row('a',1,2,prior),row('a',0,3)];
 const api=async method=>method==='GetQueryTrafficStats'?[data[1]]:data;
 let r;await bingReport(api,'site',data,async(_,rows)=>rows?r=rows[0]:[],()=>{});
 assert.deepEqual(r.report.daily.rows[0].values,[null,[0,100]]);
 await assert.rejects(bingReport(async m=>{if(m==='GetQueryTrafficStats')throw Error('offline');return data},'site',data,async()=>[{report:{...r.report,version:1}}],()=>{}),/incomplete/);
});
