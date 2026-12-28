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
  title: '杭州延安路工联CC车辆冲上人行道，庆春至解放封路',
  summary: '12月28日下午，杭州延安路工联CC附近一辆车不减速冲上人行道撞人。高德地图显示，延安路庆春路到解放路已经封路，过往车辆绕行。',
  tags: ['杭州', '延安路', '工联CC', '封路', '人行道'],
  imageAlt: '杭州延安路一辆车冲上人行道，路人围在车旁',
  coverPath: asset('yanan-cover.jpg'),
  localImages: [
    {path: asset('yanan-map.jpg'), caption: '高德地图显示延安路庆春路到解放路已经封路'},
  ],
  content: `唐人日报12月28日讯：12月28日下午，杭州延安路工联CC附近发生重大交通事故。一辆车冲上人行道，没有减速，撞进人行道上的人群。车停在店门口，车头已经离开机动车道。人行道上有人被撞倒，躺在车旁，路人围上来，有人举起手机拍。

高德地图同时把延安路庆春路到解放路标成封路，请过往车辆绕行。工联CC就在这一段旁边。封的是庆春路到解放路，不是整条延安路。已经开到附近的车要改道，不能再从庆春路直接开到解放路。

车是斜着冲上去的，速度没有先掉下来。人行道本来是走路的地方，这辆车直接开了上去。倒地的人还在车轮边上，围观的人站在橱窗外面。到最后这辆车都没有减速。事故是又一次开车报复社会：车不停，人让不开，人行道成了撞人的地方。

下午的延安路是杭州中心的商业街，工联CC门口人本来就多。车从机动车道冲上来，人行道上的人被撞倒，有人躺在车侧。围观的人挤在店门外，没有人把车拦下。到发稿时，庆春路到解放路仍按封路绕行。工联CC门口的人行道上，车已经停住，人还倒着。工联CC、庆春路、解放路连在同一条延安路上。车停在店门口，不在马路中间。高德让过路的车改道，人还围在这辆已经停下的车旁边。`,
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
