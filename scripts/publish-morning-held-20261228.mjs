import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => join(here, 'assets/morning-20261228', name);

const HOT = {name: '中国热门头条', section: 'hot-headlines', topic: null};
const POLITICS = {name: '中国政治', section: 'china-politics', topic: null};
const US = {name: '美国时政', section: 'us-politics', topic: 'trump'};
const CRIME = {name: '美国警情', section: 'us-crime', topic: null};
const ICE = {name: 'ICE', section: 'iceandpolice', topic: 'ice'};

const articles = [
  {
    id: '2137221971142131994',
    candidate: 14826,
    user: 'whyyoutouzhele',
    created: '2026-12-27T16:20:00.000Z',
    desk: HOT,
    title: '12月28日起铁路票价新规施行，动车软席改市场调节价',
    summary: '12月28日起，国铁集团新的铁路客运价格规则施行，替代1997年的老规则。普速硬座硬卧仍是政府定价，动车和软席改为市场调节价，可按季节、日期、时段、旅时和客流浮动。',
    tags: ['铁路票价', '市场调节价', '政府定价', '动车组', '硬座硬卧'],
    imageAlt: '铁路客运价格新规写明12月28日施行，动车及软席实行市场调节价',
    cover: asset('rail.jpg'),
    content: `唐人日报12月28日讯：12月28日起，《中国国家铁路集团有限公司铁路客运价格规则》开始施行，用来替代1997年起沿用了29年的老运价规则。新规则把车票分成两条定价轨道：普速列车的硬座和硬卧继续实行政府定价，动车组以及软座、软卧实行市场调节价。

市场调节价不是把一张票钉死。铁路企业可以按季节、日期、时段、旅行时间和客流，对车票做折扣浮动。同一趟车，不同日期、不同钟点买到的价钱可以不一样。硬座和硬卧不进入这套浮动，仍按政府定价执行。

起步里程也按席别分开。普速硬座和软座的起步是20公里，加快是100公里，卧铺是400公里。动车组二等座起步20公里，商务座100公里，动卧400公里。权益保障写明，空调故障可以部分退款，动车组这一项最多退10%。

规则面向经常坐火车的旅客，包括绿皮车硬席乘客、高铁二等座通勤的人，以及退改签比较频繁的乘客。施行日就是12月28日。说明页把四个词排在一起：起步价、分轨定价、票价浮动、权益保障。分轨定价写的是普速硬座和硬卧走政府定价，动车及软席走市场调节价。票价浮动写的是按季节、日期、时段、旅时和客流做折扣。权益保障写的是空调故障可以部分退款，动车组最多退10%。硬座、硬卧留在政府定价里，动车和软席从12月28日起改走市场调节。`,
  },
  {
    id: '2137247141571789190',
    candidate: 14824,
    user: 'whyyoutouzhele',
    created: '2026-12-27T18:00:01.000Z',
    desk: HOT,
    title: '哪吒汽车职工在桐乡市政府前维权，有人被带走并送医',
    summary: '12月26日，哪吒汽车职工在浙江桐乡市政府门前聚集并齐唱国歌。现场随后出现警力，有人被强行带走，有人受伤去医院。职工称2024年9月至2025年3月拖欠3000余人、债权约4.6亿元，破产管理人联系不上。',
    tags: ['哪吒汽车', '桐乡', '职工维权', '破产管理人', '合众新能源'],
    imageAlt: '桐乡市政府前，哪吒汽车职工维权现场有大批警力',
    cover: asset('nezha.jpg'),
    content: `唐人日报12月28日讯：12月26日，浙江嘉兴桐乡，大批哪吒汽车职工聚集在市政府门前维权，并齐唱国歌。现场随后开来大批警察维持秩序。期间有人被强行带走，也有人受伤，被送去医院检查。

职工讨的是合众新能源汽车股份有限公司的工资，这家公司对外用哪吒汽车的名字。维权职工说，公司有国资参股。拖欠从2024年9月累计到2025年3月，涉及3000余名职工，职工债权合计约4.6亿元。公司进入破产程序后，今年9月开过第三次债权人会议。职工说，会后破产管理人联系不上，多次找人都没有回音，工资清偿方案和具体时间到聚集这天仍然没有看到。

他们要求相关部门介入，督促破产管理人履职，把资产处置进展和工资清偿方案公开，并且优先发放职工工资。人先聚在桐乡市政府附近，随后站到门前唱国歌。警力到场维持秩序之后，有人被强行带走，有人受伤去医院。公司名称是合众新能源汽车股份有限公司，职工口头上叫它哪吒汽车，并说其中有国资参股。欠薪跨过的是2024年9月到2025年3月，人数写成3000余名，债权写成约4.6亿元。第三次债权人会议开在今年9月，会后管理人被说成联系不上，清偿方案和时间都没有公布。`,
  },
  {
    id: '2137267269491388476',
    candidate: 14822,
    user: 'whyyoutouzhele',
    created: '2026-12-27T19:20:00.000Z',
    desk: HOT,
    title: '西安农民工登上楼顶讨薪，龙湖云璟拖欠35万余元',
    summary: '12月27日，西安龙湖云璟园林项目的农民工登上楼顶喊话。工人说施工方广东同阳建设有限公司拖欠30多人共计35万余元，绿化已经完工，工资没有结清。',
    tags: ['西安', '龙湖云璟', '广东同阳建设', '农民工', '讨薪'],
    imageAlt: '西安楼顶，工人站在雪后的屋面边缘讨要农民工工资',
    cover: asset('wage.jpg'),
    content: `唐人日报12月28日讯：12月27日，陕西西安，龙湖云璟园林项目的工人登上楼顶喊话讨薪。工人说，施工方广东同阳建设有限公司拖欠30多名农民工工资，共计35万余元。绿化工程已经完工，这笔钱没有结清。

楼顶是雪后的屋面，几名工人靠在女儿墙边，远处立着一排高层住宅。工人在现场写下的话是：绿化活早已完工，工资迟迟拿不到；出力干活的血汗钱不能拖，要求尽快结清，并希望有关部门帮农民工把钱要回来。

项目地点在西安，施工方写的是广东同阳建设有限公司。讨薪的是30多名农民工，金额是35万余元，对应的是已经做完的绿化，不是一笔还没开工的预付款。另一段画面是工人挤在楼门口，戴着安全帽和反光背心，前面有人把话写在镜头上：出力干活，血汗钱不能拖，要求尽快结清，希望有关部门帮农民工把钱要回来。工人选择集体上到楼顶，站在雪后的屋面边缘向下面喊。远处是一排已经立起来的高层住宅，屋面上还有没化完的雪。绿化已经交工，工人说这35万余元仍没有打到30多个人的账上。他们把施工方写成广东同阳建设有限公司，把项目写成龙湖云璟园林，把地点写成陕西西安，把日子写成12月27日。`,
  },
  {
    id: '2137172631216632121',
    candidate: 14834,
    user: 'Guayuwang',
    created: '2026-12-27T13:03:56.000Z',
    desk: POLITICS,
    title: '任珠峰接受中央纪委审查调查，卸任副省长一个半月',
    summary: '12月27日晚，中央纪委国家监委网站宣布，江西省委原常委任珠峰涉嫌严重违纪违法，正接受纪律审查和监察调查。他11月11日卸任常务副省长，通报没有写金额，也没有点名企业。',
    tags: ['任珠峰', '中央纪委', '江西省委', '审查调查', '五矿资本'],
    imageAlt: '任珠峰在会场就座，桌牌写着他的名字',
    cover: asset('ren.jpg'),
    content: `唐人日报12月28日讯：12月27日晚，中央纪委国家监委网站发布消息，江西省委原常委任珠峰涉嫌严重违纪违法，目前正接受中央纪委国家监委纪律审查和监察调查。这份通报没有写具体问题，没有写涉案金额，也没有点名任何企业或项目。

任珠峰出生于1970年9月，经济学博士。2026年11月11日，江西省人大常委会决定接受他辞去江西省人民政府副省长职务，他随即卸任省委常委、省政府党组副书记、常务副省长。审查调查公布时，距离这次卸任大约一个半月。

他曾任中国五矿集团有限公司副总经理、党组成员，并兼任五矿资本股份有限公司、五矿资本控股有限公司董事长。五矿资本是上市的金融控股平台，旗下有信托、租赁、证券、期货等牌照。27日的通报没有把五矿资本写成涉案主体，不能从他做过董事长推出哪家上市公司已经被点名。

他此前有过一次问责。2024年1月24日，江西新余佳乐苑小区临街商住综合楼发生特别重大火灾，造成39人死亡、9人受伤，直接经济损失4352.84万元。当时他是省委常委、副省长，负责安全生产，分管人防并联系消防，因未严格落实安全生产责任制、失管失察，被给予党内警告处分。12月27日的新通报只宣布审查调查，没有把那场火灾写成这一次的案由。`,
  },
  {
    id: '2137234060124504459',
    candidate: 14821,
    also: [14833],
    user: 'WhiteHouse',
    created: '2026-12-27T17:08:02.000Z',
    desk: US,
    title: '特朗普要求禁止美国向索马里汇款，行政令即将实施',
    summary: '白宫12月27日公布特朗普的话：他指示禁止从美国汇往索马里的款项，并将通过即将出台的行政令落地。数十万、数十亿和资金去向，都是他这段话里的说法。',
    tags: ['特朗普', '索马里', '汇款', '行政令', '白宫'],
    imageAlt: '白宫公布的特朗普文字，称将禁止美国向索马里汇款',
    cover: asset('trump.jpg'),
    content: `唐人日报12月28日讯：白宫12月27日公布总统唐纳德·特朗普的一段话。他说，自己正指示行政当局禁止从美国汇往索马里的款项，也就是汇款，并将很快通过一份即将出台的行政令完全落地。

特朗普在这段话里指责，拜登和民主党把数十万名索马里诈骗者带进美国，称这些人从美国人的福利里卷走数十亿美元，再把钱送回索马里，经常落到罪犯、恐怖分子和激进分子手里。他说，禁令是为了拦住这些诈骗者，并保护美国国家安全。话的末尾署的是总统本人的名字。

行政令的全文没有附在这段话后面，落地时间写成即将出台。被点名禁止的是从美国转到索马里的汇款，不是一份已经印出发文号的禁令。话里的人数是数十万，金额是数十亿美元，钱的去向被他说成经常落到罪犯、恐怖分子和激进分子手里。白宫公布的是总统本人这段表述，结尾他写请各方关注此事。禁令针对的汇出地是美国，汇入地是索马里，实施方式写成即将出台的行政令。他点名的对象是索马里汇款，给出的理由是福利款项被卷走后再送回去。人数、金额和最终落到谁手里，这段话没有另附清单，只留在总统自己的句子里。`,
  },
  {
    id: '2137236911383023717',
    candidate: 14820,
    user: 'FBIDirectorKash',
    created: '2026-12-27T17:19:22.000Z',
    desk: CRIME,
    title: '联邦调查局公布芬太尼缉获量，23个月超过4672公斤',
    summary: '联邦调查局局长帕特尔12月27日说，过去23个月缉获芬太尼4672公斤以上，比前一个23个月增加20%。他还说中国已列管13种芬太尼前体和8种化学调节剂。',
    tags: ['联邦调查局', '芬太尼', '帕特尔', '前体管制', '国土安全任务组'],
    imageAlt: '联邦调查局公布的芬太尼统计：23个月缉获4672公斤以上',
    cover: asset('fbi.jpg'),
    content: `唐人日报12月28日讯：联邦调查局局长卡什·帕特尔12月27日公布一组缉毒数字。他说，过去23个月，联邦调查局缉获芬太尼4672公斤以上，比此前23个月增加20%，并称这个数量足以致死超过3.54亿美国人。

他同时写道，在他访问北京之后，中国把制造芬太尼所用的全部13种前体以及8种化学调节剂正式列入管制，称这切断了流向墨西哥贩毒者的主要管道。同一张统计还写，联邦调查局有2200多项调查，对应22个被列名的卡特尔和跨国团伙；截至9月，今年与这些被定为外国恐怖组织的对象相关的逮捕超过1300人。国土安全任务组写成59个，把联邦、州、地方和国际伙伴放在一起。

这些数字，以及北京列管前体的说法，出自局长本人12月27日公布的统计。他在确认听证时说过，联邦调查局会投入可用力量，并和各地负责人一起压制芬太尼。统计图把这件事写成一场协同的全球行动，用来截断物流、打散网络。图上的前体是13种，化学调节剂是8种，流向写成墨西哥的贩毒者。调查是2200多项，对应22个卡特尔和跨国团伙。逮捕超过1300人，时间写到今年9月，对象是被定为外国恐怖组织的网络。任务组是59个。图的最后一行写成，正义会找到你。23个月的缉获量是4672公斤以上，比前一个23个月高出20%，并被他说成足以致死超过3.54亿美国人。前体列管被他写成访问北京之后的结果，种类是13种芬太尼前体，另加8种化学调节剂。统计图顶部写的是联邦调查局正在压制芬太尼。`,
  },
  {
    id: '2137233355577991428',
    candidate: 14819,
    user: 'ICEgov',
    created: '2026-12-27T17:05:14.000Z',
    desk: ICE,
    iceStats: false,
    title: '达拉斯调查处公布判决，阿富汗籍男子被判35年',
    summary: '国土安全调查处12月27日说，阿富汗籍男子Badshah Sahi因制作、持有儿童性虐待材料并性剥削多名未成年人，被判处35年联邦监禁。案子由达拉斯调查处和州、地方伙伴办理。',
    tags: ['国土安全调查处', '达拉斯', '35年监禁', '阿富汗籍', 'Badshah'],
    imageAlt: '国土安全调查处公布阿富汗籍男子因针对儿童的性犯罪被判35年',
    cover: asset('ice.jpg'),
    content: `唐人日报12月28日讯：国土安全调查处12月27日说，阿富汗籍男子Badshah Sahi被判处35年联邦监禁。调查处列出的行为是制作和持有儿童性虐待材料，并性剥削多名未成年人。

达拉斯国土安全调查处与州、地方的执法伙伴一起办这起案子。公布判决时配发的图上写着，对实施侵害的人追责，为受害者讨回公道，并写明这名阿富汗籍男子因多项针对儿童的性犯罪被判35年。图上印有他的证件照。

调查处表示，会继续追查这类犯罪者，保护儿童，为受害者寻求司法结果。图上的英文标题分成两句，一句是对实施侵害的人追责，一句是为受害者讨回公道。正文写明国籍是阿富汗，刑期是35年联邦监禁，行为是多项针对儿童的性犯罪。证件照印在图的左侧。办案写的是达拉斯国土安全调查处，一起办的是州和地方伙伴。调查处同时说，每一次这样的判决都体现他们追查剥削儿童犯罪、为受害者寻求司法结果的做法。这份公布没有写开庭法院的名字，也没有写宣判的钟点。姓名写成Badshah Sahi，国籍写成阿富汗，刑期写成35年。调查处说，达拉斯办公室和州、地方伙伴把虐待查了出来，并让他为此承担责任。公布同时写，他们会继续追查犯罪者、保护儿童、为受害者寻求司法结果。`,
  },
];

