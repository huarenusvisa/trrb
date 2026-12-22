const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

const COVER = 'https://fwiznbpsqkfgkvyznebz.supabase.co/storage/v1/object/public/article-images/manual/2026/12/1796316247823-ef90c69c-a461-49df-91f8-8a8c8d9c10e7.webp';
const FILTER = '(title.ilike.*BIA*,summary.ilike.*BIA*,title.ilike.*移民上诉委员会*,summary.ilike.*移民上诉委员会*,title.ilike.*移民上訴委員會*,summary.ilike.*移民上訴委員會*,title.ilike.*Board of Immigration Appeals*,summary.ilike.*Board of Immigration Appeals*)';

function isBia(row) {
  if (row.status !== 'published' || row.visibility !== 'public') return false;
  return /(?:^|[^a-z])BIA(?=$|[^a-z])|移民上诉委员会|移民上訴委員會|Board\s+of\s+Immigration\s+Appeals/i.test([row.title, row.summary].join(' '));
}

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const changed = [];
const failed = [];
let seen = 0;
let already = 0;
for (let offset = 0; offset < 5000; offset += 100) {
  const rows = await rest('articles', {
    query: {
      select: 'id,title,summary,cover_image,status,visibility',
      status: 'eq.published',
      visibility: 'eq.public',
      or: FILTER,
      order: 'published_at.desc.nullslast,id.desc',
      limit: '100',
      offset: String(offset),
    },
  });
  if (!Array.isArray(rows) || !rows.length) break;
  for (const row of rows) {
    if (!isBia(row)) continue;
    seen += 1;
    if (row.cover_image === COVER) { already += 1; continue; }
    try {
      await rest('articles', {
        method: 'PATCH',
        query: {id: `eq.${row.id}`},
        body: {cover_image: COVER},
        prefer: 'return=minimal',
      });
      changed.push(row.title);
    } catch (error) {
      failed.push({title: row.title, error: error.message});
    }
  }
  if (rows.length < 100) break;
}
console.log(JSON.stringify({seen, already, changed: changed.length, failed: failed.length, titles: changed, errors: failed.slice(0, 12)}, null, 2));
if (failed.length) process.exitCode = 1;
