import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { articleIndexability, articleSearchSubmission } from '../netlify/shared/article-indexability.mjs';
import articlePage from '../netlify/edge-functions/article-prerender.ts';
import newsSitemap from '../netlify/edge-functions/news-sitemap-live.ts';
import liveSitemap from '../netlify/edge-functions/sitemap-live.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const report = '唐人日报12月24日讯：法院通报，案件已经进入后续处理。' + '经核对的事实与时间线。'.repeat(40);
const article = (overrides = {}) => ({
  id: '00000000-0000-4000-8000-000000000001', title: '法院通报后续处理', slug: 'short-news',
  content: report, category_id: 'cat-1', category_name: '热门头条',
  status: 'published', visibility: 'public', published_at: new Date().toISOString(),
  ...overrides
});
const categories = [
  { id: 'cat-1', name: '热门头条', slug: 'hot-headlines', is_active: true },
  { id: 'retired-eligible', name: '历史栏目', slug: 'historical', is_active: false, include_in_sitemap: true, include_in_google_news: true }
];
const template = '<!doctype html><html><head><title>唐人日报</title><meta name="robots" content="noindex"></head><body><article class="container article-page" id="article-root"></article></body></html>';

function useFixture(t, articles) {
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(String(input));
    if (url.pathname === '/rest/v1/categories') {
      if (url.searchParams.get('select')?.includes('include_in_google_news')) {
        assert.equal(url.searchParams.get('is_active'), null);
      }
      return Response.json(categories);
    }
    if (url.pathname === '/rest/v1/articles') {
      // This fixture enforces the same public/published boundary as production.
      assert.equal(url.searchParams.get('status'), 'eq.published');
      assert.equal(url.searchParams.get('visibility'), 'eq.public');
      let rows = articles.filter(a => a.status === 'published' && a.visibility === 'public');
      if (url.searchParams.has('slug')) rows = rows.filter(a => `eq.${a.slug}` === url.searchParams.get('slug'));
      if (url.searchParams.has('id')) {
        const idFilter=url.searchParams.get('id');
        rows=rows.filter(a=>idFilter.startsWith('gt.') ? String(a.id)>idFilter.slice(3) : `eq.${a.id}`===idFilter);
      }
      if (url.searchParams.get('order')==='id.asc') rows.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
      const offset = Number(url.searchParams.get('offset') || 0);
      return Response.json(rows.slice(offset, offset + Number(url.searchParams.get('limit') || 1000)));
    }
    if (url.pathname === '/article.html') return new Response(template);
    if (url.pathname === '/sitemap-static.xml') return new Response('<urlset>' + ['/', '/immigrate/', '/legal/'].map(p => `<url><loc>https://trrb.net${p}</loc></url>`).join('') + '</urlset>');
    throw new Error(`Unexpected fixture request: ${url.pathname}`);
  });
  const originalDeno = globalThis.Deno;
  globalThis.Deno = { env: { get: name => name === 'SUPABASE_URL' ? 'https://database.test' : 'fixture-key' } };
  t.after(() => { globalThis.Deno = originalDeno; });
}
const context = { next: async () => new Response('not found', { status: 404 }) };

test('all nonempty article lengths stay readable, but only sourced reports are submitted', () => {
  for (const length of [1, 29, 79, 159, 299, 300, 20000]) {
    assert.equal(articleIndexability({ title: '讯', content: '新'.repeat(length) }).indexable, true);
  }
  assert.equal(articleSearchSubmission({ title: '快讯', content: '有帖文称，事情发生了。' }).submit, false);
  assert.equal(articleSearchSubmission(article()).submit, true);
  assert.equal(articleSearchSubmission(article({ title: '网传事件', content: '有帖文称，有人发了一段视频。' })).reason, 'thin-report');
});

test('empty markup cannot masquerade as content; a visible summary is a valid fallback', () => {
  for (const content of ['', '  ', '<p>&nbsp;&#160;&#x200b;</p>', '<script>news</script><style>news</style><!--news-->']) {
    assert.equal(articleIndexability({ title: '快讯', content }).indexable, false);
  }
  assert.equal(articleIndexability({ title: '<b> </b>', content: '新闻' }).indexable, false);
  assert.equal(articleIndexability({ title: '快讯', content: '<p></p>', summary: '&#x65b0;&#38395;' }).body, '新闻');
});

