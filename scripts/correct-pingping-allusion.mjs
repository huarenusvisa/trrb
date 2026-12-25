import {verifiedDisciplineDraft} from './rolling-news.mjs';

const slug = 'rolling-hot-2136500015241826813';
const d = verifiedDisciplineDraft('2136500015241826813');
const han = text => (String(text).match(/\p{Script=Han}/gu) || []).length;
const count = han(d.body);
if (count < 400 || count > 1500) throw new Error('平平淡淡稿' + count + '字');
if (!d.title.includes('习近平') || !d.body.includes('影射的就是习近平')) throw new Error('稿子没有写明影射');
const imageAlt = '苹苹诞诞读作平平淡淡，朋友圈随后被停止使用';
const gallery = [
  'https://pbs.twimg.com/media/HaZfVDvaAAAx769.jpg',
  'https://pbs.twimg.com/media/HaZfp1vbsAALfCp.jpg',
];
const galleryCaptions = [
  '群聊和朋友圈被限制，2027年1月1日17时31分后可解除',
  '配文写朕不许你们过圣诞节，圣诞帽是后贴的，影射习近平',
];

const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');
const headers = {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation'};
const url = new URL('/rest/v1/articles', base);
url.searchParams.set('slug', 'eq.' + slug);
url.searchParams.set('select', 'id,title,content,metadata,updated_at');
const read = await fetch(url, {headers});
if (!read.ok) throw new Error('读取失败 ' + read.status + ' ' + (await read.text()).slice(0, 200));
const rows = await read.json();
if (!rows.length) throw new Error('未找到苹苹诞诞稿');
const row = rows[0];
if (row.title === d.title && String(row.content || '').includes('影射的就是习近平')) {
  console.log(JSON.stringify({slug, result: 'unchanged', han: han(row.content)}));
} else {
  const writeUrl = new URL('/rest/v1/articles', base);
  writeUrl.searchParams.set('id', 'eq.' + row.id);
  writeUrl.searchParams.set('updated_at', 'eq.' + row.updated_at);
  const savedResponse = await fetch(writeUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      title: d.title,
      summary: d.summary,
      content: d.body,
      seo_title: d.title + '｜唐人日报',
      seo_description: d.summary,
      keywords: d.tags,
      seo_keywords: d.tags.join(','),
      image_alt: imageAlt,
      metadata: {...(row.metadata || {}), body_han: count, gallery, gallery_captions: galleryCaptions, allusion: 'xi-pingpingdandan'},
    }),
  });
  const savedText = await savedResponse.text();
  if (!savedResponse.ok) throw new Error('改稿失败 ' + savedResponse.status + ' ' + savedText.slice(0, 300));
  const saved = JSON.parse(savedText);
  if (!saved.length) throw new Error('稿件已被其他人改过');
  console.log(JSON.stringify({slug, result: saved[0].title, han: count}));
}
