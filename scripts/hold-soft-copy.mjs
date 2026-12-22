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
      const access = await xAccessToken();
      let del = await fetch(`https://api.x.com/2/tweets/${encodeURIComponent(row.post_id)}`, {
        method:'DELETE', headers:{Authorization:`Bearer ${access}`},
      });
      if (del.status === 401) {
        const refreshed = await xAccessToken(true);
        del = await fetch(`https://api.x.com/2/tweets/${encodeURIComponent(row.post_id)}`, {
          method:'DELETE', headers:{Authorization:`Bearer ${refreshed}`},
        });
      }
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

async function xAccessToken(force=false) {
  const tokenRes = await fetch(new URL('/rest/v1/rpc/social_x_read_tokens', base), {method:'POST', headers, body:'{}'});
  if (!tokenRes.ok) throw new Error(`读取X授权失败 ${tokenRes.status}`);
  const token = await tokenRes.json();
  const access = token && token.access_token;
  if (!access) throw new Error('X授权不可用，稿已撤回，帖未删');
  const due = Number(token.expires_at || 0) < Date.now() / 1000 + 300;
  if (!force && !due) return access;
  const client = process.env.X_CLIENT_ID;
  const secret = process.env.X_CLIENT_SECRET;
  if (!client || !secret || !token.refresh_token) throw new Error('X授权已过期，稿已撤回，帖未删');
  const refreshed = await fetch('https://api.x.com/2/oauth2/token', {
    method:'POST',
    headers:{
      Authorization:`Basic ${Buffer.from(`${client}:${secret}`).toString('base64')}`,
      'Content-Type':'application/x-www-form-urlencoded',
    },
    body:new URLSearchParams({grant_type:'refresh_token', refresh_token:token.refresh_token}),
  });
  if (!refreshed.ok) throw new Error(`X刷新授权失败 ${refreshed.status}`);
  const result = await refreshed.json();
  const saved = {
    identity:token.identity,
    access_token:result.access_token,
    refresh_token:result.refresh_token || token.refresh_token,
    expires_at:Date.now() / 1000 + Number(result.expires_in || 7200),
  };
  const save = await fetch(new URL('/rest/v1/rpc/social_x_save_tokens', base), {
    method:'POST', headers, body:JSON.stringify({payload:saved}),
  });
  if (!save.ok) throw new Error(`保存X授权失败 ${save.status}`);
  return saved.access_token;
}
