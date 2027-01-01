import test from 'node:test';
import assert from 'node:assert/strict';
import {search,watch,priority,match,precedent,policy} from './rolling-followup.mjs';
import {screeningReason} from './rolling-intake.mjs';
const now=Date.parse('2027-01-01T17:00:00Z');
const r={status:'published',visibility:'public',title:'吉林大学发生持刀伤人事件',category_name:'中国热门头条',published_at:new Date(now-3600000).toISOString(),seo_keywords:'吉林大学,杭州,from:spam,伤人'};
test('only active public news seeds searches',()=>{
 for(const delta of [{status:'draft'},{visibility:'private'},{status:'withdrawn'},{hidden_at:'today'},{archived_at:'today'},{published_at:new Date(now+1).toISOString()},{published_at:new Date(now-7*86400000).toISOString()}])assert.equal(watch([{...r,...delta}],now).length,0);
 const list=watch([r,r],now);
 assert.equal(list.length,1);
 assert.equal(search('hot',list,now),'("吉林大学" "伤人")');
 assert(!match({text:'吉林大学招生'},list));
 assert(priority({text:'警方通报吉林大学伤人案调查结果'},list)>priority({text:'吉林大学招生'},list));
});
test('search bounded and refreshed every three hours',()=>{
 const rows=Array.from('甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未',x=>({...r,title:x+'市人民医院事故调查',seo_keywords:x+'市人民医院,事故'}));
 const list=watch(rows,now);
 const queries=Array.from({length:8},(_,i)=>search('hot',list,now+i*10800000));
 assert.equal(new Set(queries).size,8);
 for(const q of queries)assert(Buffer.byteLength(q)<=450&&q.includes('甲市人民医院'));
 const us=search('us',[],now);
 for(const k of ['BIA','ICE','USCIS'])assert(us.includes(k));
});
test('scheduled desk recognizes policy and precedents without waiving freshness',()=>{
 const old=process.env.NEWS_ROLLING_CLOCK;
 try{
 process.env.NEWS_ROLLING_CLOCK='1';
 assert(!precedent('BIA music award decision'));
 assert(policy('USCIS updates policy guidance on eligibility'));
 for(const text of ['USCIS updates policy guidance on eligibility','The Board designated Matter of Chen as a BIA precedent on asylum.']){
 const post={text,created_at:new Date(now-300000).toISOString(),user:'DOJ_EOIR',topic:1};
 assert.equal(screeningReason('us',post,now),'');
 assert.equal(screeningReason('us',post,now+86400000),'outside_24h');
 }
 }finally{if(old===undefined)delete process.env.NEWS_ROLLING_CLOCK;else process.env.NEWS_ROLLING_CLOCK=old}
});
test('mixed desk routes enforcement separately from appeals and policy',async()=>{
 const {enforcement}=await import('./rolling-followup.mjs');
 assert(enforcement('ICE lodges detainers after two arrests in Iowa'));
 assert(enforcement('DHS arrested protestors blocking ICE vehicles'));
 assert(!enforcement('BIA precedent on immigration detention and ICE custody'));
 assert(!enforcement('USCIS announces policy change for applicants in ICE custody'));
 assert(!enforcement('Local police arrested a robbery suspect'));
 assert(!search('us',[],now).includes('(ICE (detained'));
});
