import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');

function homepage(rows = []) {
  const root = { innerHTML: '' };
  const events = {};
  const context = vm.createContext({
    console, Date, URL, URLSearchParams,
    document: { querySelector: selector => selector === '#sections-grid' ? root : {}, body: { appendChild() {} } },
    addEventListener: (name, fn) => { events[name] = fn; },
    TRRB_LAST_HOME_ARTICLES: rows
  });
  context.window = context;
  vm.runInContext(read('articles-home.js').replace(/loadHome\(\);\s*$/, ''), context);
  return { context, root, events };
}

const row = (id, category, extra = {}) => ({ id, title: `文章${id}`, category, category_name: category, slug: id,
  published_at: new Date().toISOString(), status: 'published', visibility: 'public', ...extra });

test('combined enforcement card includes old crime, ICE and renamed database categories', () => {
  const { context } = homepage();
  const rows = [row('crime', '美国警情'), row('ice', 'ICE执法动态'), row('legacy', '美国执法与警情'), row('new', 'ICE执法与警情'), row('topic', '美国时政', {topic_key: 'ice'})];
  const html = context.renderCategorySection('ICE执法与警情', rows);
  assert.match(html, /id="ice"/);
  assert.match(html, /href="\/iceandpolice"/);
  for (const item of rows) assert.ok(html.includes(item.title), item.category);
  assert.doesNotMatch(html, /暂无该分类内容/);
});

test('China politics renders classified database articles and direct category articles', () => {
  const { context } = homepage();
  const html = context.renderCategorySection('中国政治', [
    row('china', '中国热门头条', {editorial_topics: ['china-politics', 'xi']}),
    row('direct', '中国政治'), row('crime', '美国警情')
  ]);
  assert.match(html, /文章china/); assert.match(html, /文章direct/);
  assert.doesNotMatch(html, /文章crime|暂无该分类内容/);
  assert.match(html, /id="china-politics"/); assert.match(html, /href="\/china-politics"/);
});

test('CMS rendering deduplicates enforcement aliases and leaves Xi only in the topic area', () => {
  const { context, root, events } = homepage([row('ice', 'ICE执法动态')]);
  context.TRRB_CHANNELS = [
    {name: 'ICE执法与警情', slug: 'iceandpolice'}, {name: '美国警情', slug: 'crime'},
    {name: 'ICE', slug: 'ice'}, {name: '习近平', slug: 'xijinping'},
    {name: '中国政治', slug: 'china-politics'}
  ];
  vm.runInContext(read('topic-config.js'), context);
  assert.equal((root.innerHTML.match(/<h2>ICE执法与警情<\/h2>/g) || []).length, 1);
  assert.doesNotMatch(root.innerHTML, /<h2>ICE<\/h2>|习近平/);
  events['trrb:categories-ready']();
  assert.equal((root.innerHTML.match(/id="ice"/g) || []).length, 1);
  assert.match(read('index.html'), /href="\/xijinping"/);
});

test('production bundle contains the updated category and channel sources', () => {
  const bundle = read('homepage-topic-runtime.bundle.js');
  for (const source of ['category-runtime-v3.js', 'topic-config.js']) assert.ok(bundle.includes(read(source).trim()), source);
});

test('legacy archive is absent from initial, fallback, configured and cached homepage sections',()=>{
 const rows=[row('story','重要新闻'),row('visible','中国热门头条')];
 const {context,root,events}=homepage(rows);
 const check=()=>{
   assert.doesNotMatch(root.innerHTML,/href="\/important-news"|文章story/);
   assert.match(root.innerHTML,/文章visible/);
 };
 context.renderSections(rows);
 check();
 vm.runInContext(read('topic-config.js'),context);
 check();
 vm.runInContext(read('config/channels.js'),context);
 events['trrb:categories-ready']();
 check();
 context.TRRB_CHANNELS.push({name:'重要新闻',slug:'important-news',enabled:true});
 events['trrb:categories-ready']();
 check();
});

test('section lead prefers photo, then title card, then text without a placeholder',()=>{
 const {context}=homepage();
 const section='中国政治';
 const plain=row('plain',section,{image:'/image-placeholder.svg'});
 const card=row('card',section,{image:'https://example.com/article-images/newsroom/title.png'});
 const pic=row('pic',section,{cover_image:'https://example.com/portrait.jpg'});
 const render=(...rows)=>context.renderCategorySection(section,rows);
 const html=render(plain,card,pic,plain);
 assert.match(html, /portrait.jpg.*<h3>文章pic/);
 assert.equal(html.split('文章plain').length,2);
 assert.match(render(plain,card),/title.png.*<h3>文章card/);
 assert.doesNotMatch(render(plain),/<img/);
});

test('all four news desks render one lead and six linked article thumbnails',()=>{
 const {context}=homepage();
 for(const category of ['中国政治','中国热门头条','美国时政','ICE执法与警情']){
   const rows=Array.from({length:8},(_,i)=>row(String(i),category,{image:'/assets/news-images/'+i+'.jpg'}));
   const html=context.renderCategorySection(category,rows);
   assert.equal((html.match(/<img /g)||[]).length,7);
   assert.equal((html.match(/class="story-copy"/g)||[]).length,6);
   for(let i=1;i<=6;i++)assert.ok(html.includes(i+'.jpg')&&html.includes('<strong>文章'+i+'</strong>'));
 }
});
