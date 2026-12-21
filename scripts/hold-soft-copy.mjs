// Withdraw today's soft releases and meeting echoes that have no new fact.
const titles = [
  '四家中企计划登陆港交所，优艾智合拟融资超100,000,000美元',
  '坦桑尼亚码头建设项目吸纳400多当地工人，中方提供培训提升技能',
  '辽宁舰航母完成两月远海训练，创中国海军海上部署纪录',
  '湖南省委书记王志军主持会议，通报处分',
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
