const moves = [
  {slug: 'rolling-hot-2136837592293204161', mustInclude: '王华杰'},
  {slug: 'rolling-hot-2137159453934031245', mustInclude: '任珠峰'},
  {slug: 'rolling-hot-2137121308488155404', mustInclude: '黄奇帆', title: '重庆市原市长黄奇帆接受审查调查'},
];
const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');
const headers = {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation'};

async function read(table, params) {
  const url = new URL('/rest/v1/' + table, base);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const response = await fetch(url, {headers});
  const text = await response.text();
  if (!response.ok) throw new Error('读取失败 ' + response.status + ' ' + text.slice(0, 240));
  return JSON.parse(text);
}

const [category] = await read('categories', {
  select: 'id,name,slug,is_active',
  slug: 'eq.china-politics',
  is_active: 'eq.true',
  limit: '1',
});
if (!category?.id || category.name !== '中国政治') throw new Error('中国政治栏目不可用');

const results = [];
for (const move of moves) {
  const [article] = await read('articles', {
    select: 'id,title,category_name,category_id,primary_section,publication_path,metadata,updated_at',
    slug: 'eq.' + move.slug,
    limit: '1',
  });
  if (!article?.id || !String(article.title || '').includes(move.mustInclude)) {
    throw new Error('稿件对不上 ' + move.slug + ' ' + (article?.title || '缺失'));
  }
  const placed = article.category_name === '中国政治'
    && article.primary_section === 'china-politics'
    && article.metadata?.human_category_override === '中国政治'
    && (!move.title || article.title === move.title);
  if (placed) {
    results.push({slug: move.slug, result: 'unchanged', title: article.title, path: article.publication_path});
    continue;
  }
  const writeUrl = new URL('/rest/v1/articles', base);
  writeUrl.searchParams.set('id', 'eq.' + article.id);
  writeUrl.searchParams.set('updated_at', 'eq.' + article.updated_at);
  const savedResponse = await fetch(writeUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      ...(move.title && article.title !== move.title ? {title: move.title, seo_title: move.title + '｜唐人日报'} : {}),
      category_id: category.id,
      category_name: '中国政治',
      primary_section: 'china-politics',
      metadata: {
        ...(article.metadata || {}),
        human_category_override: '中国政治',
        human_category_override_updated_at: new Date().toISOString(),
        ...(move.title ? {designated_title: move.title} : {}),
      },
    }),
  });
  const savedText = await savedResponse.text();
  if (!savedResponse.ok) throw new Error('改栏目失败 ' + savedResponse.status + ' ' + savedText.slice(0, 400));
  const saved = JSON.parse(savedText);
  if (!saved.length) throw new Error(move.slug + ' 稿件已被其他人改过');
  const row = saved[0];
  if (row.category_name !== '中国政治' || row.primary_section !== 'china-politics') {
    throw new Error('栏目未改成中国政治，数据库仍是 ' + row.category_name + ' / ' + row.primary_section);
  }
  results.push({slug: move.slug, result: row.category_name, section: row.primary_section, title: row.title, path: row.publication_path});
}
console.log(JSON.stringify(results, null, 2));
