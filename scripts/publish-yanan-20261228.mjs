import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => join(here, 'assets/assigned-20261228b', name);

const article = {
  id: '2137432585970344419',
  user: 'TaiPingJieZong',
  created: '2026-12-28T06:16:54.000Z',
  title: '杭州发生汽车撞人多名路人被撞飞，庆春路至解放路已经封路',
  summary: '12月28日13时16分，杭州延安路一辆车冲进斑马线人群，多名路人被撞飞，庆春路至解放路已经封路，车辆现在不让进入。',
  tags: ['杭州', '延安路', '撞人', '封路', '庆春路'],
  imageAlt: '杭州延安路路口监控，一辆车冲进斑马线上的人群',
  coverPath: asset('yanan-cover.jpg'),
  localImages: [
    {path: asset('yanan-map.jpg'), caption: '高德地图上延安路庆春路到解放路已经封路，车辆现在不让进入'},
  ],
  content: `唐人日报12月28日讯：12月28日13时16分，杭州延安路发生汽车撞人，一辆车冲进斑马线上的人群，多名路人被撞飞，第一张图就是路口监控拍下的这一刻，画面右上角时间停在13时16分51秒，麦当劳和桔子酒店都在这个路口，监控下沿写着浙江杭州上城湖滨、延安学士，斑马线上站满了人，车已经开到人堆里，有人倒在车旁，有人还站在车道上，近处黄衣服的骑手停在横道边上，人群从店门口一直排到车道中间，画面里车身是浅色的，停在路口右侧的人堆旁边，左边店招是桔子酒店，右边是麦当劳，封路以后从庆春路开往解放路的车都过不了这个路口。

车没有先把速度降下来，人让不开，这起事故是开车撞人，也是又一次报复社会，工联CC就在延安路这一段旁边，撞完以后庆春路到解放路马上不让再进，第二张图是高德当时的地图，延安路从庆春路到解放路被标成封路，画出来的是不能通行的那一截，不是整条延安路，已经开到附近的车现在进不去，只能绕行，地图上写着请过往车辆改道，路口外面的车都堵在封路标外面往旁边绕，到发稿时这张图仍是封路，工联CC门口原来走人的地方现在过不去。`,
};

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

const [category] = await rest('categories', {query: {select: 'id,name', slug: 'eq.hot-headlines', is_active: 'eq.true', limit: '1'}});
if (!category?.id || category.name !== '中国热门头条') throw new Error('中国热门头条栏目没有打开');

const slug = 'rolling-hot-' + article.id;
const cover = await jpeg(article.coverPath, `manual/2026/12/${slug}.jpg`);
const gallery = [];
const galleryCaptions = [];
for (const [index, item] of article.localImages.entries()) {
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
  gallery,
  gallery_captions: galleryCaptions,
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
  const patched = await rest('articles', {method: 'PATCH', query: {id: 'eq.' + existing.id, updated_at: 'eq.' + existing.updated_at}, body: row});
  const saved = Array.isArray(patched) ? patched[0] : patched;
  if (!saved?.id || saved.title !== article.title) throw new Error(slug + ' 改稿没有写上');
  console.log(JSON.stringify({slug, result: 'rewritten', han: article.han, path: existing.publication_path}, null, 2));
} else {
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
  console.log(JSON.stringify({slug, result: 'published', han: article.han, path: check.publication_path, url: check.canonical_url}, null, 2));
}
