import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const HOT = {id: '51c8c971-8111-4cff-8c95-befb3c979e10', name: '中国热门头条', section: 'hot-headlines', topic: null};

const article = {
  id: '2137469917880525170',
  user: 'Fomoooomi',
  created: '2026-12-28T08:45:15.000Z',
  desk: HOT,
  title: '兴庄路站外杂物堆起火，宁波地铁否认发生爆炸',
  summary: '12月28日14时27分，宁波庄市街道度假村路12号杂物堆起火，15时35分扑灭，无人伤亡。着火点在地铁5号线兴庄路站C口河对面约200米，车站没有爆炸，运营未受影响。',
  tags: ['宁波地铁', '兴庄路站', '杂物堆', '火情', '辟谣'],
  imageAlt: '兴庄路站附近升起飞黑烟，玻璃出入口和车辆停在烟柱一侧',
  cover: join(here, 'assets/ningbo-20261228/smoke-scene.jpg'),
  content: `唐人日报12月28日讯：12月28日下午，宁波地铁5号线兴庄路站附近升出一团浓黑烟，有人把画面说成地铁站发生了爆炸。宁波轨道交通同日说明，爆炸一说是谣言。镇海区消防部门称，火不在车站里面。

14时27分许，庄市街道度假村路12号一处杂物堆放点起火。消防赶到后，明火在15时35分左右扑灭，没有人员伤亡，起火原因仍在调查。宁波轨道交通根据现场反馈写明，着火点在5号线兴庄路站C口直线距离大约200米的河对面，不属于地铁范围，火已经扑灭，不影响车站正常运营。5号线兴庄路站没有临时停运，也没有疏散乘客，宁波地铁全线仍在跑。

兴庄路站工作人员对极目新闻说，出入口区域没有爆炸，下午2时前后失火的是距离C口两百余米外的一处厂区。附近工厂的工作人员说，着的是一处垃圾处理点。庄市街道专职消防队说，地铁站所在区域没有爆炸，烧的是周边厂区，火势已经控制，没有人受伤。宁波市消防救援支队向橙柿互动介绍，起火点是兴庄路站附近一个露天垃圾房，里面堆着大量纸板箱和塑料。

现场画面里，黑烟从地铁出入口一侧升起来，旁边是玻璃雨棚、路灯和来往车辆。烟柱离车站近，隔着一条河看过去，站外的火很容易被看成站里的事。镇灵通客户端引述有关部门的核对：当天下午有人发布宁波地铁爆炸的消息，核对之后确认是谣言。警方提醒，不要相信和转发没有核实的说法。

到28日傍晚，通报停在三件事上。杂物堆的明火已经扑灭，没有人伤亡，兴庄路站和地铁全线没有因为这场火停运。起火原因还没有公布。`,
};

standard.assertPublishTitle(article.title);
standard.assertReaderBody(article.content);
const n = standard.assertEditedContent({title: article.title, summary: article.summary, content: article.content});
if (n < 400 || n > 1500) throw new Error('汉字' + n);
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
  console.log('本地门禁通过');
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

const slug = 'rolling-hot-' + article.id;
const cover = await jpeg(article.cover, `manual/2026/12/${slug}-scene.jpg`);
const [existing] = await rest('articles', {query: {select: 'id,metadata', slug: 'eq.' + slug, limit: '1'}});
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
console.log(JSON.stringify({slug, han: article.han, title: check.title, section: check.category_name, url: check.canonical_url}));
