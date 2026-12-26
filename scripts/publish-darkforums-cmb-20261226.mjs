import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');

const slug = 'rolling-hot-2136729854699868267';
const title = '疑招行下手，叫卖2.3亿招行数据的黑客网站被黑';
const summary = '叫卖所谓2.3亿条招商银行客户数据的暗网论坛DarkForums被改成查封页，署名DLRESV。招行12月25日声明不存在客户信息泄露。页面抬头写的是12月23日，早于这份声明。';
const content = `唐人日报12月26日讯：一家正在叫卖所谓2.3亿条招商银行客户数据的暗网论坛DarkForums，首页被换成一张查封页。页首写着被DLRESV查封，案子已经关闭，论坛已经死了。这不是一份看得到文号的执法公告。页面自己留的名字是DLRESV，旁边则在给另一家论坛PwnForums引路。

售卖的说法出现在12月23日。财新当天报道，境外地下渠道有卖家挂出一套据称属于招商银行的数据，大约2.3亿条，标价780美元，并称里面有姓名、手机号、身份证号、开户行、账户余额和交易记录，还附了今年9月的两笔交易样本。报道写明，这是卖家的说法，监测方标了未经核实。12月25日中午，联合早报引述财新，招行首席科技官周天虹说，已经核实，全部是假数据，否则也不可能只卖780美元。21世纪经济报道同一天写道，招行通过辟谣平台声明，经核查，流传信息和该行真实客户信息不符，不存在客户信息泄露，对相关违法违规行为保留追究法律责任的权利。

12月26日一篇文字把后面写成另一幕：25日下午，银行刚否认完，DarkForums就被人整站倒空。文字说动手的不是联邦调查局，也不是欧洲刑警组织，是同行。它写道，DLRESV把论坛里的库甩了出来，有16.5万个站内用户、19.1万条内部私信、240万行核心数据，还在首页挂了一张看着像执法查封的公告，实际是在给对头论坛拉人。

首页画面上能逐行读到的，和这段文字不是同一套数字。画面大字写DarkForums已经死了，165723个用户，太多人被骗，多年谎话、被做手脚的纠纷和空钱包到此为止。接着写，一个MyBB零日漏洞打开了这个站，110张表，2421652行，310MB。抬头印着2026年12月23日。右侧是PwnForums的广告。下方留给管理员的话，说对方恢复过备份、把时钟拨回去，却没有修好一行SQL错误，这次不会停，会一直把这个论坛清掉，直到自己死去。画面上没有招商银行，也没有哪一家执法机关的正式文号。

有人怀疑是招行动的手，依据只是文字把倒站排在辟谣之后。同一篇文字又写这是同行互黑，不是银行公告。页面抬头的日期是12月23日，招行公开声明是12月25日，先后对不上。2.3亿条到现在仍是卖家的标价。银行说那是假数据，声明写的是不存在客户信息泄露。论坛被谁清空，画面上签名的是DLRESV。银行有没有插手，没有见到证据。`;
const tags = ['招商银行', 'DarkForums', 'DLRESV', '客户信息', '暗网论坛'];
const imageAlt = 'DarkForums首页被改成DLRESV的查封页，一侧是另一家论坛的广告';
const coverSource = 'https://pbs.twimg.com/media/HaZnE6cWMAAQowC.jpg';

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

const count = han(content);
standard.assertPublishTitle(title);
standard.assertReaderBody(content);
const hanCount = standard.assertEditedContent({title, summary, content});
if (hanCount < 400 || hanCount > 1500) throw new Error('汉字' + hanCount + '，不在400到1500');
if (tags.length !== 5) throw new Error('关键词不是5个');
if (!content.includes('2.3')) throw new Error('标题数字没有写进正文');
if (/工行|工商银行/.test(title + summary + content)) throw new Error('银行写成了工行');
if (publicCopyViolation({title, summary, body: content, image_alt: imageAlt, seo_title: title + '｜唐人日报', seo_description: summary, tags}, {user: 'wilming'})) {
  throw new Error('公开稿里还有账号或来源痕迹');
}

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer, Accept: 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 700)}`);
  return text ? JSON.parse(text) : null;
}

const [existing] = await rest('articles', {query: {select: 'id,title,category_name,publication_path', slug: 'eq.' + slug, limit: '1'}});
if (existing?.id) {
  console.log(JSON.stringify({slug, result: 'already', title: existing.title, category: existing.category_name, path: existing.publication_path, han: count}));
  process.exit(0);
}

const [category] = await rest('categories', {query: {select: 'id,name,slug', slug: 'eq.hot-headlines', is_active: 'eq.true', limit: '1'}});
if (!category?.id || category.name !== '中国热门头条') throw new Error('中国热门头条栏目没有打开');

let cover = coverSource;
const image = await fetch(coverSource, {headers: {'User-Agent': 'Mozilla/5.0 TangrenDaily/1.0'}});
if (!image.ok) throw new Error('配图下载失败 ' + image.status);
const bytes = Buffer.from(await image.arrayBuffer());
if (bytes.length < 2000) throw new Error('配图过小');
const path = `manual/2026/12/${slug}.jpg`;
const upload = await fetch(`${base}/storage/v1/object/article-images/${path}`, {
  method: 'POST',
  headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
  body: bytes,
});
if (!upload.ok) throw new Error('配图上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 200));
cover = `${base}/storage/v1/object/public/article-images/${path}`;

const row = {
  title,
  summary,
  content,
  slug,
  author: '唐人日报编辑部',
  status: 'published',
  visibility: 'public',
  published_at: new Date().toISOString(),
  category_id: category.id,
  category_name: '中国热门头条',
  primary_section: 'hot-headlines',
  image_alt: imageAlt,
  cover_image: cover,
  seo_title: title + '｜唐人日报',
  seo_description: summary,
  seo_keywords: tags.join(','),
  keywords: tags,
  automation_source: 'rolling-hot',
  source_platform: 'x',
  source_account: '@wilming',
  source_name: 'wilming',
  source_url: 'https://x.com/wilming/status/2136729854699868267',
  source_created_at: '2026-12-26T07:44:30.000Z',
  source_post_id: '2136729854699868267',
  external_id: 'rolling:2136729854699868267',
  metadata: {
    copy_gate: 'source-review-v2',
    human_category_override: '中国热门头条',
    desk_topic: 'hot',
    editorial_depth: 'standard',
    body_han: count,
    editor_commissioned: true,
    designated_title: title,
    assigned_title_note: '编辑指定标题写的是工行。材料写的是招商银行，且银行已声明没有客户信息泄露，标题改为招行，并把泄露写成叫卖。',
    freshness_event_date: '2026-12-26T07:44:30.000Z',
  },
};

const inserted = await rest('articles', {method: 'POST', body: row});
const saved = Array.isArray(inserted) ? inserted[0] : inserted;
if (!saved?.id) throw new Error('没有写入');
const [check] = await rest('articles', {query: {select: 'title,category_name,primary_section,publication_path,canonical_url,status', id: 'eq.' + saved.id, limit: '1'}});
if (check?.category_name !== '中国热门头条' || check?.status !== 'published' || !check?.canonical_url) {
  throw new Error('写回核对失败 ' + JSON.stringify(check));
}
console.log(JSON.stringify({slug, id: saved.id, han: count, category: check.category_name, path: check.publication_path, url: check.canonical_url}));
