import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allowedMediaPage,officialChoices,photoPages,searchPhotoPages,findSourceImages} from './news-editorial-support.mjs';
import {prepareCoverSources} from './china-hot-li-teacher-ingest.mjs';
const page='https://xgw.csu.edu.cn/announcement.html';
const original='https://xgw.csu.edu.cn/__local/event.jpg';
const fallback={type:'photo',url:'https://pbs.twimg.com/media/post.jpg'};
const fetcher=async u=>{
 if(u===page)return new Response('<article><img src="/__local/broken.jpg"><img src="/__local/broken.jpg"><img src="/__local/event.jpg"><img src="https://bad.invalid/img.jpg"></article><meta property="og:image" content="/__local/event.jpg">',{headers:{'Content-Type':'text/html'}});
 if(u===original)return new Response('ok',{headers:{'Content-Type':'image/jpeg'}});
 return new Response('',{status:404});
};
test('official original survives duplicate candidates, dead links, and a social photo',async()=>{
 assert.equal(allowedMediaPage(page),true);
 assert.equal(allowedMediaPage('https://www.csu.edu.cn.evil.invalid/a'),false);
 const all=await findSourceImages([page],{fetcher});
 assert.equal(all.length,2);
 const items=await officialChoices([{research_urls:[page]}],{fetcher,limit:1});
 assert.deepEqual(items.map(x=>x.url),[original]);
});
test('retained copy cannot reuse stale lookup flags to skip institutional photos',async()=>{
 const tweet={media:[fallback],official_lookup_done:true,image_lookup_attempted:true};
 await prepareCoverSources(tweet,{}, {research_urls:[page]}, {fetcher,search:async()=>assert.fail('already located')});
 assert.deepEqual(tweet.media.map(m=>m.url),[original,fallback.url]);
});
test('search when no official page, permit only cited institutional results',async()=>{
 const query=()=>searchPhotoPages('title','summary',{key:'test',fetcher:async()=>Response.json({output:[{content:[{annotations:[{url:page},{url:'https://bad.invalid/a'}]}]}]})});
 const tweet={media:[fallback]};
 await prepareCoverSources(tweet,{}, {}, {fetcher,search:query});
 assert.deepEqual(tweet.media.map(m=>m.url),[original,fallback.url]);
 assert.deepEqual(photoPages({linked_urls:[page],image_source_page:page}),[page]);
});
test('the social original survives when no usable official photos exist',async()=>{
 const tweet={media:[fallback]};
 await prepareCoverSources(tweet,{}, {}, {fetcher,search:async()=>[]});
 assert.deepEqual(tweet.media,[fallback]);
});
test('all scheduled cover selection paths keep the official lookup',()=>{
 const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const rolling=read('rolling-news.mjs');
 assert.match(rolling,/await officialChoices\(records/);
 assert.doesNotMatch(rolling,/if\(!cover&&String\(t\.id\)===/);
 assert.match(read('repair-news-covers.mjs'),/await officialChoices\(sources/);
 assert.match(read('trrb-archive-art.mjs'),/some\(officialPhotoDomain\)/);
 assert.match(read('china-hot-li-teacher-ingest.mjs'),/await prepareCoverSources\(tweet,qualified,retained\)/);
});
