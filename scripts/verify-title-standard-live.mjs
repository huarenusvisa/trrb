import assert from 'node:assert/strict';
import standard from '../netlify/functions/_shared/news-writing-standard.js';
const origin=process.env.TRRB_ORIGIN||'https://trrb.net';
const cases=[
 ['重庆一处现场视频引发关注',false],
 ['纽约市为何调整入学安排',false],
 ['重庆学校开学安排',false],
 ['ICE拟把冈比亚六孩母亲送往加纳，联邦法官叫停遣返、维持羁押',false],
 ['重庆学校公布开学安排',true],
 ['夫妻证词相互矛盾，林家四口在美国申请庇护被拒',true],
 ['纽约州公布调查结果，报告说明学校如何处理入学投诉',true]
];
for(const [title,valid] of cases){
 const url=new URL('/.netlify/functions/public-editorial-policy',origin);url.search=new URLSearchParams({title,v:String(Date.now())});
 const response=await fetch(url,{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000)});
 assert.equal(response.status,200);const result=await response.json();
 assert.equal(result.version,standard.VERSION);assert.equal(result.valid,valid,title);
 console.log('LIVE_TITLE_GATE '+JSON.stringify({title,expected:valid,actual:result.valid,version:result.version}));
}
const admin=await fetch(new URL('/.netlify/functions/admin-articles',origin),{method:'OPTIONS',signal:AbortSignal.timeout(20000)});
assert.equal(admin.status,204);assert.equal(admin.headers.get('x-editorial-standard'),standard.VERSION);
assert.equal(admin.headers.get('x-editorial-ai-configured'),'true');
console.log('LIVE_ADMIN_TITLE_STANDARD '+standard.VERSION);
