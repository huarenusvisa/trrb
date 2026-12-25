import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const slug = 'rolling-hot-2136470020993790018';
const bytes = await readFile(new URL('./assets/douyin-comment-warning.jpg', import.meta.url));
const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');
const host = new URL(base);
if (host.protocol !== 'https:' || !host.hostname.endsWith('.supabase.co')) throw new Error('图床地址不对');
const path = 'newsroom/douyin-warning-' + createHash('sha256').update(bytes).digest('hex').slice(0, 20) + '.jpg';
const upload = await fetch(host.origin + '/storage/v1/object/article-images/' + path, {
  method: 'POST',
  headers: {authorization: 'Bearer ' + key, apikey: key, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
  body: bytes,
});
if (!upload.ok && upload.status !== 409) throw new Error('上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 180));
const cover = host.origin + '/storage/v1/object/public/article-images/' + path;
const headers = {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation'};
const readUrl = new URL('/rest/v1/articles', base);
readUrl.searchParams.set('slug', 'eq.' + slug);
readUrl.searchParams.set('select', 'id,updated_at,cover_image');
const read = await fetch(readUrl, {headers});
if (!read.ok) throw new Error('读取失败 ' + read.status);
const rows = await read.json();
if (!rows.length) throw new Error('未找到稿件');
const row = rows[0];
const writeUrl = new URL('/rest/v1/articles', base);
writeUrl.searchParams.set('id', 'eq.' + row.id);
writeUrl.searchParams.set('updated_at', 'eq.' + row.updated_at);
const savedResponse = await fetch(writeUrl, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({
    cover_image: cover,
    image_alt: '评论作者问，假装看不见，最后受伤的是谁',
  }),
});
const savedText = await savedResponse.text();
if (!savedResponse.ok) throw new Error('改封面失败 ' + savedResponse.status + ' ' + savedText.slice(0, 240));
const saved = JSON.parse(savedText);
if (!saved.length) throw new Error('稿件已被其他人改过');
console.log(JSON.stringify({id: saved[0].id, cover}));