test('public short article returns index metadata, matching canonical and readable body', async t => {
  useFixture(t, [article()]);
  const response = await articlePage(new Request('https://trrb.net/hot-headlines/short-news'), context);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), null);
  assert.equal(response.headers.get('x-trrb-indexability'), 'eligible');
  assert.match(html, /name="robots" content="index,follow/);
  assert.doesNotMatch(html, /name="robots" content="noindex/);
  assert.match(html, /rel="canonical" href="https:\/\/trrb.net\/hot-headlines\/short-news"/);
  assert.match(html, /<div class="article-body"><p>唐人日报12月24日讯：法院通报，案件已经进入后续处理。/);
});

test('summary fallback is actually rendered; empty articles retain noindex', async t => {
  const rows = [article({ content: '<p></p>', summary: '短讯摘要。' })];
  useFixture(t, rows);
  let response = await articlePage(new Request('https://trrb.net/hot-headlines/short-news'), context);
  assert.match(await response.text(), /<div class="article-body"><p>短讯摘要。<\/p>/);
  rows[0].summary = '';
  response = await articlePage(new Request('https://trrb.net/hot-headlines/short-news'), context);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, follow');
  assert.equal(response.headers.get('x-trrb-indexability'), 'missing-body');
});

test('public eligibility does not expose draft or private articles', async t => {
  useFixture(t, [article({ status: 'draft' }), article({ visibility: 'private' })]);
  const response = await articlePage(new Request('https://trrb.net/hot-headlines/short-news'), context);
  assert.equal(response.status, 404);
});

