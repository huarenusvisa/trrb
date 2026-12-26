const slug = 'rolling-hot-2136837592293204161';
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

const [article] = await read('articles', {
  select: 'id,title,category_name,category_id,primary_section,publication_path,metadata,updated_at',
  slug: 'eq.' + slug,
  limit: '1',
});
if (!article?.id) throw new Error('未找到王华杰稿');
const [category] = await read('categories', {
  select: 'id,name,slug,is_active,auto_publish',
  slug: 'eq.china-politics',
  is_active: 'eq.true',
  limit: '1',
});
if (!category?.id || category.name !== '中国政治') throw new Error('中国政治栏目不可用');

const placed = article.category_name === '中国政治'
  && article.primary_section === 'china-politics'
  && article.metadata?.human_category_override === '中国政治';
if (placed) {
  console.log(JSON.stringify({slug, result: 'unchanged', path: article.publication_path}));
} else {
  const writeUrl = new URL('/rest/v1/articles', base);
  writeUrl.searchParams.set('id', 'eq.' + article.id);
  writeUrl.searchParams.set('updated_at', 'eq.' + article.updated_at);
  const savedResponse = await fetch(writeUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      category_id: category.id,
      category_name: '中国政治',
      primary_section: 'china-politics',
      metadata: {
        ...(article.metadata || {}),
        human_category_override: '中国政治',
        human_category_override_updated_at: new Date().toISOString(),
      },
    }),
  });
  const savedText = await savedResponse.text();
  if (!savedResponse.ok) throw new Error('改栏目失败 ' + savedResponse.status + ' ' + savedText.slice(0, 400));
  const saved = JSON.parse(savedText);
  if (!saved.length) throw new Error('稿件已被其他人改过');
  const row = saved[0];
  if (row.category_name !== '中国政治' || row.primary_section !== 'china-politics') {
    throw new Error('栏目未改成中国政治，数据库仍是 ' + row.category_name + ' / ' + row.primary_section);
  }
  console.log(JSON.stringify({slug, result: row.category_name, section: row.primary_section, path: row.publication_path}));
}
