import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const here = dirname(fileURLToPath(import.meta.url));

const desks = {
  hot: { id: '51c8c971-8111-4cff-8c95-befb3c979e10', name: '中国热门头条', section: 'hot-headlines' },
  politics: { id: '006d2e42-8726-48e8-835a-615275ef7d74', name: '中国政治', section: 'china-politics' },
  us: { id: 'f20b9d85-f61a-4024-99fd-607e90481051', name: '美国时政', section: 'us-politics' },
  ice: { id: 'b8ef8f98-8387-4387-ac1c-9790a02b5283', name: 'ICE执法与警情', section: 'iceandpolice' },
};

const articles = JSON.parse(await readFile(join(here, 'data/five-each-20261223.json'), 'utf8'));

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

const problems = [];
const seen = new Set();
for (const article of articles) {
  article._han = han(article.content);
  if (seen.has(article.slug)) problems.push(`重复slug ${article.slug}`);
  seen.add(article.slug);
  if (!desks[article.desk]) problems.push(`栏目 ${article.slug}`);
  if (article._han < 400 || article._han > 1500) problems.push(`${article.slug} ${article._han}`);
  if (article.keywords.length !== 5) problems.push(`关键词 ${article.slug}`);
  if (!article.content.startsWith('唐人日报12月23日报道')) problems.push(`日期 ${article.slug}`);
  if (/[？?]/.test(article.title) || /为何|为什么|引发关注|争议/.test(article.title)) problems.push(`标题 ${article.slug}`);
  if (/未经证实|来源显示/.test(article.content)) problems.push(`用词 ${article.slug}`);
  if (!/中国|美国|特朗普|中共|习近平/.test(`${article.title}${article.summary}${article.content}`)) problems.push(`范围 ${article.slug}`);
}
if (process.argv.includes('--check')) {
  for (const article of articles) console.log(`${article._han}\t${article.desk}\t${article.slug}`);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  process.exit(0);
}
if (problems.length) throw new Error(problems.join('; '));
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

async function rest(table, { method = 'GET', query = {}, body, prefer = 'return=representation' } = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

async function coverOf(item) {
  try {
    let bytes;
    let type = 'image/jpeg';
    if (String(item.image).startsWith('http')) {
      const response = await fetch(item.image, { headers: { 'User-Agent': 'Mozilla/5.0 TangrenDaily/1.0' } });
      if (!response.ok) return item.image;
      bytes = Buffer.from(await response.arrayBuffer());
      type = response.headers.get('content-type') || 'image/jpeg';
    } else {
      bytes = await readFile(join(here, item.image));
    }
    if (bytes.length < 2000) return String(item.image).startsWith('http') ? item.image : '';
    const ext = type.includes('png') ? 'png' : 'jpg';
    const path = `manual/2026/12/${item.slug}.${ext}`;
    const upload = await fetch(`${base}/storage/v1/object/article-images/${path}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': type.split(';')[0], 'x-upsert': 'true' },
      body: bytes,
    });
    if (!upload.ok) return String(item.image).startsWith('http') ? item.image : '';
    return `${base}/storage/v1/object/public/article-images/${path}`;
  } catch {
    return String(item.image).startsWith('http') ? item.image : '';
  }
}

for (const article of articles) {
  const desk = desks[article.desk];
  const found = await rest('articles', { query: { select: 'id,metadata', slug: `eq.${article.slug}`, limit: '1' } });
  const current = Array.isArray(found) ? found[0] : null;
  const cover = await coverOf(article);
  if (!cover) throw new Error(`封面失败 ${article.slug}`);
  const metadata = {
    ...(current?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: desk.name,
    desk: 'five-each-20261223',
    editorial_depth: 'ordinary',
    body_han: article._han,
    freshness_event_date: article.eventDate,
    freshness_source_url: article.sourceUrl,
    dateline: '唐人日报12月23日报道',
  };
  const row = {
    title: article.title,
    summary: article.summary,
    content: article.content,
    image_alt: article.imageAlt,
    cover_image: cover,
    seo_title: `${article.title}｜唐人日报`,
    seo_description: article.summary,
    seo_keywords: article.keywords.join(','),
    keywords: article.keywords,
    category_id: desk.id,
    category_name: desk.name,
    primary_section: desk.section,
    source_name: article.sourceName,
    source_url: '',
    publication_path: `/${desk.section}/${article.slug}`,
    metadata,
  };
  let id = current?.id;
  if (id) {
    await rest('articles', { method: 'PATCH', query: { id: `eq.${id}` }, body: row, prefer: 'return=minimal' });
  } else {
    const inserted = await rest('articles', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        ...row,
        slug: article.slug,
        author: '唐人日报编辑部',
        status: 'published',
        visibility: 'public',
        published_at: new Date().toISOString(),
        automation_source: 'five-each-20261223',
        source_platform: 'web',
      },
    });
    id = (Array.isArray(inserted) ? inserted[0] : inserted)?.id;
  }
  console.log(`${article.desk}\t${article._han}\t${id}\t/${desk.section}/${article.slug}`);
}