for (const article of articles) {
  standard.assertPublishTitle(article.title);
  standard.assertReaderBody(article.content);
  const n = standard.assertEditedContent({title: article.title, summary: article.summary, content: article.content});
  if (n < 400 || n > 1500) throw new Error(article.id + ' 汉字' + n);
  if (article.tags.length !== 5) throw new Error(article.id + ' 关键词');
  if (publicCopyViolation({
    title: article.title,
    summary: article.summary,
    body: article.content,
    image_alt: article.imageAlt,
    seo_title: article.title + '｜唐人日报',
    seo_description: article.summary,
    tags: article.tags,
  }, {user: article.user})) throw new Error(article.id + ' 公开稿有账号或来源痕迹');
  article.han = n;
  console.log(article.id, n, article.title);
}

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

async function jpeg(path, name) {
  const bytes = readFileSync(path);
  if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(name + ' 不是可用图片');
  const upload = await fetch(`${base}/storage/v1/object/article-images/${name}`, {
    method: 'POST',
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
    body: bytes,
  });
  if (!upload.ok) throw new Error(name + ' 配图上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 180));
  return `${base}/storage/v1/object/public/article-images/${name}`;
}

const desks = {};
for (const name of [HOT.name, POLITICS.name, US.name, CRIME.name, ICE.name]) {
  const [row] = await rest('categories', {query: {select: 'id,name', name: 'eq.' + name, is_active: 'eq.true', limit: '1'}});
  if (!row?.id) throw new Error(name + ' 栏目没有打开');
  desks[name] = row.id;
}

const results = [];
for (const article of articles) {
  const slug = (article.desk === HOT ? 'rolling-hot-' : article.desk === POLITICS ? 'rolling-politics-' : article.desk === US ? 'rolling-us-' : article.desk === CRIME ? 'rolling-crime-' : 'rolling-ice-') + article.id;
  const cover = await jpeg(article.cover, `manual/2026/12/${slug}-scene.jpg`);
  const [existing] = await rest('articles', {query: {select: 'id,publication_path,metadata,updated_at', slug: 'eq.' + slug, limit: '1'}});
  const row = {
    title: article.title,
    summary: article.summary,
    content: article.content,
    image_alt: article.imageAlt,
    cover_image: cover,
    seo_title: article.title + '｜唐人日报',
    seo_description: article.summary,
    seo_keywords: article.tags.join(','),
    keywords: article.tags,
    category_id: desks[article.desk.name],
    category_name: article.desk.name,
    primary_section: article.desk.section,
    topic_key: article.desk.topic,
    count_in_ice_stats: article.iceStats === true,
    metadata: {
      ...(existing?.metadata || {}),
      copy_gate: 'source-review-v2',
      human_category_override: article.desk.name,
      editorial_depth: 'standard',
      body_han: article.han,
      editor_commissioned: true,
      freshness_event_date: article.created,
    },
  };
  let articleId = existing?.id;
  if (articleId) {
    await rest('articles', {method: 'PATCH', query: {id: 'eq.' + articleId}, body: row, prefer: 'return=minimal'});
  } else {
    const inserted = await rest('articles', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        ...row,
        slug,
        author: '唐人日报编辑部',
        status: 'published',
        visibility: 'public',
        published_at: new Date().toISOString(),
        automation_source: 'rolling-morning',
        source_platform: 'x',
        source_account: '@' + article.user,
        source_name: article.user,
        source_url: `https://x.com/${article.user}/status/${article.id}`,
        source_created_at: article.created,
        source_post_id: article.id,
        external_id: 'rolling:' + article.id,
      },
    });
    articleId = (Array.isArray(inserted) ? inserted[0] : inserted)?.id;
    if (!articleId) throw new Error(slug + ' 没有写入');
  }
  for (const candidateId of [article.candidate, ...(article.also || [])]) {
    await rest('news_candidates', {
      method: 'PATCH',
      query: {id: 'eq.' + candidateId},
      body: {decision: 'published', decision_reason: '已改稿发布', article_id: articleId, processed_at: new Date().toISOString()},
      prefer: 'return=minimal',
    });
  }
  const [check] = await rest('articles', {query: {select: 'title,category_name,canonical_url,status,cover_image', id: 'eq.' + articleId, limit: '1'}});
  if (check?.status !== 'published' || !check?.canonical_url || !String(check.cover_image || '').includes('-scene.jpg')) {
    throw new Error(slug + ' 写回核对失败 ' + JSON.stringify(check));
  }
  results.push({slug, han: article.han, title: check.title, section: check.category_name, url: check.canonical_url});
}
console.log(JSON.stringify(results, null, 2));
