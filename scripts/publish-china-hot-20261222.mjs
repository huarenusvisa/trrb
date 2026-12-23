const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

const article = {
  slug: 'taizhou-huangyan-car-blast-20261222',
  title: '浙江台州黄岩一轿车爆燃，消防称21日已处置',
  summary: '12月21日台州黄岩一辆白色轿车路边爆燃，消防称已经处置，公安暂不接受采访。网传男子带三个煤气罐赴约后身亡，感情纠纷和干警冻结公司尚未见通报。',
  keywords: ['台州黄岩', '轿车爆燃', '消防处置', '煤气罐', '网传'],
  image: 'https://inews.gtimg.com/news_ls/O0ONYWfZpPViFXZWr5edCpIkYlqTCqYNNmSlnHjN0UAa4AA/0',
  imageAlt: '行车记录仪拍下的台州黄岩白色轿车起火画面，不是官方现场照片。',
  sourceName: '红星新闻',
  sourceUrl: 'https://www.163.com/dy/article/LEON9TSA051492T3.html',
  content: `12月21日，浙江台州黄岩区一辆停在路边的白色轿车突然爆燃。红星新闻看到的现场视频里，车内先发出燃爆声，车门被炸开，后面的车立刻后退。另一个角度显示，燃爆之后车子迅速起火，消防到场把火扑灭。

红星新闻把多个视频交给当地消防核实。消防说，这是21日的警情，人已经到过现场并处置完。记者再打台州市公安局黄岩区分局，接线人员表示暂不接受采访，后续如果通报，会发在官方平台。到22日，分局没有公布起火原因，也没有说车上有几个人、有没有人伤亡。

新京报我们视频同一天发出行车记录仪画面，写的是轿车爆燃、车门被炸开、随后腾起火球。公开报道目前能核对的是：事发在黄岩区塔院头路与世纪大道辅路交叉口附近，时间是21日，消防已经处置，公安还没有通报。

同一天，社交平台上的帖文把现场写成黄岩吾悦广场门口。帖文称，一名原有千万身家的男子被隐婚三年的女友陆续掏空一千多万，女友外面还有一名干警。事情被发现后，这名干警把他仅有的公司冻结。21日他约对方到广场谈事，车里放了三个煤气罐。对方带着丈夫来了又很快离开，男子随后引爆，人死在车里。原帖写明这些细节来自网友爆料。

红星新闻和新京报的核实稿都没有写吾悦广场、三个煤气罐、感情纠纷和干警冻结公司，也没有确认死亡。两处地点是不是同一辆车，现有通报对不上。公安分局说了暂不接受采访。在官方说明出来之前，广场、煤气罐数量、钱款和职务冻结只能按网传写，不能写成已经查实的案情。能够确认的仍是：黄岩有一辆轿车在21日爆燃起火，消防到过现场。`,
};

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 700)}`);
  return text ? JSON.parse(text) : null;
}

const count = han(article.content);
if (count < 400 || count > 1500) throw new Error(`汉字 ${count}，不在400到1500`);
if (article.keywords.length !== 5) throw new Error('关键词不是5个');
let cover = article.image;
try {
  const response = await fetch(article.image, {headers: {'User-Agent': 'Mozilla/5.0 TangrenDaily/1.0'}});
  if (response.ok) {
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length >= 2000) {
      const type = response.headers.get('content-type') || 'image/jpeg';
      const ext = type.includes('png') ? 'png' : 'jpg';
      const path = `manual/2026/12/${article.slug}.${ext}`;
      const upload = await fetch(`${base}/storage/v1/object/article-images/${path}`, {
        method: 'POST',
        headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': type.split(';')[0], 'x-upsert': 'true'},
        body: bytes,
      });
      if (upload.ok) cover = `${base}/storage/v1/object/public/article-images/${path}`;
    }
  }
} catch {}
const found = await rest('articles', {query: {select: 'id,metadata', slug: `eq.${article.slug}`, limit: '1'}});
const current = Array.isArray(found) ? found[0] : null;
const metadata = {
  ...(current?.metadata || {}),
  copy_gate: 'source-review-v2',
  human_category_override: '中国热门头条',
  desk: 'china-hot-20261222',
  editorial_depth: 'standard',
  body_han: count,
  freshness_event_date: '2026-12-21',
  freshness_source_url: article.sourceUrl,
};
const row = {
  title: article.title,
  summary: article.summary,
  content: article.content,
  image_alt: article.imageAlt,
  cover_image: cover,
  seo_title: `${article.title}｜唐人日报`,
  seo_description: article.summary,
  seo_keywords: article.keywords.join(','),
  keywords: article.keywords,
  category_id: '51c8c971-8111-4cff-8c95-befb3c979e10',
  category_name: '中国热门头条',
  primary_section: 'hot-headlines',
  source_name: article.sourceName,
  source_url: article.sourceUrl,
  publication_path: `/hot-headlines/${article.slug}`,
  metadata,
};
if (current?.id) {
  await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, body: row, prefer: 'return=minimal'});
  console.log(JSON.stringify({slug: article.slug, id: current.id, han: count, updated: true}));
} else {
  const inserted = await rest('articles', {
    method: 'POST',
    prefer: 'return=representation',
    body: {...row, slug: article.slug, author: '唐人日报编辑部', status: 'published', visibility: 'public', published_at: new Date().toISOString(), automation_source: 'china-hot-20261222', source_platform: 'web'},
  });
  const id = Array.isArray(inserted) ? inserted[0]?.id : inserted?.id;
  console.log(JSON.stringify({slug: article.slug, id, han: count, updated: false}));
}
