import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));

const US = {id: 'f20b9d85-f61a-4024-99fd-607e90481051', name: '美国时政', section: 'us-politics', topic: 'trump'};
const slug = 'rolling-us-visa-ccp-nine-20261228';
const title = '美国撤销四国9人签证，指其代表中共行事';
const summary = '美国驻华使领馆12月28日刊出国务卿卢比奥12月21日声明。国务院撤销伯利兹、牙买加、巴拿马、特立尼达和多巴哥9人的签证，指其代表中国共产党损害美国利益。声明没有写削减中国公民签证发放数量，也没有写成批取消在美或已离境中国人的签证。';
const tags = ['签证', '卢比奥', '巴拿马', '中国共产党', '西半球'];
const imageAlt = '美国国务卿马尔科·卢比奥在美国国旗前讲话';
const cover = join(here, 'assets/visa-rubio-20261228.jpg');
const content = `唐人日报12月28日讯：美国驻华使领馆12月28日刊出国务卿马尔科·卢比奥12月21日的书面声明。国务院已经撤销9个人的美国签证。这9人是伯利兹、牙买加、巴拿马、特立尼达和多巴哥的国民。声明说，他们代表中国共产党行事，破坏美国在西半球的国家安全利益。

这份声明没有把限制对象写成全体中国签证申请人，没有公布新的发放数量，也没有写在美国境内、或者已经离境的中国公民签证会被成批取消。被撤销的是这9人已经持有的签证。声明末尾写明，措施根据《移民和国籍法》第212(a)(3)(C)条作出。按声明自己的注解，这一条一般不允许这样的人入境：其入境或准备进行的活动，可能给美国外交政策带来严重不利后果。用在这次，对象是点名的9人，不是按国籍把中国护照成批划掉。

撤销已经签发的签证，和拒绝一份还没有递交的新申请，不是同一件事。声明用的是已经发到手的签证被收回。同一条法律同时挡住以后的入境。声明没有写这9人现在人在美国境内，也没有写他们已经离开美国。人在哪里，这一页没有交代。

伯利兹1人。国务院撤销了Godfrey Philip Smith的签证。声明说，他是中国共产党在伯利兹的关键操作人员，做的是延续中国宣传。声明没有写他现在担任的公职。

牙买加1人。被撤销签证的是商人Ziping Chen。声明说，他促成牙买加官员和中国实体之间的不正当联系，从而损害美国利益。

巴拿马5人，是四国里人数最多的一组。Juan Manuel Urriola Tam是前政府官员。Noriel Antonio Arauz Villarreal是巴拿马海事局前局长。另外三人属于私营部门，声明写出的姓名是Xiong Tong Jiang Lau，并在名字旁注明Tony，以及Wei Wen Huang Chia和Junhui David Wu Yi。声明说，这5人扩大中国共产党在巴拿马的影响，并在关键基础设施、电信和能源领域损害美国利益。

特立尼达和多巴哥2人。Fitzgerald Ethelbert Hinds是前国家安全部长。Brian Dabideen在声明里的职务是代理首席地方法官。国务院说，两人收受中国有组织犯罪集团的贿赂，并代表这些集团推进腐败活动。

声明把这四个国家称为美国的坚定伙伴。卢比奥写道，美国总统特朗普的政府拒绝北京以胁迫和腐蚀地区伙伴的方式行事。声明接着说，不允许腐败行为者破坏美国与这些国家的经济和安全伙伴关系，不允许关键基础设施被做手脚，也不允许本半球国家的主权受到威胁。声明引用美国总统特朗普的国家安全战略里的一句：不让对手拥有或控制至关重要的资产，也不让对手威胁美国和本半球的安全与繁荣。

声明最后把以后的做法也写上。对那些通过延续中国在本地区的胁迫和腐败做法、以此来反对美国利益的人，特朗普政府会继续使用手头的手段，其中包括签证限制和撤销签证，用来保护美国国家安全、巩固伙伴关系、维护本半球稳定。继续使用，写的是以后还可以再对同类人员动手。这一页已经动手的名单，仍然是上面这9个人。9这个数字是按声明逐国点名数出来的：伯利兹1人，牙买加1人，巴拿马5人，特立尼达和多巴哥2人。

驻华使领馆12月28日放上网站的，是12月21日这份英文声明。英文标题是在西半球再加一层签证限制，用来保护美国利益、对付中国共产党的胁迫和腐败。使领馆中文介绍把同一件事写成：特朗普政府反对中国以破坏本半球安全与稳定的方式胁迫地区伙伴，并已对代表中国共产党、在伯利兹、牙买加、巴拿马以及特立尼达和多巴哥破坏美国利益的腐败个人实施签证限制。中文介绍没有把范围改成所有申请美国签证的中国人，也没有给出一个被裁掉的签证总数。申请、发放数量、人在美国境内、人已经离境，这四件事声明都没有写成一项新的普遍措施。已经发生的，是这9本签证被收回。`;

