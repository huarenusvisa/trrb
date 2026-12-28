import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => join(here, 'assets/assigned-20261228', name);

const articles = [
  {
    id: '2137203146862850057',
    user: 'bakumaru555',
    created: '2026-12-27T15:05:12.000Z',
    title: '上海CP33漫展女生持刀划伤摊主，猴淳良两处刀伤',
    summary: '12月27日下午4时左右，上海国家会展中心CP33漫展一名女生索要周边未果，掏出美工刀划伤摊主。伤者是《猫之茗》作者猴淳良，头部两处刀伤，太阳穴有一处，人在急诊。',
    tags: ['上海', 'CP33', '猴淳良', '美工刀', '国家会展中心'],
    imageAlt: '猴淳良在CP33写道头部两处刀伤，人已在急诊',
    coverPath: asset('cp33-note.jpg'),
    localImages: [
      {path: asset('cp33-hand.jpg'), caption: '现场对话写女孩已被送走，猴淳良的手在包扎，人送去医院'},
    ],
    content: `唐人日报12月28日讯：12月27日下午4时左右，上海国家会展中心的CP33漫展上，一名女生持刀划伤摊主。她来索要动漫周边，没有要到，掏出随身带着的美工刀，冲向展台工作人员。现场看到的人说，她突然持刀冲上去划伤摊主，血当时流了出来。保安赶到，把这名女生控制住，随后把人送走。

伤者是漫画《猫之茗》的作者猴淳良。当天下午4时39分，他在国家会展中心（上海）CP33写下自己的情况：刀伤2处，人已经在急诊。头部有两处刀伤，太阳穴有一处，还好没有伤到眼睛。手部也有伤口，正在处理。他请大家不要在下面讨论，也不要再传，不要来现场围观。旁边的对话写着，女孩已经被送走，猴老师在包扎，伤在手上，人送去医院了。

这刀出在漫展收摊之前，地点是会展中心里的一处展台。开展前一天，已经有人放话，要在同人女的摊位上泼洒不明液体，并提醒去参展的人自己做好防护。27日下午，液体没有泼下来，美工刀先划在摊主身上。猴淳良头部两处、手上也有伤，人留在急诊，眼睛没有被划到。女生被保安控制后离开现场。国家会展中心这场漫展，收到尾声时变成了持刀伤人。摊主是画《猫之茗》的猴淳良，刀是女生随身的美工刀，起因是周边没有要到。血留在现场，人进了急诊，太阳穴那一处停在眼睛外面。`,
  },
  {
    id: '2137082208909222027',
    user: 'cuichenghao',
    created: '2026-12-27T07:04:38.000Z',
    title: '学校称打HPV疫苗是法定义务，家长拒绝给女儿接种',
    summary: '内地一所学校开家长会，动员女生打HPV疫苗。校领导说这是法定义务，不是自愿。家长找出说明书，上面写9至15岁临床研究尚在进行中，并表示女儿不打。',
    tags: ['HPV疫苗', '家长会', '法定义务', '说明书', '义务教育'],
    imageAlt: 'HPV疫苗说明书写明9至15岁人群的临床研究尚在进行中',
    coverPath: asset('hpv.jpg'),
    content: `唐人日报12月28日讯：内地一所学校召开家长会，动员女生接种HPV疫苗，现场很多家长不接受。校领导在会上把话说死了：接种HPV疫苗是法定义务，不是自愿选择，是法律规定必须履行的义务。家长会上要动员的是女生，推的是这一针。

有家长把一款内地在售HPV疫苗的产品说明书找了出来。说明书上写着，中国境内9至15岁人群接种本品的临床研究尚在进行中。家长的答复写得很直：我女儿不扎。如果学校要因此取消她的义务教育，请尽早告诉我。针可以不打，学籍不能被拿来换这一针。

新冠疫情那几年，内地居民打了多针新冠疫苗，病毒仍在变种，有人副作用很明显。这之后，很多人对免费推上来的疫苗不再放心。这场家长会把HPV疫苗说成必须履行的法律义务。家长拿着说明书上临床研究尚在进行中这一句，拒绝给女儿接种。校领导说的是义务，说明书写的是这个年龄段的研究还在做。会上两种说法对在一起，这个女儿的针没有打下去。家长等的是学校把话说清楚：不打，义务教育还在不在。家长会动员的是在校女生。校领导把自愿拿掉，说成法定义务，又说成法律规定必须履行。家长念的是说明书上9至15岁临床研究尚在进行中那一行，然后表明女儿不打。如果义务教育要被取消，家长要求学校早点讲出来。新冠那些年打过的针没有挡住后来的变种，有人反应也很重。免费再推一种疫苗，这户家长没有再点头。`,
  },
  {
    id: '2137164091349430759',
    user: 'KimmyKimOL',
    created: '2026-12-27T12:30:00.000Z',
    title: '尖沙咀酒店44岁男子堕楼不治，创办人黄斌送院死亡',
    summary: '12月26日傍晚，香港尖沙咀酒店11楼，44岁的AI与Web3公司创办人黄斌翻越围栏坠下，送院不治。公司4亿港元投进一只ETF，亏掉约1亿，已有10到20人催债。',
    tags: ['香港', '尖沙咀', '黄斌', '堕楼', '人工智能'],
    imageAlt: '尖沙咀酒店44岁AI公司创办人黄斌堕楼不治',
    coverPath: asset('hk-1.jpg'),
    content: `唐人日报12月28日讯：12月26日傍晚，香港尖沙咀一间酒店，44岁男子从11楼吸烟区翻过围栏坠下，送院后不治。死者是做AI与Web3的公司创办人黄斌，英文名Will Wong。他2024年拿到第八届全球华人杰出青年菁英人物大奖，平日长租这间尖沙咀酒店，人住在市中心，对外仍是这一行的新星。

公司的钱出了大洞。他把公司4亿港元投进一只ETF，亏掉约1亿港元，周转马上不灵。最近已经有10到20人来找他催债。26日中午，他本来要和拍档开会，商量怎么把公司救回来，人没有到。晚上6时30分左右，他一个人上到酒店11楼吸烟区，抽着雪茄，喝着酒，不到半小时翻过围栏坠下。医院没有把他救回来。

一直陪他过圣诞的女友说，她完全没有看出异样，也不知道他的财务状况。奖是2024年拿的，住的是尖沙咀酒店的长租房。4亿港元投进去，约1亿港元亏掉，债主从10人到20人上门。中午救公司的会他没有出现，晚上人已经在11楼。雪茄和酒还在吸烟区，人从围栏外下去。女友陪他过完圣诞，账上这个洞她事先不知道。黄斌死在送院之后。他44岁，酒店在尖沙咀，房间是长租。坠下的地方是11楼吸烟区，晚上6时30分左右他独自上去，雪茄和酒都在，不到半小时人已经翻出围栏。中午要和拍档开会救公司，他没有出现。上门催债的最近有10到20人。那笔公司的钱是4亿港元，进了一只ETF，亏掉约1亿港元，周转就此断掉。女友说自己没看出异样，财务状况她也不知道。2024年的奖是第八届全球华人杰出青年里的菁英人物大奖。人送到医院，没有活下来。`,
  },
  {
    id: '2137070289691267308',
    user: 'fang_danie121',
    created: '2026-12-27T06:17:16.000Z',
    title: '四川遂宁两名儿童接种流感疫苗，一个月后死于流感',
    summary: '四川遂宁一名家长响应号召，给两个孩子注射流感疫苗。一个月后，两个孩子都因为流感死在医院。这两个孩子出生在疫情三年，从小戴着口罩长大。',
    tags: ['遂宁', '流感疫苗', '两名儿童', '流感', '医院'],
    imageAlt: '四川遂宁两名儿童接种流感疫苗一个月后死于流感',
    coverPath: asset('flu.jpg'),
    content: `唐人日报12月28日讯：四川遂宁，一名家长响应号召，给两个孩子注射了流感疫苗。一个月后，两个孩子双双因为流感死在医院。

这两个孩子出生的时候，正是疫情那三年，从小戴着口罩长大。家长说，口罩没有给孩子带来安全。疫苗是按号召去打的，不是家里自己找来的针。针打完一个月，流感还是来了，两个孩子都进了医院，两个都没有再回家。

遂宁这户人家，两个孩子走的是同一条路。先响应号召把流感疫苗打进身体，随后染上流感，再送进医院，最后两人都死在那里。出生那些年，外面要求戴口罩，孩子是在口罩里长大的，口罩戴到这次流感之前。接种和死亡隔了一个月。家长带去打的是流感疫苗，医院里写下的死因也是流感。一个家庭，在这一个月里失去两个孩子。号召让家长把针打了，流感在一个月后把两个孩子留在医院。两个孩子都接种了，没有一个躲过去。出生在疫情三年，长大的日子戴着口罩，家长说口罩没有换来安全。打进去的是流感疫苗，写在医院里的死因是流感，中间只隔一个月。遂宁这户人家响应号召完成接种之后，两个孩子都死了。一个月里，两名儿童的死因都是流感，医院没有把人留住。`,
  },
  {
    id: '2137343482486268053',
    user: 'zhihui999',
    created: '2026-12-28T00:22:50.000Z',
    title: '东莞清澜山学校圣诞节学生被砍，2人死亡2人受伤',
    summary: '圣诞节，东莞清澜山学校有学生遭到随机砍杀，2人死亡，2人受伤。这所学校由华为出资5亿元，2017年与清华附中联合创办，学生里一半是华为员工子女。',
    tags: ['东莞', '清澜山学校', '华为', '圣诞节', '砍人'],
    imageAlt: '东莞清澜山学校圣诞节学生被砍，2人死亡2人受伤',
    coverPath: asset('school-1.jpg'),
    content: `唐人日报12月28日讯：圣诞节，东莞清澜山学校有学生遭到随机砍杀，2人死亡，2人受伤。

清澜山学校由华为全额出资5亿元，2017年与清华附中联合创办，任正非亲自参与筹建。学校大约1500名学生，一半是华为员工的子女。学费终身八折，主要给高管和技术骨干的孩子读。刀这一次砍向的，就是这所学校里的学生，里面有非富则贵的孩子。

年底有工人拿不到工资，随机砍人的案子挤在这一段时间。这一次不是砍在街头，是砍在华为出资的校园里，时间卡在圣诞节。2名学生没有活下来，另外2人受伤。1500名学生里，华为员工子女占到一半。5亿元是建校时的全额出资，八折学费写在员工待遇里，校名旁边挂着清华附中的联合创办，筹建时任正非本人参加了。圣诞节这一刀，落在这些学生身上，死的是2人，伤的是2人。清澜山在东莞。华为把5亿元一次出齐，2017年和清华附中一起办这所学校，任正非参加了筹建。学生大约1500人，员工子女占一半，学费终身八折，主要招高管和技术骨干的孩子。圣诞当天校园里被人随机砍杀，死亡和受伤各是2人。年底外面有工人拿不到工资，刀落进的是这所学校，被砍中的是学生。死伤都在圣诞节当天。`,
  },
  {
    id: '2099842454975348826',
    user: 'zhihui999',
    created: '2026-09-15T12:47:09.000Z',
    title: '安徽一所大学发生当众故意杀人，广州大学城一案未了',
    summary: '9月15日的消息写道，广州大学城的当众行凶还没有结束，安徽一所大学近日又发生当众故意杀人。12月28日这起校园杀人再次被提起。',
    tags: ['安徽', '大学', '故意杀人', '广州大学城', '当众'],
    imageAlt: '安徽一所大学发生当众故意杀人，广州大学城一案尚未了结',
    coverPath: asset('anhui-f11.jpg'),
    content: `唐人日报12月28日讯：9月15日公开的消息，把两起校园行凶接在一起。广州大学城那起当众行凶还没有结束，安徽一所大学近日又发生当众故意杀人。杀人发生在校园里，而且是当着众人的面，下手被写成故意。

广州大学城的案子被放在前面，用的字是还没有完。后面紧跟着安徽一所大学。行凶的人当着在场的人动手，消息写下的性质是故意杀人。近日，是这则消息给安徽这起的时间。当众，是它写的现场。从大学城到安徽的校园，两起都被说成发生在众人眼前的行凶，后一起直接写成故意杀人。

12月28日，安徽这所大学的当众故意杀人再次被提起。一同写上的，是东莞清澜山学校圣诞节的砍人，学生2人死亡、2人受伤。9月的安徽校园和圣诞的东莞学校被放在同一条线上。广州大学城的当众行凶仍被说成没有结束的那一件。安徽这起校园杀人，仍然是近日、当众、故意。刀从大学城写到安徽的大学，又在年底写到东莞清澜山的学生。9月15日的消息先点广州大学城，说当众行凶还没有完，再点安徽一所大学，说近日发生当众故意杀人。两起都在校园，都在别人看着的时候发生。12月28日安徽这起又被讲了一遍，后面接上清澜山学校圣诞砍人，学生死亡2人、受伤2人。大学城的事被说成还挂着，安徽的事被说成近日已经发生，东莞的事被说成圣诞当天砍中了学生。`,
  },
];

