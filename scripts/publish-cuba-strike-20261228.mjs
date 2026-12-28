import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));

const US = {id: 'f20b9d85-f61a-4024-99fd-607e90481051', name: '美国时政', section: 'us-politics', topic: 'trump'};

const article = {
  id: '2137504113541661178',
  user: 'sunny230713',
  created: '2026-12-28T11:01:08.000Z',
  desk: US,
  title: '美国空袭哈瓦那军港，特朗普称进攻性武器已摧毁',
  summary: '12月28日凌晨，美军F-35向哈瓦那港卡萨布兰卡船厂投下32枚精确制导炸弹，打中4座仓库。特朗普称进攻性无人机和导弹设施已被摧毁，古巴称一人受伤、军队没有还击。',
  tags: ['哈瓦那', '精确打击', '特朗普', '卢比奥', '美国驻华大使馆'],
  imageAlt: '哈瓦那港船厂被炸后，古巴军人和警察在废墟中查看',
  cover: join(here, 'assets/cuba-20261228/havana-scene.jpg'),
  content: `唐人日报12月28日讯：美国东部时间12月28日凌晨2时08分，总统特朗普发文宣布，美国军方和美国南方司令部已按他的指示对古巴实施精确打击，要除掉他所说规模很大的进攻性无人机和导弹计划。他写道，哈瓦那港的军事设施和海军船厂已被摧毁，古巴政权一直在那里制造、组装和测试攻击无人机，既有能飞的，也有水陆两用的，这些武器可以威胁美国本土、舰船、航道和飞机。路透社称打击在古巴当地时间凌晨3时开始。西班牙《国家报》报道，F-35战斗机向哈瓦那港卡萨布兰卡一侧的船厂投下32枚精确制导炸弹，打中4座仓库，没有地面部队参加，南方司令部司令弗朗西斯·多诺万负责这场行动。国防部长皮特·赫格塞斯确认，打击由南方司令部指挥、由F-35完成，打掉的是他称为进攻性武器的空中和海上攻击无人机，古巴军方若报复将遭遇压倒性武力。

卡萨布兰卡在哈瓦那湾人口较少的一侧，古巴海军的船厂和干船坞都在这里，《国家报》称被打的仓库据信存放空中和水下无人机。特朗普在声明里配发了仓库内部的照片，工作台上是橙色涂装和浅色木壳的无人机机体、机翼、线束、零件和工具，地面是绿色的，墙上有百叶窗和空调。炸弹落下之后，这些照片被当作目标还完整时的记录公开，实物按白宫的说法已经不在。法新社记者在哈瓦那听到6次爆炸，烟从海军基地的仓库方向升起。路透社和美联社发出的画面里，古巴军人和警察站在塌下的楼板、钢筋和成卷缆线中间查看，墙体上有弹孔。公开的室内照片里，有的无人机还放在电子秤上，读数停在6.834，机翼用线束连着，机头是金属的；另一张是浅色机体和灰色飞翼并排摆在长桌上，旁边有螺丝刀和仪器箱。特朗普对媒体补充说，岛上那些武器现在已经从世界上抹掉，其中有不少大型鱼雷，每一枚炸弹都打中了目标。赫格塞斯把打击对象写成古巴一直在秘密采购、组装、存放和测试的攻击无人机，并说美国不能容忍这类武器留在能够够到本土的距离上。

古巴军方没有还击。福克斯新闻首席外事记者特雷·英斯特转述他与总统的通话：32枚精确制导炸弹从美军战斗机投下，打的是武器制造点，古巴军队没有实施报复。另一名美国官员对福克斯记者珍妮弗·格里芬说，战机没有进入古巴领空，使用的是常规武器，4座仓库被摧毁。特朗普本人另外对媒体说，飞机从岛上空飞过。白宫给国会的通知和给哈瓦那的通话不是一回事，八人小组接到的是国内通报，和古方那一通是打击前的联系。五角大楼没有公布32枚炸弹的型号。《国家报》只解释，精确制导炸弹是能在下落中修正弹道的弹药，可能是加装制导套件的常规航弹，也可能是张开弹翼滑翔的小直径炸弹，具体是哪一种没有官方确认。

打击之前，美方与古巴当局通过话。特朗普对《华尔街日报》说，眼下并不寻求马上再打一轮，原话是我们不是在找这个。他同时把后手写进声明：古巴若对美国采取进攻行动，将遭到猛烈得多的打击，火力已经备好，原文是我们已经锁定、随时可以动手，古巴不能继续制造和囤积这些武器而不承担后果。国会两党领袖和两院情报委员会负责人组成的八人小组，在总统下令前数分钟得到通知；《国家报》同时写到另一种情况，部分议员并没有拿到惯常那种事先简报，行动已经开始才接到电话。

下令那一夜人在佛罗里达的海湖庄园。路透社称，国务卿马尔科·卢比奥、国防部长赫格塞斯和参谋长联席会议主席丹·凯恩与总统一起看着行动，庄园距哈瓦那不到300英里。《国家报》列出的在场官员还有中央情报局局长约翰·拉特克利夫、国家情报总监杰伊·克莱顿和白宫幕僚长斯蒂芬·米勒。卢比奥的父母从古巴移民美国。打击之后他公开写道，今晚总统下令，对古巴政权发展出来的危险无人机项目进行了有针对性而且成功的打击，这个项目威胁美国国家安全；古巴人民应当得到自由、繁荣与和平，而不是过去68年带给他们压迫和贫穷的那套失败制度。福克斯新闻称，卢比奥当时正在和古巴领导人通话，想把局面稳住，通话对象没有公布。

哈瓦那先发出来的不是长声明，是一句用了几十年的口号。古巴副外长卡洛斯·费尔南德斯·德科西奥公开写下“祖国或死亡，我们必胜”。朝鲜日报和印度报业托拉斯都把这句记成岛上高级官员对这场打击最早的公开回应之一，口号从1959年革命沿用至今。古巴外交部的正式表述是，美国对古巴的攻击是没有正当理由的侵略，明显违反国际法和《联合国宪章》。外长布鲁诺·罗德里格斯在特朗普发文之前几个小时还说过，古巴仍致力于同包括美国在内的国家保持和平关系，但会行使抵御外部侵略的正当权利。爆炸把卡萨布兰卡一带的居民吵醒时，古巴国家电视台一度没有出声。总统米格尔·迪亚斯-卡内尔随后把这场攻击称为有限、但完全没有正当理由，并说武装力量准备击退任何侵略，这次没有还手，是为了不给军事升级提供借口。罗德里格斯接着说明，打击落在人口稠密地区和一个国际港口，按目前的报告有一人受伤，数支消防队已经扑灭因此燃起的有限火情。

同一天早上，这份总统声明的简体中文出现在美国驻华大使馆微信公众号，时间是12月28日4时05分，题目写着美国总统声明。使馆发出的文字是：根据我的指示，美国军方和美国南方司令部已对古巴实施精准打击，以摧毁其规模庞大的进攻性无人机和导弹计划。古巴官员不应将资金耗费在武器上，而应致力于帮助他们伟大的人民。自1959年1月1日以来的68年间，古巴人民遭受酷刑、关押、杀害、饿死。世界上鲜有国家的人民经历过他们被迫承受的苦难。下一句被单独标出：这个政权过去是、现在依然是一个残暴的独裁政权，不应允许它继续存在。署名美国总统唐纳德·J·特朗普。中文和英文声明是同一段，不是另写的版本，英文里对应的就是那个政权过去是、现在仍是残暴独裁，不应允许它继续存在，以及从1959年1月1日算起的68年。

公众号在声明下面写了评论怎么显示。使馆请读者注意，微信的自动精选留言可能把评论自动公开；如果评论没有显示，并非美国大使馆的行为。它写自己欢迎不同立场，并且不会过滤筛选评论。紧接着的一句是：尽管使馆致力于提供真正开放的讨论平台，外部审查者仍在审查和过滤该公众号的留言，决定哪些评论可以被看见。再下面才是微信平台自行处理它认为违反公众平台服务协议的评论，并附上美国国务院和美国使领馆社交媒体使用条款的中文链接。声明进了中文页面，评论能不能留在页面上，使馆写成不是自己删的。

往前数，莫斯科和北京都说过不要动武，华盛顿没有发一份照会去逐条回答那些句子。12月23日，俄罗斯副外长谢尔盖·里亚布科夫警告华盛顿不要再有进一步的轻率行动，并把古巴周边局势称为非常令人警惕，《新闻周刊》引的是这句。12月25日15时28分，新华社电，外交部发言人郭嘉昆在例行记者会上说，在国际关系中使用武力或以武力相威胁，严重违反联合国宪章，严重危及世界和地区和平与安全，中方坚决反对。他说事态已经引起国际社会普遍关注和担忧，不少国家明确反对针对古巴的武力威胁；美国国内也有观点认为，对古巴滥用武力将给美国自身带来难以预料的后果。他要求美方正视这些呼声，立即停止对古巴的武力威胁和任何形式的封锁制裁，并表示中方将继续坚定支持古巴维护国家主权，反对外来干涉。从这句立即停止到炸弹落地，是25日下午到28日凌晨。里亚布科夫的警告更早，在23日。空袭发生时，公开记录里看不到白宫对这两份表态的逐条回复。

68年这个数字写死了起点。特朗普的声明把起算日写成1959年1月1日，也就是菲德尔·卡斯特罗的力量打下政权、旧政府垮掉的那一天。卢比奥用的也是68年，说失败制度带来的是压迫和贫穷。副外长回过去的那句口号，同样出在这场革命里。三个人对着同一段历史：一个说这个政权不该继续存在，一个说古巴人民不该再承受这套制度，一个说祖国或死亡、我们必胜。

《国家报》把空袭放进2026年的序列，委内瑞拉和伊朗之后，这是美国当年第三次重大军事行动。朝鲜日报写道，今年1月委内瑞拉的马杜罗政权被推翻之后，美国又把直接的军事行动落到古巴本土。哈瓦那港离佛罗里达礁岛大约90英里，下令的海湖庄园离哈瓦那不到300英里，命令和船厂在同一片海域的两边。特朗普今年早些时候说过，他离任之前古巴会发生非常戏剧性而且正面的事。打击之后他对《政治报》说，我们要自由，要这座岛获得自由，它是一座监狱；问到这次是不是要以改换政权为目标，他没有把话说死。《纽约时报》引他的另一句是，我们不得不把它拿掉。

美方说4座仓库里的进攻性武器已被消除和摧毁，打击完全成功，没有公布美方伤亡，也没有说有美国军人损失。古方说火情有限，外长发话时伤者是一人，军队没有还击，港口仍被他们称为人口稠密的国际港口。废墟照片里是楼板、墙洞和查看现场的军警，不是一份双方共同签字的毁伤清单。下一步有人说了，但还没有变成下一次爆炸。特朗普对《华尔街日报》说不准备马上再打，声明里又写着古巴若转入进攻就有更重的打击。卢比奥仍在和古方通话。总统说随后还会公开说明细节。没有地面部队，是《国家报》按目前这场行动写的，不是一份撤出时间表。特朗普在声明末尾另写了一句：美国准备好，也愿意，并且有能力帮助古巴变得自由、快乐和成功。哥伦比亚广播公司引述消息人士说，这4座仓库打完之后，没有安排继续攻击。公开声明没有写下一波打击的钟点，也没有写美军要留在岛上，古方确认的伤者仍是外长发话时的那一人。南方司令部没有公布起飞基地、投弹高度和炸弹型号。能够对上的公开数字是4座仓库、32枚精确制导炸弹、法新社记者在当地听到的6次爆炸，以及古方说的1名伤者和已经扑灭的有限火情。32是美方说的投弹数，6是记者听到的爆炸次数，不是互相替代的同一个总数。

截至28日上午公布的文本，没有把这场空袭写成签证、绿卡或在美华人个案的新条款。中文读者同一天读到的，是美国驻华大使馆微信公众号上的总统声明，以及使馆自己写上的那句：评论没有显示，不是大使馆删的，是外部审查者过滤的。`,
};

