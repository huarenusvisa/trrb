// Withdraw copy that is off the desk or repeats the same event.
const titles = [
  '有帖文称中国若再爆新冠疫情，应提前备足物资并科学防护',
  '美国众议院全票通过芯片出口管制法案，等待总统签署生效',
  '美国众议院全票通过限制向中国出口最先进AI芯片法案，送总统签字',
  '黎巴嫩逮捕九名前官员调查贝鲁特港爆炸案',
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
  url.searchParams.set('status', 'eq.published');
  const found = await fetch(url, {headers});
  if (!found.ok) throw new Error(`读取失败 ${found.status}`);
  const rows = await found.json();
  for (const row of rows) {
    const update = await fetch(new URL(`/rest/v1/articles?id=eq.${row.id}`, base), {
      method:'PATCH', headers, body:JSON.stringify({status:'draft', visibility:'private'}),
    });
    const body = await update.text();
    if (!update.ok) throw new Error(`撤回失败 ${update.status} ${body.slice(0,300)}`);
    held.push({id:row.id, title:row.title, published_at:row.published_at});
  }
}
console.log(JSON.stringify({held:held.length, rows:held}));
if (held.length !== titles.length) throw new Error(`应撤回${titles.length}篇，实际${held.length}篇`);