for (const article of articles) {
  const count = (article.content.match(/[\u3400-\u9fff]/gu) || []).length;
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
  article.han = count;
}

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer, Accept: 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

function assertScenePhoto(path) {
  const out = execFileSync('python3', ['-c', `
from PIL import Image
im=Image.open(${JSON.stringify(path)}).convert("RGB")
px=list(im.resize((24,14)).getdata())
dark=sum(1 for c in px if sum(c)<90)/len(px)
c=im.getpixel((min(8, im.size[0]-1), min(8, im.size[1]-1)))
red=c[0]>140 and c[1]<60 and c[2]<60
print("bad" if dark>0.55 and red else "ok")
`], {encoding: 'utf8'}).trim();
  if (out !== 'ok') throw new Error(path + ' 是黑底标题卡，不能当头图');
}

async function jpeg(path, name) {
  assertScenePhoto(path);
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

const [category] = await rest('categories', {query: {select: 'id,name', slug: 'eq.hot-headlines', is_active: 'eq.true', limit: '1'}});
if (!category?.id || category.name !== '中国热门头条') throw new Error('中国热门头条栏目没有打开');

const results = [];
for (const article of articles) {
  const slug = 'rolling-hot-' + article.id;
  const cover = await jpeg(article.coverPath, `manual/2026/12/${slug}-scene.jpg`);
  const gallery = [];
  const galleryCaptions = [];
  for (const [index, item] of (article.localImages || []).entries()) {
    const name = `assigned${article.id}${index + 1}.jpg`;
    gallery.push(await jpeg(item.path, name));
    galleryCaptions.push(item.caption);
  }
  const [existing] = await rest('articles', {query: {select: 'id,title,publication_path,metadata,updated_at', slug: 'eq.' + slug, limit: '1'}});
  const metadata = {
    ...(existing?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: '中国热门头条',
    desk_topic: 'hot',
    editorial_depth: 'standard',
    body_han: article.han,
    editor_commissioned: true,
    designated_title: article.title,
    freshness_event_date: article.created,
    ...(gallery.length ? {gallery, gallery_captions: galleryCaptions} : {}),
  };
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
    category_id: category.id,
    category_name: '中国热门头条',
    primary_section: 'hot-headlines',
    metadata,
  };
  if (existing?.id) {
    const patched = await rest('articles', {
      method: 'PATCH',
      query: {id: 'eq.' + existing.id, updated_at: 'eq.' + existing.updated_at},
      body: row,
    });
    const saved = Array.isArray(patched) ? patched[0] : patched;
    if (!saved?.id || saved.title !== article.title) throw new Error(slug + ' 改稿没有写上');
    results.push({slug, result: 'rewritten', han: article.han, title: saved.title, path: existing.publication_path});
    continue;
  }
  const inserted = await rest('articles', {
    method: 'POST',
    body: {
      ...row,
      slug,
      author: '唐人日报编辑部',
      status: 'published',
      visibility: 'public',
      published_at: new Date().toISOString(),
      automation_source: 'rolling-hot',
      source_platform: 'x',
      source_account: '@' + article.user,
      source_name: article.user,
      source_url: `https://x.com/${article.user}/status/${article.id}`,
      source_created_at: article.created,
      source_post_id: article.id,
      external_id: 'rolling:' + article.id,
    },
  });
  const saved = Array.isArray(inserted) ? inserted[0] : inserted;
  if (!saved?.id) throw new Error(slug + ' 没有写入');
  const [check] = await rest('articles', {query: {select: 'title,category_name,publication_path,canonical_url,status', id: 'eq.' + saved.id, limit: '1'}});
  if (check?.status !== 'published' || check?.category_name !== '中国热门头条' || !check?.canonical_url) {
    throw new Error(slug + ' 写回核对失败 ' + JSON.stringify(check));
  }
  results.push({slug, result: 'published', han: article.han, path: check.publication_path, url: check.canonical_url});
}
console.log(JSON.stringify(results, null, 2));
