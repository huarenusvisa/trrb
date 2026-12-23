const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const slugs = ['rolling-hot-2135660935180398705', 'rolling-hot-2135656657010995280'];
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const hiddenAt = new Date().toISOString();
const results = [];
for (const slug of slugs) {
  const rows = await rest('articles', {query: {select: 'id,title,status', slug: `eq.${slug}`, limit: '1'}});
  const current = Array.isArray(rows) ? rows[0] : null;
  if (!current?.id) {
    results.push({slug, missing: true});
    continue;
  }
  await rest('articles', {
    method: 'PATCH',
    query: {id: `eq.${current.id}`},
    prefer: 'return=minimal',
    body: {status: 'draft', visibility: 'private', hidden_at: hiddenAt},
  });
  results.push({slug, id: current.id, hidden: true, title: current.title});
}
console.log(JSON.stringify(results, null, 2));