test('a social repost stays readable but is not submitted', async t => {
  useFixture(t, [article({ title: '网传视频', content: '有帖文称，现场有人拍摄了一段视频。' })]);
  const response = await articlePage(new Request('https://trrb.net/hot-headlines/short-news'), context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, follow');
  assert.equal(response.headers.get('x-trrb-indexability'), 'thin-report');
  const news = await newsSitemap(new Request('https://trrb.net/news-sitemap.xml'), context);
  assert.doesNotMatch(await news.text(), /short-news/);
});
test('live and News sitemaps include sourced reports but exclude empty and nonpublic records', async t => {
  useFixture(t, [article(), article({ id: 'retired', slug: 'retired', content: report + '历史栏目另有事实。', category_id: 'retired-eligible', category_name: '历史栏目' }), article({ slug: 'empty', content: '' }), article({ slug: 'private', visibility: 'private' }), article({ slug: 'draft', status: 'draft' })]);
  for (const [handler, pathname] of [[liveSitemap, '/_internal/sitemap-live.xml'], [newsSitemap, '/news-sitemap.xml']]) {
    const response = await handler(new Request(`https://trrb.net${pathname}`), context);
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.match(xml, /<loc>https:\/\/trrb.net\/hot-headlines\/short-news<\/loc>/);
    assert.match(xml, /<loc>https:\/\/trrb.net\/historical\/retired<\/loc>/);
    assert.doesNotMatch(xml, /\/hot-headlines\/(?:empty|private|draft)</);
  }
});

test('News sitemap keeps its 48-hour eligibility window', async t => {
  useFixture(t, [article({ published_at: new Date(Date.now() - 72 * 3600000).toISOString() })]);
  const response = await newsSitemap(new Request('https://trrb.net/news-sitemap.xml'), context);
  assert.doesNotMatch(await response.text(), /short-news/);
});

test('production sitemap build includes sourced reports and only public published records', async t => {
  const sourced = '唐人日报12月24日讯：法院通报，这是一条独立事实。' + '经核对的事实与时间线。'.repeat(40);
  const knowledge = article({id:'knowledge',title:'庇护历史知识归档',slug:'knowledge-history',content:sourced,category_id:null,category_name:'移民美国·境内身份转换·历史知识文章',knowledge_migration_batch:'20260923-asylum-knowledge',knowledge_path:'change-status',knowledge_topic:'i485'});
  useFixture(t, [article(),article({id:'same-title',slug:'same-title',content:sourced + '另一事件。'}), article({id:'retired',slug:'retired',content:report + '历史栏目另有事实。',category_id:'retired-eligible',category_name:'历史栏目'}), article({id:'policy-excluded',slug:'policy-excluded',category_id:'disabled'}), article({ id:'empty', slug: 'empty', content: '' }), article({ id:'private', slug: 'private', visibility: 'private' }),knowledge,{...knowledge,id:'private-knowledge',slug:'private-knowledge',visibility:'private'}]);
  const originalFetch=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async input=>new URL(String(input)).pathname==='/rest/v1/categories'
    ? Response.json([...categories,{id:'knowledge-cat',name:'移民美国知识库',slug:'immigrate',is_active:true,include_in_sitemap:true,include_in_google_news:false}]) : originalFetch(input));
  const working = mkdtempSync(path.join(tmpdir(), 'trrb-sitemap-test-'));
  const previousCwd = process.cwd();
  const originalEnv = { SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY };
  try {
    mkdirSync(path.join(working, 'config'));
    writeFileSync(path.join(working, 'config/immigration-knowledge.js'), readFileSync(path.join(root, 'config/immigration-knowledge.js')));
    process.chdir(working);
    process.env.SUPABASE_URL = 'https://database.test';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture-key';
    await import(new URL('./generate-sitemaps.mjs', import.meta.url));
    for (const name of ['sitemap.xml', 'news-sitemap.xml']) {
      const xml = readFileSync(path.join(working, name), 'utf8');
      assert.match(xml, /\/hot-headlines\/short-news<\/loc>/);
      assert.match(xml, /\/historical\/retired<\/loc>/);
      assert.doesNotMatch(xml, /\/hot-headlines\/(?:empty|private)</);
      assert.doesNotMatch(xml, /private-knowledge/);
      if (name==='sitemap.xml') {
        assert.match(xml,/\/news\/knowledge-history<\/loc>/);
        assert.match(xml,/\/hot-headlines\/same-title<\/loc>/);
        const manifest=JSON.parse(readFileSync(path.join(working,'seo/sitemap-exclusions.json'),'utf8'));
        assert.equal(manifest.exclusions.find(x=>x.id==='policy-excluded').reason,'category-policy');
        assert.equal(manifest.exclusions.find(x=>x.id==='empty').reason,'empty-content');
      }
      else assert.doesNotMatch(xml,/knowledge-history/);
    }
  } finally {
    process.chdir(previousCwd);
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    rmSync(working, { recursive: true, force: true });
  }
});


for (const unavailable of ['/rest/v1/articles','/rest/v1/categories']) {
  test(`temporary ${unavailable} failure never becomes an article 404 or permanent noindex`,async t=>{
    useFixture(t,[article()]);
    const original=globalThis.fetch;
    t.mock.method(globalThis,'fetch',async input=>new URL(String(input)).pathname===unavailable ? new Response('temporary',{status:503}) : original(input));
    const response=await articlePage(new Request('https://trrb.net/hot-headlines/short-news'),context);
    assert.equal(response.status,503);
    assert.equal(response.headers.get('retry-after'),'120');
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.headers.get('x-robots-tag'),null);
  });
}

test('a single article database connection reset is retried before returning 503',async t=>{
  useFixture(t,[article()]);
  const original=globalThis.fetch;
  let articleCalls=0;
  t.mock.method(globalThis,'fetch',async input=>{
    if(new URL(String(input)).pathname==='/rest/v1/articles' && ++articleCalls===1) {
      throw new TypeError('connection reset');
    }
    return original(input);
  });
  const response=await articlePage(new Request('https://trrb.net/hot-headlines/short-news'),context);
  assert.equal(response.status,200);
  assert.equal(articleCalls,2);
  assert.match(await response.text(),/<h1>法院通报后续处理<\/h1>/);
});

