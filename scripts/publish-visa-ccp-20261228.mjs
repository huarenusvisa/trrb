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
const summary = '卢比奥12月21日的声明由驻华使领馆于12月28日刊出，已收回9名被指代表中国共产党损害美国利益者的签证，并写明限制和撤销还会继续。新申请可以不批，手里的签证也可以被抽回；人在美国或已经离境，再入境都可能因此被挡住。';
const tags = ['签证', '卢比奥', '巴拿马', '中国共产党', '西半球'];
const imageAlt = '美国国务卿马尔科·卢比奥在美国国旗前讲话';
const cover = join(here, 'assets/visa-rubio-20261228.jpg');
const content = `唐人日报12月28日讯：又是签证。美国国务卿马尔科·卢比奥12月21日发了一份书面声明，美国驻华使领馆12月28日把中文介绍放了出来。声明说，要对代表中国共产党、在伯利兹、牙买加、巴拿马以及特立尼达和多巴哥损害美国利益的人实施签证限制。已经做掉的，是这9个人的美国签证，收回了。

先把这9个人写清楚。不然标题一出来，人容易以为自己的名字也在上面。

伯利兹被点到的是Godfrey Philip Smith。声明说，他是中国共产党在当地的关键操作人员，做的是延续中国宣传。牙买加被点到的是商人Ziping Chen。声明说，他把牙买加官员和中国实体牵进了不正当的联系。

巴拿马一次点了5个，是这四国里最多的。Juan Manuel Urriola Tam做过政府官员。Noriel Antonio Arauz Villarreal当过巴拿马海事局局长。还有三个是做生意的：Xiong Tong Jiang Lau，声明在名字旁边写了Tony；Wei Wen Huang Chia；Junhui David Wu Yi。声明说，这5个人把中国共产党的影响做进了巴拿马的关键基础设施、电信和能源。

特立尼达和多巴哥是两个人。Fitzgerald Ethelbert Hinds当过国家安全部长。Brian Dabideen的职务，声明写的是代理首席地方法官。两人被指收了中国有组织犯罪集团的钱，并替这些集团把腐败的事往前做。

这9本，是已经没了的。让人睡不踏实的是后面那句。声明写，美国总统特朗普的政府还会继续限制签证，也会继续把已经发出去的签证撤销。新的申请可以不批。本子已经在护照上的，也可以被抽回去。

人还在美国的，最怕的往往不是今天被带走，是签证被抽了以后不敢回家。回去看一次父母，回来时那一页是空的。人已经离开美国、还想再进来的，更直接：签没了，下一程就停在门外。所以这不只是还没去预约的人的事。人在境内，人已经回国，人在第三国等着，手里那本签证都可能被拿掉。

依据写在声明最后，是《移民和国籍法》第212(a)(3)(C)条。意思并不绕：一个人要进来，或者他进来准备做的事，可能严重损害美国的外交政策，一般就不让进。卢比奥把这四个国家称作美国的坚定伙伴，并写道，美国不接受中国用破坏这一地区安全和稳定的办法去压这些国家，也不接受有人动它们的关键基础设施和主权。声明还引了美国总统特朗普的国家安全战略里的一句：不让对手握住至关重要的资产，不让对手威胁美国和这一地区的安全与繁荣。

今天能核对到的，就是这9本签证被收回，以及美国把“还要继续限、还要继续撤”写进了同一份声明。对中国人来说，名字不在这9个里，并不等于可以当没看见。下一次点名点到谁，声明没有往下写。它已经写了的是：申请可以不给，给过的也可以收回。人在美国的，出门前会多看一眼签证页。人已经离境、还打算回来的，也会。`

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
