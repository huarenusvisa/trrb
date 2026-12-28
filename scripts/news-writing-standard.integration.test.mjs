import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {qualifyTweet,tweetFromCandidate,assertPublicationQuality,collectLiTeacherPosts} from './china-hot-li-teacher-ingest.mjs';
import standard from '../netlify/functions/_shared/news-writing-standard.js';
import {publicAttributionText} from './news-attributed-report-policy.mjs';

test('publication rejects raw heading markers and instructs connected news paragraphs',()=>{
 const article={title:'新闻正文排版',content:'已核实的新闻事实'.repeat(120)+'。'};
 assert.ok(standard.assertEditedContent(article)>=400);
 assert.throws(()=>standard.assertEditedContent({...article,content:article.content+'\n\n## 小标题\n补充事实。'}),/Markdown标题标记/);
 assert.match(standard.INSTRUCTIONS,/避免频繁用句号/);
});

test('publisher-restored account is eligible through live and stored source identities',()=>{
 for(const source of [{source_username:'whyyoutouzhele'},{source_account:'@WhyYouTouZheLe'},{source_name:'李老师不是你老师'},{source_url:'https://x.com/whyyoutouzhele/status/123'}]) assert.equal(standard.sourceBlocked(source),false);
 const tweet=tweetFromCandidate({external_id:'x:whyyoutouzhele:123',source_name:'李老师不是你老师',source_url:'https://x.com/whyyoutouzhele/status/123',raw_text:'台湾向美国采购的战机交付，双方开始接装与换训。',collected_at:new Date().toISOString()});
 assert.equal(qualifyTweet(tweet).accepted,true);
 const script=readFileSync(new URL('./china-hot-li-teacher-ingest.mjs',import.meta.url),'utf8');
 const collect=script.slice(script.indexOf('function collectXPosts()'),script.indexOf('export function sourceFor'));
 assert.match(collect,/await collectLiTeacherPosts\(\)/);
});