test('template HTTP outages do not affect rendering; template is bundled with the deploy',async t=>{
  useFixture(t,[article()]);
  const original=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async input=>{
    assert.notEqual(new URL(String(input)).pathname,'/article.html','must not re-enter the site to load a template');
    return original(input);
  });
  const response=await articlePage(new Request('https://trrb.net/hot-headlines/short-news'),context);
  assert.equal(response.status,200);
  assert.match(await response.text(),/<h1>/);
});


test('WordPress query IDs reach their dedicated resolver without a malformed UUID query',async t=>{
  useFixture(t,[]);
  t.mock.method(globalThis,'fetch',async()=>{throw Error('Legacy IDs must be delegated before database access');});
  for (const id of ['2465','wp-2465','1342','wp-112231']) {
    const response=await articlePage(new Request(`https://trrb.net/article.html?id=${id}`),{next:async()=>new Response('legacy resolver',{status:410})});
    assert.equal(response.status,410);
    assert.equal(await response.text(),'legacy resolver');
  }
});


test('live sitemap endpoints retain same-title reports with different facts',async t=>{
  useFixture(t,[article({title:'相同标题仍有不同报道事实',content:'唐人日报12月24日讯：法院通报。'+'第一篇报道事实'.repeat(40)}),article({id:'second',slug:'different-facts',title:'相同标题仍有不同报道事实',content:'唐人日报12月24日讯：法院通报。'+'第二篇报道事实'.repeat(40)})]);
  for(const [handler,path] of [[liveSitemap,'/_internal/sitemap-live.xml'],[newsSitemap,'/news-sitemap.xml']]) {
    const response=await handler(new Request('https://trrb.net'+path),context);
    const xml=await response.text();
    assert.match(xml,/short-news<\/loc>/);assert.match(xml,/different-facts<\/loc>/);
  }
});


test('editorial reassignment updates badge and schemas while retaining the pinned canonical and legacy redirect', async t => {
  const row = article({category_name: '美国时政', publication_path: '/ice/short-news'});
  useFixture(t, [row]);
  const response = await articlePage(new Request('https://trrb.net/ice/short-news'), context);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('link'), '<https://trrb.net/ice/short-news>; rel="canonical"');
  assert.match(html, /<a class="tag" href="\/us-politics">美国时政<\/a>/);
  assert.match(html, /"articleSection":"美国时政"/);
  assert.match(html, /"name":"美国时政","item":"https:\/\/trrb.net\/us-politics"/);
  const legacy = await articlePage(new Request(`https://trrb.net/article.html?id=${row.id}`), context);
  assert.equal(legacy.status, 301);
  assert.equal(legacy.headers.get('location'), 'https://trrb.net/ice/short-news');
});

test('a stored non-social source controls the sitemap, header and article HTML together', async t => {
  const item=article({title:'案件最新进展',content:'本周公布了案件事实和处理结果。'.repeat(24)});
  assert.equal(articleSearchSubmission(item).reason,'missing-source');
  assert.equal(articleSearchSubmission({...item,content:'新华社12月22日报道，'+item.content}).submit,true);
  item.source_url='https://www.justice.gov/example-case';
  useFixture(t,[item]);
  const response=await articlePage(new Request('https://trrb.net/hot-headlines/short-news'),context);
  assert.equal(articleSearchSubmission(item).submit,true);
  assert.equal(response.headers.get('x-robots-tag'),null);
  assert.equal(response.headers.get('x-trrb-indexability'),'eligible');
  assert.match(await response.text(),/name="robots" content="index,follow/);
});

test('retired Li Teacher slug resolves only to a matching public post with the same source account',async t=>{
  const post='2133245779485634755';
  const row=article({slug:'rolling-hot-'+post,source_url:'https://x.com/whyyoutouzhele/status/'+post});
  useFixture(t,[row]);
  const visit=()=>articlePage(new Request('https://trrb.net/hot-headlines/li-teacher-x-'+post),context);
  const res=await visit();
  assert.equal(res.status,301);
  assert.equal(res.headers.get('location'),'https://trrb.net/hot-headlines/rolling-hot-'+post);
  row.visibility='private';
  assert.equal((await visit()).status,404);
  row.visibility='public';row.source_url='https://x.com/other/status/'+post;
  assert.equal((await visit()).status,404);
});
