import fs from 'node:fs';
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
if (!base || !key) throw new Error('缺少数据库密钥');
const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation'
};
const articles = JSON.parse(fs.readFileSync(new URL('./desk-fill-20261221.json', import.meta.url), 'utf8'));
const now = new Date().toISOString();
let failed = 0;
for (const article of articles) {
  const lookup = await fetch(`${base}/rest/v1/articles?select=id,title&title=eq.${encodeURIComponent(article.title)}&limit=1`, { headers });
  const existing = await lookup.json();
  if (!lookup.ok) {
    console.log('lookup', lookup.status, article.title, JSON.stringify(existing).slice(0, 200));
    failed += 1;
    continue;
  }
  if (Array.isArray(existing) && existing.length) {
    console.log('skip', article.title);
    continue;
  }
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  if (article.event_date !== today) {
    console.log('旧闻不发', article.title, article.event_date, 'today', today);
    failed += 1;
    continue;
  }
  const body = {
    title: article.title,
    slug: article.slug,
    content: String(article.content).trim(),
    summary: article.summary,
    category_id: article.category_id,
    category_name: article.category_name,
    seo_keywords: article.seo_keywords,
    seo_title: article.title,
    seo_description: article.summary,
    author: 'Tang Ren Daily',
    source_name: article.source_name,
    source_url: article.source_url,
    status: 'published',
    visibility: 'public',
    published_at: now,
    event_date: article.event_date,
    automation_source: 'desk-fill-20261221'
  };
  const res = await fetch(`${base}/rest/v1/articles`, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = await res.text();
  console.log(res.status, article.title, text.slice(0, 220));
  if (!res.ok) failed += 1;
}
if (failed) process.exit(1);
