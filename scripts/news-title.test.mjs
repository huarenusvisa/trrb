import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import standard from '../netlify/functions/_shared/news-writing-standard.js';
import {fitTitle} from './ice-translate-title-body.mjs';
import {clampTitle} from './ice-editorial-normalize.mjs';
import {generateChineseDraft} from './trump-x-ingest.mjs';

const bad = '重庆一处现场视频引发关注';
const good = '重庆学校公布开学安排';
const evidence = good + '。';
const body = evidence + '校方公布了秋季学期的开学日期，家长可以通过校方通知查询报到时间。各年级学生将按照通知分批返校。';
const repair = {subject:'重庆学校', action:'公布', fact:'开学安排', evidence};

test('统一拦截套话、无问号设问、反问、变体及缺少核心事实的残句', () => {
  for (const title of [bad,'重庆现场引發關注','重庆现场引发全国关注','视频引 发\u200b关 注','为何调整入学时间',
    '为什么调整入学时间','市政府為什麼改期','入学时间调整?','开学日期调整？','开学时间会变吗',
    '谁将接手校车服务','新规何时生效','市政府能否调整入学时间','难道只能推迟开学',
    '重庆一处现场视频','重庆学校开学安排','纽约市新闻发布会','重庆学校宣布将','重庆学校是否停课','重庆学校如何调整入学时间','纽约市入学安排有何变化']) {
    assert.throws(() => standard.assertPublishTitle(title), /标题/, title);
  }
  for (const title of [good,'重庆警方公布现场视频','法院裁定任何人不得擅自进入现场','特朗普宣布推迟会谈','纽约州公布调查结果，报告说明学校如何处理入学投诉','张灼华被开除公职，湖南省委已通报'])
    assert.equal(standard.assertPublishTitle(title), true);
  assert.throws(() => standard.assertPublishTitle('湖南省委书记王志军主持会议，通报处分'), /被处分的人/);
});

test('ICE两条路径保留原始问号以供拦截', () => {
  for (const format of [fitTitle,clampTitle]) for (const mark of ['?','？'])
    assert.throws(() => standard.assertPublishTitle(format(good + mark)), /陈述句/);
});

test('人工指定豁免只匹配原标题，不能沿用至自动生成的新标题', () => {
  assert.equal(standard.assertPublishTitle(bad, {designatedTitle:bad}), true);
  assert.throws(() => standard.assertPublishTitle(bad, {designatedTitle:true}), /标题/);
  assert.throws(() => standard.assertPublishTitle(bad+'？', {designatedTitle:bad}), /标题/);
  assert.throws(() => standard.assertPublishTitle(bad, {existingTitle:bad,existingStatus:'draft'}), /标题/);
  assert.equal(standard.assertPublishTitle(bad, {existingTitle:bad,existingStatus:'published'}), true);
});

test('只重拟不合格标题，传入原正文，不能回写模型返回的正文', async () => {
  let calls = 0;
  const invoke = async request => {
    calls++;
    assert.equal(JSON.parse(request.input).content, body);
    assert.match(request.instructions,/主体＋动作＋核心事实/);
    return {...repair, content:'篡改'};
  };
  assert.equal(await standard.reviewGeneratedTitle(good, body, invoke), good);
  assert.equal(await standard.reviewGeneratedTitle(bad, body, invoke), good);
  assert.equal(calls, 1);
});

test('重拟缺少依据、截取否定句、遗漏传闻属性或编造数字均停止出稿', async () => {
  for (const [content, result] of [[body, {...repair,fact:'开学安排及3项新规'}],
    [body, {...repair,action:''}], ['校长否认'+evidence, repair],
    ['校长否认'+evidence, {...repair,evidence:'校长否认'+evidence}],
    ['重庆学校尚未公布开学安排。',{...repair,evidence:'重庆学校尚未公布开学安排。'}]]) {
    await assert.rejects(standard.reviewGeneratedTitle(bad,content,async()=>result),/停止自动出稿/);
  }
  assert.equal(await standard.reviewGeneratedTitle(bad,'网传'+evidence,async()=>({...repair,evidence:'网传'+evidence})),good);
  assert.equal(await standard.reviewGeneratedTitle(good,'网传'+evidence,async()=>{throw new Error('直接标题不必改成网传')}),good);
});

function mockAI(t, replies) {
  const requests = [];
  t.mock.method(globalThis,'fetch',async (url,options) => {
    assert.equal(url,'https://api.openai.com/v1/responses');
    requests.push(JSON.parse(options.body));
    assert.ok(replies.length, '超出请求上限');
    return Response.json({output_text:JSON.stringify(replies.shift())});
  });
  return requests;
}

