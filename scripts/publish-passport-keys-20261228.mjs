import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));

const HOT = {id: '51c8c971-8111-4cff-8c95-befb3c979e10', name: '中国热门头条', section: 'hot-headlines', topic: null};
const slug = 'rolling-hot-passport-signer-keys-20261228';
const title = '研究员破解中国护照签发密钥，民航组织已吊销';
const summary = '汉诺·伯克算出的是58张中国护照签发证书的私钥，20张加上另外38张，不是58本护照，也没有公布这批证书签过多少持证人。证书由公安部或国家移民管理局签发，生效日从2016年跨到2025年。国际民航组织12月18日已把这些证书放入吊销名单。';
const tags = ['护照', '电子芯片', '国际民航组织', '密钥', '防复制'];
const imageAlt = '一本红色的中华人民共和国电子护照封面';
const cover = join(here, 'assets/passport-cn-20261228.jpg');
const content = `唐人日报12月28日讯：安全研究员汉诺·伯克12月28日公布，中国部分护照签发证书的私钥可以被算出来。他在10月24日和10月26日把问题报给国际民航组织和中国国家互联网应急中心，国际民航组织12月18日回复说相关证书已经放进吊销名单，并请他考虑不要公开，伯克拒绝了，还是把私钥公开了。

电子护照里有一枚芯片，姓名和照片等数据由签发证书做了数字签名，检查护照的机器就靠这个签名判断数据是不是签发机关写的。伯克找到两类有问题的中国护照签发证书：20份的密钥可以用费马分解法拆开，因为组成密钥的两个质数靠得太近；另外38份共用了质因数，用求公约数就能把私钥还原。私钥一旦被算出来，别人就可以造出能通过被动认证的签名，让一份芯片数据看起来像签发机关签过字。

网上说的58，指的是签发证书，不是58本护照，也不是50本。20张能用费马分解拆开，另外38张共用质因数，公开名单把两组分开，证书序号没有重复，加在一起是58张。这些证书由公安部或国家移民管理局用来给护照芯片签名，上级证书是外交部的中国护照国家签名证书，生效日从2016年5月分布到2025年6月，有效期最远写到2036年2月。

一张证书在有效期内会签许多本护照，所以受影响的不是58个持证人。受影响的是芯片签名正好落在这58张证书上的那些护照。伯克没有公布每张证书签了多少本，因此不能写成几百万本都已经被复制，也不能说每一个中国护照持有人都在里面。已经有人拿自己的中国护照，包括一本过期的，对过这份名单，两本都不在其中。

国际民航组织12月18日吊销的是这58张证书。护照还在持证人手里，不会因此自动作废。若读卡的系统不查吊销名单，别人可以用算出的私钥伪造一份签名，让机器以为是这些证书签过的。

这次公布的不是某一本公民护照被整本抄走，被算出的是签发证书的私钥，不是从某人口袋里读出来的芯片副本。普通人的护照会被复制，走的是另外几条路，和这次的密钥缺陷要分开看。

资料页一旦被拍下来，芯片就有可能被打开，因为护照号码、出生日期和有效期印在资料页下方，较早的电子护照正是用这三项算出开芯片的钥匙。谁拿到这三项，谁就有机会在很近的距离读取芯片，所以把资料页拍照发出去、交给不认识的人代办，或者留在酒店复印，等于把这把钥匙交出去。

读头要贴得很近，通常就是几厘米，护照合上并放进能挡住无线电的卡套，读头就碰不到芯片。卡套只挡这种贴身读取，挡不住已经拍到的资料页，也修不好这次被算出的签发私钥。

芯片里的内容还可以被原样抄到另一张芯片上，签名还在，只检查签名的机器就认不出这是副本。要认出副本，芯片得能做主动认证或芯片认证，由机器出一道随机题，只有原芯片里那把读不出来的私钥答得上来；抄过去的芯片没有这把钥匙，而且不是所有护照都做了这一步。

签发私钥被算出来则是另一回事，别人不必先读到你本人的护照，就可以给一份新编的数据签名，所以换卡套挡不住。真正挡住它的是吊销名单。国际民航组织12月18日已经把出问题的证书放进去，会查这份名单的系统不应再相信这些证书签出来的数据，不查名单的系统则仍可能把伪造签名当成真的。

持证人能做的事很具体：资料页不要拍照外传，护照号码、出生日期和有效期也不要填进不可信的页面；酒店、复印店和代办要看护照时人不要离开，不用的时候把护照合上，放进屏蔽卡套，丢了马上挂失。这次的签发证书已经由国际民航组织吊销，个人换不了那张证书，伪造签名还能不能混过去，取决于边检和航空公司认不认这份吊销名单。`;
const text = content.replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '');
const n = (text.match(/[\u3400-\u9fff]/g) || []).length;
let titleError = '';
try { standard.assertPublishTitle(title); } catch (error) { titleError = error.message; }
let bodyError = '';
try { standard.assertEditedContent({title, summary, content}); } catch (error) { bodyError = error.message; }
const copy = publicCopyViolation({
  title, summary, body: content, image_alt: imageAlt,
  seo_title: title + '｜唐人日报', seo_description: summary, tags,
}, {user: ''});
const flag = n < 400 || n > 1500 || titleError || bodyError || copy || tags.length !== 5;
console.log((flag ? 'FAIL' : 'ok'), n, titleError || bodyError || (copy ? JSON.stringify(copy) : ''));
if (flag) process.exit(1);

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) {
  console.log('本地门禁通过', slug);
  process.exit(0);
}

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${raw.slice(0, 500)}`);
  return raw ? JSON.parse(raw) : null;
}

async function jpeg(path, name) {
  const bytes = readFileSync(path);
  if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(name + ' 不是可用图片');
  const upload = await fetch(`${base}/storage/v1/object/article-images/${name}`, {
    method: 'POST',
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
    body: bytes,
  });
  if (!upload.ok) throw new Error(name + ' 配图上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 180));
  return `${base}/storage/v1/object/public/article-images/${name}`;
}

const coverUrl = await jpeg(cover, `manual/2026/12/${slug}-scene.jpg`);
const found = await rest('articles', {query: {select: 'id,metadata', slug: 'eq.' + slug, limit: '1'}});
const existing = found && found[0];
const row = {
  title,
  summary,
  content,
  image_alt: imageAlt,
  cover_image: coverUrl,
  seo_title: title + '｜唐人日报',
  seo_description: summary,
  seo_keywords: tags.join(','),
  keywords: tags,
  category_id: HOT.id,
  category_name: HOT.name,
  primary_section: HOT.section,
  topic_key: HOT.topic,
  count_in_ice_stats: false,
  source_name: '汉诺·伯克',
  source_url: 'https://blog.hboeck.de/archives/911-Insecure-RSA-Keys-in-Chinas-Passport-issuing-certificates.html',
  metadata: {
    ...(existing?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: HOT.name,
    editorial_depth: 'standard',
    body_han: n,
    editor_commissioned: true,
    freshness_event_date: '2026-12-28T14:12:00.000Z',
    desk: 'passport-keys-20261228',
  },
};
let articleId = existing?.id;
if (articleId) {
  await rest('articles', {method: 'PATCH', query: {id: 'eq.' + articleId}, body: row, prefer: 'return=minimal'});
} else {
  const inserted = await rest('articles', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      ...row,
      slug,
      author: '唐人日报编辑部',
      status: 'published',
      visibility: 'public',
      published_at: new Date().toISOString(),
      automation_source: 'desk-passport-20261228',
      source_platform: 'web',
      source_account: '汉诺·伯克',
      source_post_id: slug,
      external_id: slug,
    },
  });
  articleId = (Array.isArray(inserted) ? inserted[0] : inserted)?.id;
  if (!articleId) throw new Error(slug + ' 没有写入');
}
const checked = await rest('articles', {query: {select: 'title,canonical_url,status,cover_image', id: 'eq.' + articleId, limit: '1'}});
const check = checked && checked[0];
if (check?.status !== 'published' || !check?.canonical_url || !String(check.cover_image || '').includes('-scene.jpg')) {
  throw new Error(slug + ' 写回核对失败 ' + JSON.stringify(check));
}
console.log(JSON.stringify({slug, han: n, title: check.title, url: check.canonical_url}));
