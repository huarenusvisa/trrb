const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');

async function rest(query) {
  const url = new URL(`${base}/rest/v1/news_candidates`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {headers: {apikey: key, Authorization: `Bearer ${key}`}});
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : [];
}

const select = 'id,pipeline,decision,decision_reason,article_id,source_url,source_account,collected_at,processed_at,updated_at,raw_text,raw_payload,ai_payload';
const morning = await rest({
  select,
  article_id: 'is.null',
  collected_at: 'gte.2026-12-27T16:00:00Z',
  decision: 'in.(pending,retry,review_required,ready_for_review,processing)',
  order: 'collected_at.desc',
  limit: '40',
});
const touched = await rest({
  select,
  article_id: 'is.null',
  updated_at: 'gte.2026-12-28T05:00:00Z',
  decision: 'in.(pending,retry,review_required,ready_for_review,processing)',
  order: 'updated_at.desc',
  limit: '40',
});
const seen = new Set();
const rows = [];
for (const row of [...morning, ...touched]) {
  if (seen.has(row.id)) continue;
  seen.add(row.id);
  const payload = row.raw_payload || {};
  const draft = row.ai_payload?.draft || row.ai_payload?.article || {};
  const media = payload.media || payload.img || payload.images || [];
  rows.push({
    id: row.id,
    pipeline: row.pipeline,
    decision: row.decision,
    reason: row.decision_reason,
    account: row.source_account || payload.user || '',
    url: row.source_url || payload.url || '',
    collected_at: row.collected_at,
    updated_at: row.updated_at,
    created_at: payload.created_at || payload.source_created_at || '',
    text: String(row.raw_text || payload.text || '').slice(0, 700),
    media: (Array.isArray(media) ? media : []).slice(0, 4).map((item) => typeof item === 'string' ? item : (item.url || item.media_url || item.preview_image_url || '')),
    draft_title: draft.title || row.ai_payload?.proposed_title || '',
    draft_han: String(draft.body || draft.content || '').length,
  });
}
console.log(JSON.stringify({count: rows.length, rows}, null, 2));