test('特朗普稿件仅重拟标题，保留正文及不限字数规则', async t => {
  const content = '特朗普宣布推迟会谈。';
  const requests = mockAI(t,[{title:'特朗普为何推迟会谈',content,summary:content},
    {subject:'特朗普',action:'宣布',fact:'推迟会谈',evidence:content}]);
  const draft = await generateChineseDraft({raw_text:'Trump announced the meeting was postponed.'});
  assert.equal(draft.title,'特朗普宣布推迟会谈');
  assert.equal(draft.content,content);
  assert.equal(draft.target.min,null);
  assert.equal(requests.length,2);
});

const require = createRequire(import.meta.url);
const oldKey = process.env.OPENAI_API_KEY;
process.env.OPENAI_API_KEY = 'offline-test';
const {suggestTitles} = require('../netlify/functions/_shared/article-ai.js');
if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
else process.env.OPENAI_API_KEY = oldKey;
const options = {title_1:good,title_2:'校方公布秋季学期开学日期',title_3:'各年级学生将按通知分批返校'};

test('后台三选一整组重拟，第二次请求仍使用原正文', async t => {
  const requests = mockAI(t,[{...options,title_2:bad},options]);
  assert.deepEqual(await suggestTitles({content:body}),Object.values(options));
  assert.equal(requests.length,2);
  for (const request of requests) {
    assert.match(request.instructions,/引发关注/);
    assert.equal(request.model,"gpt-6-luna");
    assert.equal(request.reasoning.effort,"none");
    assert.equal(JSON.parse(request.input).content,body);
  }
});

test('后台不返回重复、超长或不完整的标题组，最多请求两次', async t => {
  const requests = mockAI(t,[{...options,title_2:good},{...options,title_3:'学校'.repeat(19)}]);
  await assert.rejects(suggestTitles({content:body}),/三个合格/);
  assert.equal(requests.length,2);
});

import {validate} from './rolling-news.mjs';

const dense = [
  "界立建称杭州访民李青在美庇护申请被拒，仍被羁押在宾州",
  "ICE在加州图斯汀庇护办公室外带走一名男子，两起同址拘捕案已有释放令",
  "众院415票、参院98票推翻特朗普否决，爱泼斯坦档案新法生效",
  "三份庇护陈述都写妻子交了8000元，重读第六巡回法院2016年王案判决",
  "丈夫称住院不能外出，妻子说他次日来探望，第九巡回法院驳回林家庇护复审请求",
  "ICE拟把冈比亚六孩母亲送往加纳，联邦法官叫停遣返、维持羁押"
];
const clear = [
  "界立建称杭州访民李青在美申请庇护被拒，仍被关在宾州",
  "男子走出加州图斯汀庇护办公室后被ICE逮捕",
  "美国国会推翻特朗普的否决，要求公开更多爱泼斯坦案档案",
  "三份庇护申请写得太像，美国法官重审后拒绝王先生的申请",
  "夫妻证词相互矛盾，林家四口在美国申请庇护被拒",
  "美国法官叫停遣返，六个孩子的母亲仍被关在拘留中心"
];

test('超过22字的标题必须能用一个逗号读完', () => {
  assert.ok(standard.titleStyleErrors('上海清退非合规网约车引发司机挑单和乘客打车难').some(e => /逗号/.test(e)));
  assert.deepEqual(standard.titleStyleErrors('上海清退无证网约车，司机称乘客更难打到车'), []);
  const repaired=standard.forceReadableTitle('上海清退非合规网约车引发司机挑单和乘客打车难');
  assert.deepEqual(standard.titleStyleErrors(repaired), [], repaired);
});
test('帖子和清单不是新闻标题', () => {
  for (const title of ['帖子发布中国男生婚恋负向排除13条清单防止婚姻破产','网帖称多地出现新情况']) {
    assert.ok(standard.titleStyleErrors(title).some(e => /帖子或清单/.test(e)), title);
  }
});

test('六组真实标题经后台、滚动两条线和发布检查得到一致结果', () => {
  for (const title of dense) {
    assert.ok(standard.generatedTitleErrors(title, title).length, title);
    assert.throws(() => standard.assertPublishTitle(title), /标题/);
    for (const hot of [true,false]) {
      assert.throws(() => validate({title,level:2,en:'News',summary:'摘要',body:'正文'},hot), /标题/);
    }
  }
  for (const title of [...clear, '市政府拨款1,200,000美元修建学校','纽约州公布调查结果，报告说明学校如何处理入学投诉']) {
    assert.deepEqual(standard.titleStyleErrors(title), [], title);
    assert.equal(standard.assertPublishTitle(title),true);
  }
});

test('后台遇到难读标题会重拟，第二次仍不合格就停止', async t => {
  const requests = mockAI(t,[{...options,title_1:dense[0]},{...options,title_2:dense[5]}]);
  await assert.rejects(suggestTitles({content:body}),/三个合格/);
  assert.equal(requests.length,2);
  for (const request of requests) assert.match(request.instructions,/谁做了什么、结果怎样/);
});
