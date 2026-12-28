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
const title = '美国针对中国人的新一步签证限制来了';
const summary = '美国国务卿卢比奥12月21日宣布对代表中国共产党、在四个伙伴国损害美国利益的人实施签证限制，驻华使领馆12月28日刊出。已收回9人签证。新申请可以不发，已发签证可以收回，人在境内或已经离境都在同一条措施里。';
const tags = ['签证', '卢比奥', '巴拿马', '中国共产党', '西半球'];
const imageAlt = '美国国务卿马尔科·卢比奥在美国国旗前讲话';
const cover = join(here, 'assets/visa-rubio-20261228.jpg');
const content = `唐人日报12月28日讯：美国国务卿马尔科·卢比奥12月21日发出书面声明，美国驻华使领馆12月28日刊出。声明说，对代表中国共产党、在伯利兹、牙买加、巴拿马以及特立尼达和多巴哥损害美国利益的人实施签证限制。已经执行的部分，是收回这9人的美国签证。

这一步同时管新申请和已经发出的签证。被列入的人，新的签证可以不发。已经拿到手的，可以收回。人若还在美国境内，签证收回之后一旦离境，再回来就没有这本签证。人若已经离开美国，签证收回，下一程就进不来。境内和已经离境因此是同一条措施，不是只处理还没递交申请的人。声明没有另写一个对中国公民的发放配额，这一次点名收回的是这9本。

法律依据写在声明末尾，是《移民和国籍法》第212(a)(3)(C)条。声明的注解是：一个人入境，或他准备从事的活动，如果可能严重损害美国外交政策，一般不准入境。声明同时写明，美国总统特朗普的政府还会继续使用签证限制和撤销签证。已经点名的是9人。同一标准若继续往下用，被认定替中国共产党办事、并损害美国在这一地区利益的人，不论新申请、已发签证、人在境内还是人已离境，都还可能被裁到。

9人的国别和职务如下。

伯利兹1人，Godfrey Philip Smith。声明说他是中国共产党在伯利兹的关键操作人员，做的是延续中国宣传。

牙买加1人，商人Ziping Chen。声明说他促成牙买加官员和中国实体之间的不正当联系，从而损害美国利益。

巴拿马5人。Juan Manuel Urriola Tam是前政府官员。Noriel Antonio Arauz Villarreal是巴拿马海事局前局长。另有私营部门3人：Xiong Tong Jiang Lau，声明在名字旁注明Tony；Wei Wen Huang Chia；Junhui David Wu Yi。声明说这5人扩大中国共产党在巴拿马的影响，领域是关键基础设施、电信和能源。

特立尼达和多巴哥2人。Fitzgerald Ethelbert Hinds是前国家安全部长。Brian Dabideen的职务，声明写作代理首席地方法官。两人被指收受中国有组织犯罪集团的贿赂，并代表这些集团推进腐败活动。

卢比奥称这四个国家是美国的坚定伙伴。声明写道，美国总统特朗普的政府拒绝中国以破坏本半球安全与稳定的方式胁迫这些伙伴，也不允许这套做法碰美国与它们的经济和安全关系、关键基础设施，以及这些国家的主权。文中引用美国总统特朗普的国家安全战略：不让对手拥有或控制至关重要的资产，不让对手威胁美国和本半球的安全与繁荣。

驻华使领馆12月28日刊出的中文介绍，和12月21日的英文声明是同一范围：签证限制对象是代表中国共产党、在上述四国损害美国利益的人。读者要分开看的是两层。一层是已经发生的，9本签证被收回。另一层是声明留下的后路，签证限制和撤销签证还会继续使用。对中国相关人员来说，新的申请、已经发出的签证、人在美国境内、人已经离开美国，接的是这后一层。`;

const text = content.replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '');
const n = (text.match(/[\u3400-\u9fff]/g) || []).length;
let titleError = '';
try { standard.assertPublishTitle(title, {designatedTitle: title}); } catch (error) { titleError = error.message; }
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
