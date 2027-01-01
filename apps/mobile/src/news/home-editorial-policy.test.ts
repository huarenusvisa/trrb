import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryStories, globalHomepageEligible, importantHomepageEligible, homepageSectionMatches } from './home-editorial-policy.ts';
const now = Date.parse('2026-09-16T20:00:00Z');
const row = {id:'1',title:'新闻',published_at:'2026-09-16T12:00:00Z',body_character_count:1500,editorial_policy_version:'body-cjk-1500-v1'};
test('important placement requires current body count, 1500 characters and ordinary publication scope',()=>{
 assert.equal(importantHomepageEligible(row,now),true);
 for (const change of [{body_character_count:1499},{editorial_policy_version:undefined},{publication_scope:'topic_only'},{published_at:'2026-09-01'},{published_at:'2026-09-17'}]) assert.equal(importantHomepageEligible({...row,...change},now),false);
 assert.equal(globalHomepageEligible({...row,body_character_count:800},now),true);
 assert.equal(globalHomepageEligible({...row,publication_scope:'topic_only'},now),false);
});
test('topic-only briefs remain available in corresponding sections and ICE is merged without losing its topic',()=>{
 assert.equal(homepageSectionMatches({...row,publication_scope:'topic_only',editorial_topics:['china-politics']},'china-politics',[]),true);
 assert.equal(homepageSectionMatches({...row,topic_key:'ice'},'us-enforcement',[]),true);
 assert.equal(homepageSectionMatches({...row,category_name:'美国警情'},'us-enforcement',['美国警情']),true);
 assert.equal(homepageSectionMatches(row,'china-politics',[]),false);
});

test('explicit China politics categories remain visible when editorial tags are absent', () => {
 for (const editorial_topics of [undefined, [], ['other']]) {
  assert.equal(homepageSectionMatches({...row, title:'你好，我叫刘延东', category_name:'中国政治', editorial_topics}, 'china-politics', []), true);
 }
 assert.equal(homepageSectionMatches({...row, category_name:'美国时政'}, 'china-politics', []), false);
});


test('active manual pins bypass automatic length and age gates until cancelled or expired',()=>{
 const item={...row,body_character_count:800,published_at:'2026-09-01',homepage_pin:{active:true,pinned_at:new Date(now-3600000).toISOString(),expires_at:new Date(now+47*3600000).toISOString()}};
 assert.equal(importantHomepageEligible(item,now),true);
 assert.equal(importantHomepageEligible({...item,homepage_pin:{...item.homepage_pin,active:false}},now),false);
 assert.equal(importantHomepageEligible({...item,homepage_pin:{...item.homepage_pin,expires_at:new Date(now).toISOString()}},now),false);
});

test('homepage lead prefers photography over title cards, then newest six distinct stories',()=>{
 const rows=Array.from({length:9},(_,i)=>({...row,id:String(i),published_at:new Date(now-i*1000).toISOString(),cover_image:''}));
 rows[1].cover_image='https://host/article-images/newsroom/x.png';
 rows[8].cover_image='/assets/news-images/x.jpg';
 assert.deepEqual(categoryStories([...rows,rows[1]].reverse()).map(r=>r.id),['8','0','1','2','3','4','5']);
 assert.equal(categoryStories(rows.slice(0,8))[0].id,'1');
 assert.equal(categoryStories([{...row,cover_image:'/image-placeholder.svg'}])[0].cover_image,'');
 assert.deepEqual(categoryStories([]),[]);
});
