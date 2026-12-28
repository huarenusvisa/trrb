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
const summary = '美国把针对中国相关人员的签证限制又推进一步。新申请可以被卡住，已经发出的签证可以被收回。人在美国境内，或者人已经离境，都在可被裁撤的范围里。驻华使领馆12月28日刊出的声明显示，这一步已收回9人签证，并写明还会继续用。';
const tags = ['签证', '卢比奥', '巴拿马', '中国共产党', '西半球'];
const imageAlt = '美国国务卿马尔科·卢比奥在美国国旗前讲话';
const cover = join(here, 'assets/visa-rubio-20261228.jpg');
const content = `唐人日报12月28日讯：美国针对中国相关人员的签证限制又进了一步。新的签证申请可以被卡住，已经发出的签证可以被收回。人在美国境内，或者人已经离开美国，都在这一步能裁到的范围里。美国驻华使领馆12月28日刊出国务卿马尔科·卢比奥12月21日的书面声明。刀已经落下的，是9本签证。

这9人分属伯利兹、牙买加、巴拿马、特立尼达和多巴哥。声明说，他们代表中国共产党行事，破坏美国在西半球的利益。对中国人有关系的地方在这：美国把限制同时架在申请、发放、人在境内、人已离境这四头，收回签证的理由写成替中国共产党办事。

申请这一头，被认定代表中国共产党、并且损害美国利益的人，新签证不再按普通申请往下走。声明末尾写明，措施根据《移民和国籍法》第212(a)(3)(C)条作出。按声明自己的注解，一个人入境，或者他准备做的事，可能给美国外交政策带来严重不利后果，一般就不许入境。不许入境，申请就发不下来。

发放这一头，限制落在发不发、也落在收回不收回。声明写的是撤销已经发出的签证。这一次收回9本，发得出去的口子按人收紧，收的是被点名的人，也是声明点明的那一类：代表中国共产党，在这些国家里损害美国利益。发放数量跟着这个口子走，点到谁，谁的签证就不再留在有效名单上。

人在美国境内，和人已经离境，走的是同一条收回。声明按姓名撤销签证，没有把人现在站在美国境内还是站在外面分成两种处理。人还在境内，签证被裁掉，再离开就面临回不来。人已经在外面，签证被裁掉，下一程就进不来。所以境内中国相关人员手里的签证，和已经离境的人手里的签证，都在可被裁撤的这一边，不是只卡还没递表的人。

声明最后写，美国总统特朗普的政府还会继续使用签证限制和撤销签证。继续使用，就是这一步不停在已经点名的9个人。和中国共产党这套做法绑在一起、被美国认定在损害它利益的人，新申请可以被拒，已经拿到的签证也可以再被收回。大面积会裁到哪些中国相关人员，就看后面还点谁。工具是开着的，开的就是申请、已发签证、境内和离境这几头。

已经被收回的9本，按国写如下。

伯利兹1人，Godfrey Philip Smith。声明说他是中国共产党在伯利兹的关键操作人员，做的是延续中国宣传。他的签证已被撤销。

牙买加1人，商人Ziping Chen。声明说他促成牙买加官员和中国实体之间的不正当联系，从而损害美国利益。他的签证已被撤销。

巴拿马5人，是四国里这一步裁得最多的一组。Juan Manuel Urriola Tam是前政府官员。Noriel Antonio Arauz Villarreal是巴拿马海事局前局长。另外三人属于私营部门，声明写出的姓名是Xiong Tong Jiang Lau，名字旁注明Tony，以及Wei Wen Huang Chia和Junhui David Wu Yi。声明说这5人扩大中国共产党在巴拿马的影响，并在关键基础设施、电信和能源领域损害美国利益。5本签证都已撤销。

特立尼达和多巴哥2人。Fitzgerald Ethelbert Hinds是前国家安全部长。Brian Dabideen在声明里的职务是代理首席地方法官。国务院说两人收受中国有组织犯罪集团的贿赂，并代表这些集团推进腐败活动。两本签证都已撤销。

卢比奥把这四个国家称为美国的坚定伙伴。他写道，美国总统特朗普的政府拒绝中国以破坏本半球安全与稳定的方式胁迫这些伙伴，不允许这套做法碰美国的经济和安全关系，也不允许关键基础设施和这些国家的主权被拿来做文章。声明引用美国总统特朗普的国家安全战略：不让对手拥有或控制至关重要的资产，不让对手威胁美国和本半球的安全与繁荣。

驻华使领馆12月28日放上网站的，是12月21日这份声明。中文介绍和英文是同一刀：对代表中国共产党、在伯利兹、牙买加、巴拿马以及特立尼达和多巴哥破坏美国利益的人实施签证限制。9本是已经裁掉的。申请被卡住、已发签证被收回、人在境内和人已离境都可能再被裁，写在声明后半段那句还要继续用签证限制和撤销签证里。`;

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
