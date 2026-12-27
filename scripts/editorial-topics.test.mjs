import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {editorialTopics, politicalSections, isUsLeadership, isChinaPolitical} from '../netlify/shared/editorial-topics.mjs';
import collection from '../netlify/edge-functions/xi-topic.ts';
const context = {next: async () => new Response('pass')};

test('political topics add membership without moving or duplicating article identity', () => {
  const row = {id:'a',slug:'old-slug',category_name:'中国热门头条',title:'习近平会见代表团'};
  const before = JSON.stringify(row);
  assert.deepEqual(editorialTopics(row), ['xi']);
  assert.deepEqual(politicalSections(row), ['中国热门头条','习近平专题']);
  assert.deepEqual(editorialTopics({title:'胖东来员工工资调整'}), []);
  assert.deepEqual(editorialTopics({title:'库恩斯守住特拉华州民主党席位',summary:'在党内初选中击败挑战者'}), []);
  assert.deepEqual(editorialTopics({title:'奥巴马点名AI布局2028',summary:'党内讨论候选人政策方案'}), []);
  assert.deepEqual(editorialTopics({title:'省委书记履新'}), []);
  assert.deepEqual(editorialTopics({title:'李强会见来访代表团'}), []);
  assert.deepEqual(editorialTopics({title:'吉林省委常委邱江接受审查调查'}), ['china-politics']);
  assert.equal(JSON.stringify(row), before);
});
test('homepage combines enforcement, separates politics, and preserves original article links', () => {
  const source = fs.readFileSync(new URL('../articles-home.js', import.meta.url),'utf8').replace(/loadHome\(\);\s*$/, '');
  const sandbox = {window:{}, Date, URLSearchParams, console};
  vm.runInNewContext(source, sandbox);
  const now = new Date().toISOString();
  const rows = [
    {id:'p',slug:'party',title:'省委书记履新',category:'热门头条',editorial_topics:['china-politics']},
    {id:'c',slug:'case',title:'纽约警方案件进展',category:'美国警情'},
    {id:'i',slug:'detention',title:'ICE拘留案件',category:'ICE执法动态',topic_key:'ice'}
  ].map(row => ({...row,published_at:now}));
  const politics = sandbox.window.renderCategorySection('中国政治', rows);
  assert.match(politics, /中国政治/);
  assert.match(politics, /href="\/hot-headlines\/party"/);
  assert.doesNotMatch(politics, /纽约警方案件|ICE拘留案件/);
  const enforcement = sandbox.window.renderCategorySection('ICE执法动态', rows);
  assert.match(enforcement, /ICE执法与警情/);
  assert.match(enforcement, /href="\/us-crime\/case"/);
  assert.match(enforcement, /href="\/ice\/detention"/);
  assert.doesNotMatch(enforcement, /省委书记履新/);
});
test('collection filters retain privacy constraints, canonical pagination and original URLs', async t => {
  const previous = globalThis.Netlify;
  globalThis.Netlify = {env:{get:key=>key==='SUPABASE_URL'?'https://data.test':'test-key'}};
  t.after(()=>{globalThis.Netlify=previous;});
  let fetched;
  t.mock.method(globalThis,'fetch',async input=>{
    fetched = new URL(input);
    assert.equal(fetched.searchParams.get('status'),'eq.published');
    assert.equal(fetched.searchParams.get('visibility'),'eq.public');
    return Response.json(Array.from({length:21},(_,i)=>({id:String(i),slug:'existing',title:'吉林省委常委邱江接受审查调查',category_name:'中国热门头条',published_at:'2026-09-15'}))); 
  });
  let response = await collection(new Request('https://trrb.net/china-politics?view=investigation&page=2'),context);
  let html = await response.text();
  assert.equal(response.status,200);
  assert.match(fetched.searchParams.get('or'),/省委书记/);
  assert.match(fetched.searchParams.get('and'),/^\(or\(.*被查.*\)\)$/);
  assert.equal(fetched.searchParams.get('offset'),'0');
  assert.match(html,/rel="canonical" href="https:\/\/trrb.net\/china-politics\?view=investigation&amp;page=2"/);
  assert.match(html,/href="\/hot-headlines\/existing"/);
  await collection(new Request('https://trrb.net/iceandpolice?view=crime'),context);
  assert.match(fetched.searchParams.get('or'), /category_name.eq.美国警情/);
  assert.match(fetched.searchParams.get('or'), /primary_section.eq.us-crime/);
  assert.match(fetched.searchParams.get('or'), /topic_key.neq.ice/);
  await collection(new Request('https://trrb.net/iceandpolice?view=ice'),context);
  assert.doesNotMatch(fetched.searchParams.get('or'),/美国警情/);
  response = await collection(new Request('https://trrb.net/iceandpolice?view=bad'),context);
  assert.equal(response.status,404);
});


