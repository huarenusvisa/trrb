// Withdraw copy that is off the desk or repeats the same event.
import crypto from 'node:crypto';
const titles = [
  '移民上诉委员会推翻下级判决，确认欧盟甲烷减排法规延期合法性',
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
      const postUrl = `https://api.x.com/2/tweets/${row.post_id}`;
      const tokenRes = await fetch(new URL('/rest/v1/rpc/social_x_read_tokens', base), {method:'POST', headers, body:'{}'});
      const token = tokenRes.ok ? await tokenRes.json() : null;
      let status = 0;
      if (token && token.access_token) {
        const del = await fetch(postUrl, {method:'DELETE', headers:{Authorization:`Bearer ${token.access_token}`}});
        status = del.status;
        if (del.ok || del.status === 404) {
          removed.push({platform:'x', post_id:row.post_id});
          continue;
        }
      }
      const authorization = oauth1Header('DELETE', postUrl);
      if (authorization) {
        const del = await fetch(postUrl, {method:'DELETE', headers:{Authorization:authorization}});
        status = del.status;
        if (del.ok || del.status === 404) {
          removed.push({platform:'x', post_id:row.post_id});
          continue;
        }
      }
      console.log(JSON.stringify({platform:'x', post_id:row.post_id, delete:'failed', status}));
      continue;
    } else if (row.platform === 'facebook') {
      const pageToken = process.env.FB_PAGE_ACCESS_TOKEN;
      if (!pageToken) {
        console.log(JSON.stringify({platform:'facebook', post_id:row.post_id, delete:'failed', status:'no-auth'}));
        continue;
      }
      const del = await fetch(`https://graph.facebook.com/v27.0/${encodeURIComponent(row.post_id)}`, {
        method:'DELETE', headers:{Authorization:`Bearer ${pageToken}`},
      });
      if (!del.ok && del.status !== 404) {
        console.log(JSON.stringify({platform:'facebook', post_id:row.post_id, delete:'failed', status:del.status}));
        continue;
      }
      removed.push({platform:'facebook', post_id:row.post_id});
    }
  }
  return removed;
}

function oauth1Header(method, url) {
  const key = process.env.X_API_KEY;
  const keySecret = process.env.X_API_SECRET;
  const token = process.env.X_ACCESS_TOKEN;
  const tokenSecret = process.env.X_ACCESS_TOKEN_SECRET;
  if (!key || !keySecret || !token || !tokenSecret) return '';
  const enc = encodeURIComponent;
  const oauth = {
    oauth_consumer_key:key,
    oauth_nonce:crypto.randomBytes(16).toString('hex'),
    oauth_signature_method:'HMAC-SHA1',
    oauth_timestamp:String(Math.floor(Date.now()/1000)),
    oauth_token:token,
    oauth_version:'1.0',
  };
  const param = Object.keys(oauth).sort().map((name) => `${enc(name)}=${enc(oauth[name])}`).join('&');
  const base = `${method.toUpperCase()}&${enc(url)}&${enc(param)}`;
  const signature = crypto.createHmac('sha1', `${enc(keySecret)}&${enc(tokenSecret)}`).update(base).digest('base64');
  return 'OAuth ' + Object.entries({...oauth, oauth_signature:signature}).map(([name, value]) => `${enc(name)}="${enc(value)}"`).join(', ');
}
