import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const articles = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'china-bia-precedents.json'), 'utf8'));
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
const COVER = 'https://fwiznbpsqkfgkvyznebz.supabase.co/storage/v1/object/public/article-images/manual/2026/12/1796316247823-ef90c69c-a461-49df-91f8-8a8c8d9c10e7.webp';

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : null;
}

const categories = await rest('categories', {query: {select: 'id,name,slug', slug: 'eq.iceandpolice', limit: '1'}});
const category = categories?.[0];
if (!category?.id) throw new Error('找不到 iceandpolice 栏目');

const published = [];
const skipped = [];
for (const article of articles) {
  const queries = [
    {source_post_id: `eq.${article.post}`},
    {title: `eq.${article.title}`},
    {source_url: `eq.${article.pdf}`},
  ];
  let dup = [];
  for (const query of queries) {
    const rows = await rest('articles', {query: {select: 'id,title,source_post_id,canonical_url', ...query, limit: '1'}});
    if (Array.isArray(rows) && rows.length) { dup = rows; break; }
  }
  if (Array.isArray(dup) && dup.length) {
    const existing = await rest('articles', {query: {select: 'id,metadata', id: `eq.${dup[0].id}`, limit: '1'}});
    const metadata = {...(existing?.[0]?.metadata || {}), human_category_override: category.name};
    const saved = await rest('articles', {
      method: 'PATCH',
      query: {id: `eq.${dup[0].id}`},
      body: {
        title: article.title,
        summary: article.summary,
        content: article.content,
        image_alt: article.title,
        seo_title: `${article.title}｜唐人日报`,
        seo_description: article.summary,
        category_id: category.id,
        category_name: category.name,
        primary_section: 'iceandpolice',
        metadata,
      },
      prefer: 'return=representation',
    });
    const live = Array.isArray(saved) ? saved[0] : saved;
    published.push({title: article.title, id: dup[0].id, url: live?.canonical_url || dup[0].canonical_url || '', updated: true});
    console.log('retitle', article.title, dup[0].id);
    continue;
  }
  const row = {
    title: article.title,
    summary: article.summary,
    slug: article.post,
    author: '唐人日报编辑部',
    status: 'published',
    visibility: 'public',
    published_at: new Date().toISOString(),
    category_id: category.id,
    category_name: category.name,
    primary_section: 'iceandpolice',
    content: article.content,
    image_alt: article.title,
    cover_image: COVER,
    seo_title: `${article.title}｜唐人日报`,
    seo_description: article.summary,
    seo_keywords: article.keywords,
    keywords: article.keywords.split(','),
    automation_source: 'rolling-us',
    source_platform: 'doj_eoir',
    source_account: 'DOJ_EOIR',
    source_name: '美国司法部移民审查执行办公室',
    source_url: article.pdf,
    source_created_at: `${article.decision}T16:00:00.000Z`,
    source_post_id: article.post,
    external_id: article.post,
    count_in_ice_stats: false,
    metadata: {
      official_bia_notice: true,
      editorial_depth: 'deep',
      body_han: article.han,
      cite: article.cite,
      decision_date: article.decision,
      nationality: 'China',
      desk: 'china-bia-precedent',
      copy_gate: 'source-review-v2',
      human_category_override: category.name,
    },
  };
  const saved = await rest('articles', {method: 'POST', body: row, prefer: 'return=representation'});
  const live = Array.isArray(saved) ? saved[0] : saved;
  if (!live?.id) throw new Error(`未写入 ${article.title}`);
  published.push({title: article.title, id: live.id, url: live.canonical_url || live.publication_path || ''});
  console.log('published', article.title, live.id, live.canonical_url || live.publication_path || '');
}
console.log(JSON.stringify({published, skipped}, null, 2));
const moved = [];
const moveFailed = [];
async function placeInIce(id, title) {
  const rows = await rest('articles', {query: {select: 'id,metadata,category_name,primary_section', id: `eq.${id}`, limit: '1'}});
  const current = Array.isArray(rows) ? rows[0] : null;
  if (!current) return;
  if (current.category_name !== '美国时政' && current.category_name !== category.name) return;
  const metadata = {...(current.metadata || {}), human_category_override: category.name};
  if (current.category_name === category.name && current.primary_section === 'iceandpolice' && current.metadata?.human_category_override === category.name) return;
  await rest('articles', {
    method: 'PATCH',
    query: {id: `eq.${id}`},
    body: {category_id: category.id, category_name: category.name, primary_section: 'iceandpolice', metadata},
    prefer: 'return=minimal',
  });
  moved.push(title || id);
}
for (const pattern of ['*移民上诉委员会*', '*BIA*']) {
  for (let offset = 0; offset < 800; offset += 100) {
    const rows = await rest('articles', {
      query: {
        select: 'id,title,category_name',
        status: 'eq.published',
        title: `ilike.${pattern}`,
        order: 'published_at.desc',
        limit: '100',
        offset: String(offset),
      },
    });
    if (!Array.isArray(rows) || !rows.length) break;
    for (const row of rows) {
      try {
        await placeInIce(row.id, row.title);
      } catch (error) {
        moveFailed.push({title: row.title, error: error.message});
      }
    }
    if (rows.length < 100) break;
  }
}
for (const id of [
  '208ec695-569d-4daf-9da4-394987cc04f0',
  '51878d86-691d-413d-af2a-7a3ae803eb96',
  '0d71f37e-df8a-412e-ad76-289b57c7b2e5',
  '1067ab2e-3670-4052-8f70-5cacf6952695',
  '4d5d02dc-972e-4d87-b4b7-44f2f7bfd09a',
]) {
  try {
    await placeInIce(id);
  } catch (error) {
    moveFailed.push({title: id, error: error.message});
  }
}
console.log(JSON.stringify({moved: moved.length, moveFailed}, null, 2));
if (!published.length && skipped.length !== articles.length) throw new Error('没有新稿，也没有全部识别为已发布');
if (moveFailed.length) process.exitCode = 1;