standard.assertPublishTitle(article.title);
standard.assertReaderBody(article.content);
const n = standard.assertEditedContent({title: article.title, summary: article.summary, content: article.content});
if (n < 3500 || n > 5500) throw new Error('深度稿汉字' + n);
if (article.tags.length !== 5) throw new Error('关键词');
if (publicCopyViolation({
  title: article.title,
  summary: article.summary,
  body: article.content,
  image_alt: article.imageAlt,
  seo_title: article.title + '｜唐人日报',
  seo_description: article.summary,
  tags: article.tags,
}, {user: article.user})) throw new Error('公开稿有账号或来源痕迹');
article.han = n;
console.log('gate-ok', n, article.title);

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) {
  console.log('本地门禁通过，等待发布环境写入');
  process.exit(0);
}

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

const slug = 'rolling-us-' + article.id;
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
  category_id: article.desk.id,
  category_name: article.desk.name,
  primary_section: article.desk.section,
  topic_key: article.desk.topic,
  count_in_ice_stats: false,
  metadata: {
    ...(existing?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: article.desk.name,
    editorial_depth: 'deep',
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
      automation_source: 'rolling-assigned',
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
const [check] = await rest('articles', {query: {select: 'title,category_name,canonical_url,status,cover_image', id: 'eq.' + articleId, limit: '1'}});
if (check?.status !== 'published' || !check?.canonical_url || !String(check.cover_image || '').includes('-scene.jpg')) {
  throw new Error(slug + ' 写回核对失败 ' + JSON.stringify(check));
}
console.log(JSON.stringify({slug, han: article.han, title: check.title, section: check.category_name, url: check.canonical_url}, null, 2));
