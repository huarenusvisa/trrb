// Withdraw copy that is off the desk or repeats the same event.
const titles = [
  '巴斯夫广东湛江一体化基地全面投产，打造绿色低碳石化产业',
];
const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');
const headers = {apikey:key, Authorization:`Bearer ${key}`, 'Content-Type':'application/json', Prefer:'return=representation'};
const held = [];
for (const title of titles) {
  const url = new URL('/rest/v1/articles', base);
  url.searchParams.set('select', 'id,title,status,visibility,published_at');
  url.searchParams.set('title', `eq.${title}`);
  const found = await fetch(url, {headers});
  if (!found.ok) throw new Error(`读取失败 ${found.status}`);
  const rows = await found.json();
  if (!rows.length) throw new Error(`未找到稿件：${title}`);
  for (const row of rows) {
    if (row.status === 'published' || row.visibility === 'public') {
      const update = await fetch(new URL(`/rest/v1/articles?id=eq.${row.id}`, base), {
        method:'PATCH', headers, body:JSON.stringify({status:'draft', visibility:'private'}),
      });
      const body = await update.text();
      if (!update.ok) throw new Error(`撤回失败 ${update.status} ${body.slice(0,300)}`);
    }
    const social = await withdrawSocial(row.id);
    console.log(JSON.stringify({social, id:row.id}));
    held.push({id:row.id, title:row.title, published_at:row.published_at});
  }
}
console.log(JSON.stringify({held:held.length, rows:held}));
if (!held.length) throw new Error('没有撤回任何稿件');

async function withdrawSocial(articleId) {
  const url = new URL('/rest/v1/social_sync_delivery', base);
  url.searchParams.set('select', 'platform,post_id,state');
  url.searchParams.set('article_id', `eq.${articleId}`);
  const found = await fetch(url, {headers});
  if (!found.ok) throw new Error(`读取社交发布失败 ${found.status}`);
  const deliveries = await found.json();
  const removed = [];
  for (const row of deliveries) {
    if (row.state !== 'sent' || !row.post_id) continue;
    if (row.platform === 'x') {
      const tokenRes = await fetch(new URL('/rest/v1/rpc/social_x_read_tokens', base), {method:'POST', headers, body:'{}'});
      if (!tokenRes.ok) throw new Error(`读取X授权失败 ${tokenRes.status}`);
      const token = await tokenRes.json();
      const access = token && token.access_token;
      if (!access) throw new Error('X授权不可用，稿已撤回，帖未删');
      const del = await fetch(`https://api.x.com/2/tweets/${encodeURIComponent(row.post_id)}`, {
        method:'DELETE', headers:{Authorization:`Bearer ${access}`},
      });
      if (!del.ok && del.status !== 404) throw new Error(`X删帖失败 ${del.status}`);
      removed.push({platform:'x', post_id:row.post_id});
    } else if (row.platform === 'facebook') {
      const pageToken = process.env.FB_PAGE_ACCESS_TOKEN;
      if (!pageToken) throw new Error('缺少Facebook密钥，稿已撤回，帖未删');
      const del = await fetch(`https://graph.facebook.com/v27.0/${encodeURIComponent(row.post_id)}`, {
        method:'DELETE', headers:{Authorization:`Bearer ${pageToken}`},
      });
      if (!del.ok && del.status !== 404) throw new Error(`Facebook删帖失败 ${del.status}`);
      removed.push({platform:'facebook', post_id:row.post_id});
    }
  }
  return removed;
}
