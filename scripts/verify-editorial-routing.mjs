
import assert from 'node:assert/strict';
const base=process.env.TRRB_VERIFY_BASE||'https://trrb.net';
const target='f63d8ed2-daa5-4eb4-85cd-56172f9d0579';
const requests=[
 ['article','/a/'+target],
 ['knowledge','/.netlify/functions/public-reading-articles?kind=knowledge&limit=50'],
 ['asylum-topic','/.netlify/functions/public-reading-articles?kind=knowledge&path=humanitarian&topic=c08-ead'],
 ['hub','/immigrate/'],
 ['community','/community/'],
 ['life','/chinese-community/'],
 ['admin','/admin/']
];
const results=await Promise.allSettled(requests.map(async([name,path])=>{
 const response=await fetch(new URL(path,base),{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});
 assert.equal(response.status,200,name+' HTTP status');
 const text=await response.text();
 if(name==='article'){
  assert.ok(text.includes('1982年'),'article uses numeric years');
  assert.ok(text.includes('/immigrate/#editorial-reading'),'article category links to knowledge');
  assert.ok(text.includes('/community/pending-asylum-status-work-school-health-20261130'),'published canonical remains stable');
 }
 if(name==='knowledge'||name==='asylum-topic'){
  const data=JSON.parse(text);assert.ok(data.articles.some(row=>row.id===target),name+' contains original article');
  assert.ok(data.articles.every(row=>row.source_url===undefined&&row.metadata===undefined),'list strips private provenance');
 }
 if(name==='hub'){assert.ok(text.includes('/a/'+target),'initial knowledge HTML exposes article');assert.ok(text.includes('编辑部移民知识解读'));}
 if(name==='community'){assert.ok(text.includes('/immigrate/#editorial-reading'));assert.ok(text.includes('/chinese-community/'));}
 if(name==='life'){assert.ok(text.includes('<h1>华人生活</h1>'));const reading=text.match(/<section[^>]*id="editorial-reading"[\s\S]*?<\/section>/)?.[0]||'';assert.match(reading,/<article>[\s\S]*?<h3><a href="\/a\/[0-9a-f-]{36}">[^<]+<\/a>/,'life exposes current editorial article cards');}
 if(name==='admin')assert.ok(text.includes('/article-taxonomy.js?v=20261130'));
 console.log('verified:',name,response.status);
}));
const failures=results.filter(result=>result.status==='rejected');
for(const failure of failures)console.error(failure.reason);
if(failures.length)process.exitCode=1;
