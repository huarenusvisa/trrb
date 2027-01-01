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
test('traffic prioritizes searches but cannot grant publication or supply evidence',async()=>{
 const {lossSignals,verifiedParent}=await import('./rolling-followup.mjs');
 const path='/hot-headlines/x';
 const drops=lossSignals([{day:'2026-12-29',path,reads:51},{day:'2026-12-30',path,reads:28},{day:'2026-12-29',path:'/missing',reads:90}],'2026-12-30');
 assert.deepEqual([...drops],[path]);
 assert(watch([{...r,publication_path:path}],now,drops)[0].score>watch([r],now)[0].score);
 const rows=[{id:'first',title:'杭州延安路交通事故'}];
 const ok={pass:true,duplicate:false,inScope:true,new_development:true,same_event_index:0};
 assert.equal(verifiedParent(ok,rows,rows),'first');
 for(const delta of [{same_event_index:null},{same_event_index:2},{new_development:false},{duplicate:true},{pass:false}]){
  assert.equal(verifiedParent({...ok,...delta},rows,rows),null);
 }
 assert.equal(verifiedParent(ok,rows,[...rows,{...rows[0],id:'different'}]),null);
});
test('only public same-section follow-ups get reciprocal directory links',async()=>{
 const {newsDirectory}=await import('./search-directories.mjs');
 const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'trrb-pair-'));
 const row=(id,delta={},section='hot-headlines')=>({article:{id,title:'发布稿件'+id,visibility:'public',status:'published',follow_up_id:id==='base'?null:'base',...delta},loc:'https://trrb.net/'+section+'/'+id,published:{timestamp:Date.parse('2020-01-01')+(id==='base'?0:1000),dateOnly:'2020-01-01'}});
 const entries=[row('base'),row('later'),row('again'),row('draft',{status:'draft'}),row('secret',{visibility:'private'}),row('hidden',{hidden_at:'yes'}),row('other',{},'us-politics')];
 try{
  newsDirectory(root,entries);
  const file=path.join(root,'netlify/shared/news-links.mjs');
  const groups=(await import(file)).sectionLinks;
  assert.deepEqual(groups['hot-headlines'].map(r=>r.pairs),[['/hot-headlines/later','/hot-headlines/again'],['/hot-headlines/base'],['/hot-headlines/base']]);
  assert(!groups['us-politics'][0].pairs);
  newsDirectory(root,[row('base',{archived_at:'yes'}),...entries.slice(1)]);
  assert.doesNotMatch(fs.readFileSync(file,'utf8'),/pairs|\/base|\/draft|\/hidden|\/secret/);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('stored exact quotes are usable between collection windows but cannot reset freshness',async()=>{
 const {storedQuotes,sameSubject}=await import('./rolling-source-recovery.mjs');
 const source={user:'ICEgov',url:'https://x.com/ICEgov/status/123',id:'123',created_at:new Date(now-120000).toISOString(),text:'Iowa investigators identified Carlos Tercero Giron. An earlier announcement described different charges.'};
 const row={raw_payload:source,decision:'review_required'};
 const t={id:'456',references:['123'],created_at:new Date(now-30000).toISOString()};
 assert.equal(storedQuotes(t,[row,row],now).length,1);
 assert.equal(storedQuotes(t,[row],now)[0].context_only,true);
 for(const delta of [{manual:true},{backlog:true},{rejected:true},{article_id:'a'},{decision:'private'}])assert.deepEqual(storedQuotes(t,[{...row,...delta}],now),[]);
 assert.deepEqual(storedQuotes(t,[row],now+86400000),[]);
 assert.deepEqual(storedQuotes({...t,references:['124']},[row],now),[]);
 assert(sameSubject(source.text,'Carlos Tercero-Giron was identified in Iowa'));
 assert(!sameSubject(source.text,'Other arrests in Iowa'));
});
test('only new source material can reopen a recent automated length hold once',async()=>{
 const {backgroundLinks}=await import('./rolling-source-recovery.mjs');
 const t={id:'123',user:'ABC',text:'A new appointment',url:'https://x.com/ABC/status/123',created_at:new Date(now-10000).toISOString()};
 const url='https://www.epa.gov/newsreleases/example';
 const p={draft:{level:0},evidence:{id:t.id,url:t.url,source:t.text,refs:[url,t.url,url],pages:[]}};
 const row={raw_payload:t,ai_payload:p,decision:'review_required',decision_reason:'正文326字，要求400至1500字'};
 assert.deepEqual(backgroundLinks(row,now),[url]);
 for(const field of ['background_checked_at','manual_editor_lock','editor_rejected','editor_supplied_copy','backlog_review'])assert.deepEqual(backgroundLinks({...row,ai_payload:{...p,[field]:true}},now),[]);
 for(const delta of [{article_id:'1'},{decision:'duplicate'},{decision_reason:'缺少证据'}])assert.deepEqual(backgroundLinks({...row,...delta},now),[]);
 assert.deepEqual(backgroundLinks(row,now+86400000),[]);
});
test('appointment instructions require the actual appointing authority and preserve acting status',async()=>{
 const {appointmentNote}=await import('./rolling-source-recovery.mjs');
 assert.equal(appointmentNote({text:'A governor named a state official.'}),'');
 const note=appointmentNote({text:'President Trump announced Lee Zeldin will become acting US ambassador.'});
 assert.match(note,/特朗普/);assert.match(note,/代理任命/);assert.match(note,/泽尔丁/);
});
test('restore appointing president only from matching explicit source and lead',async()=>{
 const {appointmentHeadline}=await import('./rolling-source-recovery.mjs');
 const t={text:'President Trump announced Zeldin will become acting US ambassador.'};
 const d={body:'2026年12月31日，美国总统特朗普宣布环保署署长李·泽尔丁将兼任美国驻联合国临时大使。'};
 const {default:standard}=await import('../netlify/functions/_shared/news-title.js');
 assert.equal(appointmentHeadline(t,d),'特朗普宣布新任命，环保署署长李·泽尔丁兼任美国驻联合国代理大使');
 assert.deepEqual(standard.titleStyleErrors(appointmentHeadline(t,d)),[]);
 assert.equal(appointmentHeadline({text:'Rumour of an appointment'},d),'');
 assert.equal(appointmentHeadline(t,{body:'这是一则有关任命的报道'}),'');
});
test('cross-midnight rolling release enforces actual 24h, timestamp, source and independent review',async()=>{
 const {rollingRelease}=await import('./rolling-source-recovery.mjs');
 const at=Date.parse('2027-01-01T21:44Z');
 const m={freshness_event_date:'2026-12-31',freshness_source_url:'https://example.org/news',category_policy_version:'rolling-reviewed-v1',source_category_qualified:true};
 const review={...m,pass:true,duplicate:false,inScope:true,new_development:true};
 const body={metadata:m,source_platform:'x',source_created_at:'2026-12-31T22:17Z',external_id:'rolling:123',source_post_id:'123',source_url:'https://x.com/ABC/status/123',automation_source:'rolling-us'};
 assert(rollingRelease(body,review,at));
 assert(!rollingRelease(body,review,Date.parse('2027-01-01T22:17Z')));
 for(const x of [{duplicate:true},{pass:false},{new_development:false},{inScope:false},{freshness_event_date:'2026-12-30'}])assert(!rollingRelease(body,{...review,...x},at));
 for(const x of [{source_created_at:'2027-01-01T23:00Z'},{source_post_id:'124'},{automation_source:'other'}])assert(!rollingRelease({...body,...x},review,at));
 assert(!rollingRelease(body,null,at));
});

import {retryDelayMs} from './rolling-source-recovery.mjs';
test('shorten transport retry only near expiry, never for editorial errors or assigned articles',()=>{
 const row={ai_payload:{tries:2},decision_reason:'The operation was aborted due to timeout',raw_payload:{created_at:new Date(now-23.75*3600000).toISOString()}};
 assert.equal(retryDelayMs(row,now),60000);
 for(const change of [{article_id:'a'},{decision_reason:'duplicate'},{raw_payload:{created_at:new Date(now).toISOString()}}])assert.equal(retryDelayMs({...row,...change},now),3600000);
 assert.equal(retryDelayMs(row,now+3600000),3600000);
});