test('restored collector queries the account within twenty-four hours and retains original images',async t=>{
 const date=new Date(Date.now()-60000).toISOString(); let calls=0;
 t.mock.method(globalThis,'fetch',async value=>{
  calls++; const url=new URL(value);
  assert.equal(url.hostname,'api.x.com');
  assert.equal(url.searchParams.get('query'),'from:whyyoutouzhele -is:retweet -is:reply');
  const age=Date.now()-Date.parse(url.searchParams.get('start_time'));
  assert.ok(age>0 && age<=24*3600000+5000);
  const item={id:'2119999999999999999',text:'重庆学校公布调整开学安排，教育部门将继续评估高温情况。',created_at:date,attachments:{media_keys:['photo']}};
  return Response.json({data:[item,item],includes:{media:[{media_key:'photo',type:'photo',url:'https://pbs.twimg.com/media/school.jpg',width:1200,height:800}]}});
 });
 const posts=await collectLiTeacherPosts();
 assert.equal(calls,1);assert.equal(posts.length,1);
 assert.equal(posts[0].source_username,'whyyoutouzhele');assert.equal(posts[0].created_at,date);
 assert.equal(posts[0].media[0].url,'https://pbs.twimg.com/media/school.jpg');
 assert.equal(qualifyTweet(posts[0]).accepted,true);
 const raw='据X账号“李老师不是你老师”发布的消息，重庆学校被指调整开学安排。https://x.com/whyyoutouzhele/status/123';
 const visible=publicAttributionText(raw);assert.doesNotMatch(visible,/李老师|whyyoutouzhele|X账号|https:\/\//);
 assert.match(visible,/被指/);
});

test('normal publication still rejects truncated US briefs',()=>{
 assert.throws(()=>assertPublicationQuality({media:[]},{title:'台湾首批美制战机交付',content:'美国对台军购66架F-16V(Block',editorial_depth:'brief',publication_scope:'topic_only'}),/400/);
});

test('共享语言检查拦截双重归因和病句，但不机械数逗号',()=>{
 const fails=[
  '据联合早报报道，2026年12月3日，据路透社报道，东部战区近日公布了消息。',
  '配图说明：听证会资料图片。\n\n据美国参议院银行委员会公开证词报道，黄仁勋出席了听证会。',
  '根据网友投稿的现场视频缩略图显示，现场有人停留。'
 ];
 for(const s of fails)assert.ok(standard.readerLeadErrors(s).length,s);
 for(const s of [
  '邦瀚斯12月2日确认撤下三件青铜器。图录公开后，有人比对了两张照片。',
  '根据报告显示的比例，这批商品占当月成交的一成。',
  '据联合早报报道，青铜器已撤拍。路透社稍早也报道了此事。',
  '他在巴黎、伦敦和纽约工作过，返乡后教书。'
 ])assert.deepEqual(standard.readerLeadErrors(s),[],s);
});

test('所有新发布入口要求陈述句标题，并允许旧稿只改正文时保留原标题',()=>{
 for(const title of [
  '纽约市为何调整入学安排？',
  '纽约市入学安排意味着什么',
  '纽约市如何调整入学安排'
 ]) assert.throws(()=>standard.assertPublishTitle(title),/陈述句/);
 assert.equal(standard.assertPublishTitle('纽约市公布入学安排调整方案'),true);
 assert.equal(standard.assertPublishTitle('纽约市为何调整入学安排？',{
  existingTitle:'纽约市为何调整入学安排？',existingStatus:'published'
 }),true);
 assert.throws(()=>standard.assertPublishTitle('纽约市入学安排意味着什么',{
  existingTitle:'纽约市为何调整入学安排？',existingStatus:'published'
 }),/陈述句/);

 const files=[
  '../netlify/functions/admin-articles.js',
  '../netlify/functions/admin-article-ai-publish-background.js',
  '../netlify/functions/_shared/republish-article.js',
  './china-hot-li-teacher-ingest.mjs',
  '../netlify/functions/trump-x-pool-admin.js',
  './trump-x-ingest.mjs',
  '../netlify/functions/ice-review-v2.js',
  '../netlify/functions/ice-review-actions-v4.js',
  '../netlify/functions/ice-report-integrated.js',
  './ice-auto-publish-user-reports.mjs',
  './ice-publish-due.mjs',
  './ice-trusted-source-promote.mjs'
 ];
 for(const file of files)assert.match(readFileSync(new URL(file,import.meta.url),'utf8'),/(?:assertPublishTitle|titleStyleErrors)/,file);
});


test('正文复核覆盖统计小标题、年份区间和空泛套话',()=>{
 const fails=[
  '五十三和三十一共用一个分母',
  '53和31共用一个分母',
  '二〇二三至二〇二四学年，美国高校招收国际学生。',
  '收入中位数以上仍有大批家庭处在贫困线附近',
  '美国高校招收的国际学生和美国公司聘用的专业人员，确实构成了中国移民故事的一部分。'
 ];
 for(const value of fails){
  assert.ok(standard.readerBodyErrors(value).length,value);
  assert.throws(()=>standard.assertEditedContent({title:'移民统计报道',content:'已核实的新闻事实'.repeat(120)+'。\n\n'+value}),/统计小标题|年份区间|中位数|空泛/);
 }
 for(const value of [
  '31%的研究生及专业学位持有者已计入53%',
  '赴美留学和受雇于美国企业，是部分中国移民来美的途径。',
  '2020年至2024年、2023—2024学年，报告分别列出统计范围。',
  '他说：“五十三和三十一共用一个分母”。',
  '报告原文写道：“二〇二三至二〇二四学年”。',
  '收入中位数与贫困门槛采用不同统计方法。',
  '两国关系经历三十年变化。'
 ]) assert.deepEqual(standard.readerBodyErrors(value),[],value);
 assert.match(standard.INSTRUCTIONS,/统计小标题同样使用阿拉伯数字/);
});

test('正文不得把同一层意思切成一串句号',()=>{
 const choppy='签发私钥被算出来，是另一回事。别人可以给一份新编的数据签名，不必先读到你本人的护照。换卡套挡不住这件事。挡住它的是吊销名单。国际民航组织12月18日说，出问题的证书已经放进吊销名单。会查这份名单的系统，不应再相信这些证书签出来的数据。';
 assert.match(standard.readerBodyErrors(choppy).join(''),/频繁用句号/);
 const flowing='签发私钥被算出来则是另一回事，别人不必先读到你本人的护照，就可以给一份新编的数据签名，所以换卡套挡不住。真正挡住它的是吊销名单，国际民航组织12月18日已经把出问题的证书放进去，会查这份名单的系统不应再相信这些证书签出来的数据。';
 assert.deepEqual(standard.readerBodyErrors(flowing),[]);
});


test('手工新发、草稿转公开及原稿重发复用正文语言检查',()=>{
 const admin=readFileSync(new URL('../netlify/functions/admin-articles.js',import.meta.url),'utf8');
 assert.match(admin,/function assertPublishInput\(title, content/);
 assert.match(admin,/writingStandard\.assertReaderBody\(content\)/);
 assert.match(admin,/assertPublishInput\(article\.title, article\.content/);
 assert.match(admin,/assertPublishInput\(title, content/);
 const republish=readFileSync(new URL('../netlify/functions/_shared/republish-article.js',import.meta.url),'utf8');
 assert.match(republish,/writingStandard\.assertReaderBody\(content\)/);
 assert.throws(()=>standard.assertReaderBody('五十三和三十一共用一个分母'),error=>error.statusCode===400);
 assert.equal(standard.assertReaderBody('编辑更正后的简讯。'),true);
});