const text = content.replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '');
const n = (text.match(/[\u3400-\u9fff]/g) || []).length;
let titleError = '';
try { standard.assertPublishTitle(title); } catch (error) { titleError = error.message; }
let bodyError = '';
try { standard.assertEditedContent({title, summary, content}); } catch (error) { bodyError = error.message; }
const copy = publicCopyViolation({
  title, summary, body: content, image_alt: imageAlt,
  seo_title: title + '｜唐人日报', seo_description: summary, tags,
}, {user: ''});
const flag = n < 400 || n > 1500 || titleError || bodyError || copy || tags.length !== 5;
console.log((flag ? 'FAIL' : 'ok'), n, titleError || bodyError || (copy ? 'copy' : ''));
if (flag) process.exit(1);

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) {
  console.log('本地门禁通过', slug);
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
  const raw = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${raw.slice(0, 500)}`);
  return raw ? JSON.parse(raw) : null;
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

const coverUrl = await jpeg(cover, `manual/2026/12/${slug}-scene.jpg`);
const found = await rest('articles', {query: {select: 'id,metadata', slug: 'eq.' + slug, limit: '1'}});
const existing = found && found[0];
const row = {
  title,
  summary,
  content,
  image_alt: imageAlt,
  cover_image: coverUrl,
  seo_title: title + '｜唐人日报',
  seo_description: summary,
  seo_keywords: tags.join(','),
  keywords: tags,
  category_id: US.id,
  category_name: US.name,
  primary_section: US.section,
  topic_key: US.topic,
  count_in_ice_stats: false,
  source_name: '美国国务院',
  source_url: 'https://www.state.gov/releases/office-of-the-spokesman/2026/12/additional-visa-restrictions-to-protect-u-s-interests-from-ccp-coercion-and-corruption-in-our-hemisphere',
  metadata: {
    ...(existing?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: US.name,
    editorial_depth: 'standard',
    body_han: n,
    editor_commissioned: true,
    freshness_event_date: '2026-12-28T06:47:00.000Z',
    desk: 'visa-ccp-20261228',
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
      automation_source: 'desk-visa-20261228',
      source_platform: 'web',
      source_account: '美国国务院',
      source_post_id: slug,
      external_id: slug,
    },
  });
  articleId = (Array.isArray(inserted) ? inserted[0] : inserted)?.id;
  if (!articleId) throw new Error(slug + ' 没有写入');
}
const checked = await rest('articles', {query: {select: 'title,canonical_url,status,cover_image', id: 'eq.' + articleId, limit: '1'}});
const check = checked && checked[0];
if (check?.status !== 'published' || !check?.canonical_url || !String(check.cover_image || '').includes('-scene.jpg')) {
  throw new Error(slug + ' 写回核对失败 ' + JSON.stringify(check));
}
console.log(JSON.stringify({slug, han: n, title: check.title, url: check.canonical_url}));