test('explicit China politics classification excludes biographies without inferred event tags', () => {
 const row = {id:'biography',category_name:'中国政治',title:'你好，我叫刘延东',summary:'以第一人称传记形式回望刘延东的共青团、统战、全国政协与国务院经历'};
 const before = JSON.stringify(row);
 assert.deepEqual(editorialTopics(row), []);
 assert.equal(JSON.stringify(row), before);
 assert.deepEqual(editorialTopics({...row,category_name:'文化'}), []);
});

test('local issues cannot become leadership news via a passing reference', () => {
  for(const title of ['长沙黑石村安置房面积缩水 村民集体维权促纪委介入调查','江西南昌推动“打造六城”战略 激发城市持续活力','中国11月消费品零售额增长0.5%']){
    assert.deepEqual(editorialTopics({title,category_name:'中国热门头条',summary:'省委书记在会议上要求调查'}),[]);
  }
  assert.deepEqual(editorialTopics({title:'长沙市委召开市民代表会议',summary:'省委书记出席会议'}),[]);
  assert.deepEqual(editorialTopics({title:'省委书记因安置房项目受贿被查'}),['china-politics']);
  assert.deepEqual(editorialTopics({title:'中央纪委通报张迎春湖南安全失责，被党内警告处分',summary:'现任新疆自治区党委副书记张迎春被给予党内警告处分'}),['china-politics']);
  assert.deepEqual(editorialTopics({title:'河南王铁因严重违法被取消待遇，涉嫌犯罪移送检察机关审查起诉',summary:'王铁曾任河南省副省长，因严重违法被取消退休待遇，涉嫌受贿罪被移送检察机关审查起诉'}),['china-politics']);
  assert.deepEqual(editorialTopics({title:'网传上海副市长张小宏与一网名账号私下交往',summary:'网络上传出上海副市长张小宏私下聚餐'}),[]);
  assert.deepEqual(editorialTopics({title:'南卫股份实际控制人李平被检察机关批准逮捕',summary:'李平因涉嫌内幕交易被检察机关批准逮捕'}),[]);
  assert.equal(isChinaPolitical({title:'安徽省政协原副主席姚玉舟被开除党籍'}), true);
  assert.equal(isChinaPolitical({title:'重庆市原市长黄奇帆接受审查调查'}), true);
  assert.equal(isChinaPolitical({title:'国家文物局原副局长胡冰接受审查调查'}), true);
  assert.equal(isChinaPolitical({title:'民航局原纪检组长梁潮平被开除党籍', summary:'中国民航局原党组成员、纪检组组长梁潮平被开除党籍，是中管干部'}), true);
  assert.equal(isChinaPolitical({title:'滨州中院判处河北省委原副主席姜德果无期徒刑'}), true);
  assert.equal(isChinaPolitical({title:'四平市委组织部长郑一明被查，主动交代问题引关注'}), false);
  assert.equal(isChinaPolitical({title:'刘洪建突传被查，云南同日仍公布随省委书记调研行程'}), false);
  assert.equal(isChinaPolitical({title:'华侨城原董事长段先念被开除党籍'}), false);
  assert.equal(isChinaPolitical({title:'农发行原委员杜晓力被双开，涉嫌受贿违法放贷'}), false);
});

test('美国时政保留总统、副总统、国务卿、联邦最高法院、州长、白宫幕僚长和内阁部长', () => {
  for (const title of ['特朗普签署公告，明年起美国无烟煤进口关税提升至100%','川普把17名共和党叛徒写上墓碑','明尼苏达州长当选人任命莫里森','美国务院发布鲁比奥讲话称霍尔木兹海峡通航恢复八成','最高法院驳回一项上诉','联邦最高法院维持下级法院判决','大法官就出生公民权发表意见','白宫幕僚长米勒派手下接触民主党','司法部长邦迪公布执法重点','美国财政部长贝森特谈关税','国防部长下令调整驻外兵力','国土安全部部长宣布边境措施','内阁部长出席白宫会议']) {
    assert.equal(isUsLeadership({title}), true, title);
  }
  for (const title of ['尼日利亚总统下令关闭部分与尼日尔边境口岸','美国财政部启动吹哨人奖金支付机制','众议院通过两党法案提升NOAA天气预警能力','科罗拉多众议员鲍伯特辞职','新奥尔良29岁中国研究生下载涉儿童色情视频，被判10年4个月','梅拉尼娅要求马西为爱泼斯坦档案言论道歉','霍楚尔公开支持奥卡西奥竞选联邦参议员','纽森拟将548人死刑改为终身监禁，加州最高法院初步表态尚缺一票','特朗普称梁杰财家属将出席葬礼，网传总统付费、设宴及到场均未获证实','中国财政部部长接受审查调查','教育部部长就课程标准答记者问']) {
    assert.equal(isUsLeadership({title}), false, title);
  }
});
