const slug = 'rolling-hot-2136402525003874666';
const gallery = [
  'https://pbs.twimg.com/media/HaYGxUibcAAnl77.jpg',
  'https://pbs.twimg.com/media/HaYGxUfboAABjUz.jpg',
  'https://pbs.twimg.com/media/HaYGxUiaoAAljNd.jpg',
];
const gallery_captions = [
  '2026年11月4日18时02分，微信转出8000元，尚未确认收款。姓名已打码。',
  '10月6日，蓝色多瑙河写9号出发德国慕尼黑还有两个位置。电话已打码。',
  '广告撤下之后，只剩这一句：请不要触碰我的底线。',
];

const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');
const headers = {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation'};
const url = new URL('/rest/v1/articles', base);
url.searchParams.set('slug', 'eq.' + slug);
url.searchParams.set('select', 'id,updated_at,metadata,cover_image,content');
const read = await fetch(url, {headers});
if (!read.ok) throw new Error('读取失败 ' + read.status + ' ' + (await read.text()).slice(0, 200));
const rows = await read.json();
if (!rows.length) throw new Error('未找到稿件');
const row = rows[0];
if (!String(row.content || '').includes('全文如下')) throw new Error('正文还不是分层稿，停止改配图');
const writeUrl = new URL('/rest/v1/articles', base);
writeUrl.searchParams.set('id', 'eq.' + row.id);
writeUrl.searchParams.set('updated_at', 'eq.' + row.updated_at);
const savedResponse = await fetch(writeUrl, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({
    metadata: {...(row.metadata || {}), gallery, gallery_captions},
    image_alt: '11月26日蓝色多瑙河招揽页，电话已打码',
  }),
});
const savedText = await savedResponse.text();
if (!savedResponse.ok) throw new Error('改稿失败 ' + savedResponse.status + ' ' + savedText.slice(0, 300));
const saved = JSON.parse(savedText);
if (!saved.length) throw new Error('稿件已被其他人改过');
console.log(JSON.stringify({id: saved[0].id, images: gallery.length + 1}));
