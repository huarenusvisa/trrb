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
const summary = '美国国务卿卢比奥12月21日声明，驻华使领馆12月28日刊出：对代表中国共产党、在伯利兹、牙买加、巴拿马、特立尼达和多巴哥损害美国利益的9人撤销美国签证，并写明签证限制和撤销还会继续。已获签证的人不论仍在美国或已经离境，再次入境都可能被挡住。';
const tags = ['签证', '卢比奥', '巴拿马', '中国共产党', '西半球'];
const imageAlt = '美国国务卿马尔科·卢比奥在美国国旗前讲话';
const cover = join(here, 'assets/visa-rubio-20261228.jpg');
const content = `唐人日报12月28日讯：美国国务卿马尔科·卢比奥12月21日发布书面声明，美国驻华使领馆12月28日刊出。声明说，美国对代表中国共产党、在伯利兹、牙买加、巴拿马以及特立尼达和多巴哥损害美国利益的人实施签证限制，并已收回其中9人的美国签证。

伯利兹被撤销签证的是Godfrey Philip Smith。声明称，他是中国共产党在当地的关键操作人员，从事延续中国宣传的活动。

牙买加被撤销签证的是商人Ziping Chen。声明称，他促成牙买加官员与中国实体之间的不正当联系，损害了美国利益。

巴拿马被撤销签证的有5人。Juan Manuel Urriola Tam是前政府官员。Noriel Antonio Arauz Villarreal曾任巴拿马海事局局长。私营部门3人为Xiong Tong Jiang Lau、Wei Wen Huang Chia和Junhui David Wu Yi，声明在Jiang Lau的名字旁注明Tony。国务院说，这5人扩大中国共产党在巴拿马的影响，涉及关键基础设施、电信和能源。

特立尼达和多巴哥被撤销签证的有2人。Fitzgerald Ethelbert Hinds是前国家安全部长。Brian Dabideen任代理首席地方法官。声明称，两人收受中国有组织犯罪集团的贿赂，并为其推进腐败活动。

声明写明，美国总统特朗普的政府还将继续实施签证限制，并继续撤销已经发出的签证。还没有获签的申请可以不予签发。已经签出的签证也可以收回。人仍在美国的，签证撤销后一旦离境，再次入境时这本签证已经不在。人已经离开美国的，签证撤销后不能再凭它入境。

措施依据《移民和国籍法》第212(a)(3)(C)条。按声明的说明，一个人入境，或其准备进行的活动可能严重损害美国外交政策的，一般不予入境。

卢比奥称这四个国家是美国的坚定伙伴。声明说，美国总统特朗普的政府拒绝中国以破坏本半球安全与稳定的方式胁迫这些国家，也不允许有人损害美国与它们的经济和安全关系，或触及其关键基础设施和主权。声明引用美国总统特朗普的国家安全战略：不让对手拥有或控制至关重要的资产，不让对手威胁美国和本半球的安全与繁荣。

已经发给中国相关人员的签证，有可能被撤销。声明要限制的是代表中国共产党行事、并被认定损害美国利益的人，动手的方式包括收回已经发出的签证，不只是拒绝一份还没递交的申请。这会碰到三类人。人已经在美国、签证还在护照上的，这本签证可以被收回，离开美国之后再回来就进不去。签证已经发了、人还没有进入美国的，人还在外面，签也可以作废，到了口岸同样进不去。还在申请、尚未获签的，申请可以被拒绝，签证发不下来。声明写明限制和撤销还会继续使用，下一次被认定是中国共产党代理人的人，不论人在美国、人还没入境，还是表还在递，都在这套办法里面。`;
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
