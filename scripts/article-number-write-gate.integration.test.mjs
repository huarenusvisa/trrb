import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import standard from '../netlify/functions/_shared/news-writing-standard.js';

// All data below is synthetic and stays in a fresh in-memory Postgres instance.
// For a dependency kept outside this repository, point TRRB_PGLITE_MODULE at the
// installed @electric-sql/pglite module. No HTTP, database credentials or APIs.
const { PGlite } = await import(process.env.TRRB_PGLITE_MODULE || '@electric-sql/pglite');
const read = relative => readFileSync(new URL(relative, import.meta.url), 'utf8');
const formatterSql = read('../supabase/migrations/20261208160124_editorial_stat_number_functions.sql');
const observedUnitsSql = read('../supabase/migrations/20261208230350_editorial_stat_number_observed_units.sql');
const protectedCommasSql = read('../supabase/migrations/20261208231305_article_comma_protected_spans.sql');
const gateSql = read('../supabase/migrations/20261208160259_article_stat_number_write_gate.sql');
const digest = row => createHash('sha256').update(`${row.title || ''}\n${row.content || ''}`).digest('hex');
const hanCount = text => (text.match(/[\u3400-\u9fff]/gu) || []).length;
const originalCategory = '00000000-0000-4000-8000-000000000001';
const routedCategory = '00000000-0000-4000-8000-000000000002';
const stats = '特朗普第二任期开始后的五百六十四天里，美国移民及海关执法局留有两万一千零七十八次逮捕记录，递解九千五百九十次。';

async function setup(db) {
  await db.exec(`
    create table public.categories(id uuid primary key,name text,slug text,is_active boolean);
    insert into public.categories values
      ('${originalCategory}','美国时政','us-politics',true),
      ('${routedCategory}','ICE执法与警情','ice',true),
      ('00000000-0000-4000-8000-000000000003','ICE执法与警情','iceandpolice',true);
    create table public.articles(
      id uuid primary key,title text,content text,summary text,seo_title text,seo_description text,
      status text,visibility text,slug text,slug_locked boolean,
      category_id uuid,category_name text,topic_key text,primary_section text,canonical_url text,
      source_url text,source_name text,source_account text,automation_source text,
      author text,cover_image text,metadata jsonb,editorial_note text,
      published_at timestamptz,created_at timestamptz,updated_at timestamptz,
      hidden_at timestamptz,archived_at timestamptz,
      publication_path text,publication_html text,publication_revision text,publication_updated_at timestamptz
    );
  `);
  await db.exec(read('../supabase/migrations/20261130184754_editorial_date_number.sql'));
  await db.exec(read('../supabase/migrations/20261130184819_editorial_date_format.sql'));
  await db.exec(read('./fixtures/article-number-gates-baseline.sql'));
  await db.exec(formatterSql);
  await db.exec(observedUnitsSql);
  await db.exec(protectedCommasSql);
  await db.exec(gateSql);
  await db.exec(`
    create trigger aaa_articles_chinese_commas before insert or update on public.articles
      for each row execute function public.trrb_normalize_article_commas();
    create trigger articles_assign_category_from_topic before insert or update on public.articles
      for each row execute function public.assign_article_category_from_topic();
    create trigger enforce_news_office_and_scope before insert or update on public.articles
      for each row execute function public.enforce_news_office_and_scope();
    create trigger zzzz_articles_cms_category_link before insert or update on public.articles
      for each row execute function public.align_article_cms_category_link();
    create trigger zzzzz_articles_stable_publication before insert or update on public.articles
      for each row execute function public.trrb_publication_before_write();
    create trigger zzzzzz_news_body_minimum before insert or update on public.articles
      for each row execute function public.enforce_news_body_minimum();
  `);
}

function article(overrides = {}) {
  return {
    id: randomUUID(), title: '美国移民逮捕记录两万一千零七十八次', content: stats,
    summary: '研究记录九千五百九十次递解。', seo_title: '统计期为五百六十四天',
    seo_description: '统计涉及两万一千零七十八次逮捕。',
    status: 'published', visibility: 'public', slug: 'existing-article', slug_locked: true,
    category_id: originalCategory, category_name: '美国时政', topic_key: null,
    primary_section: 'us-politics', canonical_url: 'https://trrb.net/ice/existing-article',
    source_url: 'https://official.example/report', source_name: '官方资料', source_account: null,
    automation_source: 'editorial-fixture', author: '编辑部', cover_image: 'https://images.example/cover.jpg',
    metadata: { evidence: { source_url: 'https://official.example/report', verified: true }, reader_flow_ok: true },
    editorial_note: 'Protect future columns too', published_at: '2026-12-01T15:00:00+00:00',
    created_at: '2026-12-01T14:00:00+00:00', updated_at: '2026-12-01T15:00:00+00:00',
    hidden_at: null, archived_at: null, publication_path: '/ice/existing-article',
    publication_html: '<p>Existing rendered copy</p>', publication_revision: 'old-revision',
    publication_updated_at: '2026-12-01T15:00:00+00:00', ...overrides,
  };
}

async function insert(db, row) {
  const result = await db.query(`insert into public.articles
    select * from jsonb_populate_record(null::public.articles,$1::jsonb)
    returning to_jsonb(articles) as article`, [JSON.stringify(row)]);
  return result.rows[0].article;
}

async function seed(db, row) {
  // Install a historical fixture before exercising the actual write triggers.
  // This is deliberately confined to the new, in-memory test database.
  await db.exec('alter table public.articles disable trigger user');
  try { return await insert(db, row); }
  finally { await db.exec('alter table public.articles enable trigger user'); }
}

async function transaction(db, run) {
  await db.exec('begin');
  try { await run(); }
  finally { await db.exec('rollback'); }
}

async function backfill(db, id) {
  await db.exec("set local trrb.editorial_number_backfill = '20261208'");
  const result = await db.query('update public.articles set content=content where id=$1 returning to_jsonb(articles) as article', [id]);
  return result.rows[0].article;
}

const protectedFields = [
  'id','slug','status','visibility','published_at','created_at','hidden_at','archived_at',
  'category_id','category_name','topic_key','primary_section','canonical_url','publication_path',
  'source_url','source_name','source_account','automation_source','author','cover_image','editorial_note',
];

test('the common writing instruction specifies numeric fidelity without weakening the news minimum', () => {
  assert.match(standard.NUMBER_STYLE_INSTRUCTIONS, /阿拉伯数字/);
  assert.match(standard.NUMBER_STYLE_INSTRUCTIONS, /原值、单位、精度和约数/);
  assert.match(standard.NUMBER_STYLE_INSTRUCTIONS, /原文引语、专名、成语、法律条文与案件编号、网址及代码/);
  assert.match(standard.INSTRUCTIONS, /至少800个汉字/);
  assert.throws(() => standard.assertEditedContent({ title: '已核新闻', content: '文'.repeat(798) + '564天。' }), /800/);
});

test('article number formatting preserves publication and review gates in real offline Postgres', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await setup(db);

  await t.test('the complete wrapper preserves quoted dates, names, references and URLs', async () => {
    for (const [input, expected] of [
      ['二〇二六年九月三日、二○二四年十一月三十日、一九八二年六月十五日', '2026年9月3日、2024年11月30日、1982年6月15日'],
      ['二千零二十四年十二月一日，统计了九千五百九十次。', '2024年12月1日，统计了9,590次。'],
      ['一月三日的记录共有两万一千零七十八次。', '1月3日的记录共有21,078次。'],
      ['“二〇二四年五月一日，记录了九千五百九十次。”', '“二〇二四年五月一日，记录了九千五百九十次。”'],
      ['五月花号、十月革命、七月流火、五日京兆、三年五载、三日打鱼、十年寒窗、十二月党人。', '五月花号、十月革命、七月流火、五日京兆、三年五载、三日打鱼、十年寒窗、十二月党人。'],
      ['第十五条第三款规定见https://official.example/二〇二四年/九千五百九十次。', '第十五条第三款规定见https://official.example/二〇二四年/九千五百九十次。'],
      ['<a href="https://official.example/二〇二四年">二〇二四年</a>', '<a href="https://official.example/二〇二四年">2024年</a>'],
    ]) {
      const { rows } = await db.query('select public.trrb_article_editorial_digits($1) as actual', [input]);
      assert.equal(rows[0].actual, expected, input);
    }
  });

  await t.test('migration replay is idempotent and retains every existing guard', async () => {
    await db.exec(observedUnitsSql);
    await db.exec(protectedCommasSql);
    await db.exec(gateSql);
    const result = await db.query(`select p.proname,pg_get_functiondef(p.oid) as definition
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
      and p.proname in ('trrb_normalize_article_commas','enforce_news_body_minimum','enforce_news_office_and_scope','align_article_cms_category_link')`);
    for (const row of result.rows) {
      if (row.proname === 'trrb_normalize_article_commas') {
        assert.equal((row.definition.match(/trrb_article_editorial_digits\(new\./g) || []).length, 5);
        assert.match(row.definition, /reviewed_content_sha256'=before_hash/);
      } else assert.equal((row.definition.match(/trrb_article_number_format_only/g) || []).length, 1);
    }
    const { rows: triggers } = await db.query("select tgname from pg_trigger where tgrelid='public.articles'::regclass and not tgisinternal order by tgname");
    assert.equal(triggers.at(-1).tgname, 'zzzzzzzz_articles_number_backfill_exact');
  });

  await t.test('existing publication trigger overwrites supplied render derivatives during a cosmetic update', async () => transaction(db, async () => {
    const before = await seed(db, article());
    await db.exec("set local trrb.editorial_number_backfill = '20261208'");
    const { rows } = await db.query(`update public.articles set content=content,
      publication_html='<script>unexpected</script>', publication_revision='supplied-revision',
      publication_updated_at='1999-01-01T00:00:00Z' where id=$1 returning to_jsonb(articles) as article`, [before.id]);
    assert.doesNotMatch(rows[0].article.publication_html, /unexpected/);
    assert.match(rows[0].article.publication_html, /9,590次/);
    assert.notEqual(rows[0].article.publication_revision, 'supplied-revision');
    assert.notEqual(rows[0].article.publication_updated_at, '1999-01-01T00:00:00+00:00');
  }));

  await t.test('repeated saves preserve overlapping grouped amounts through the complete wrapper and write gate', async () => transaction(db, async () => {
    const input = article({ content: '这也说明为何不能把20,000人乘以1,000,000美元，就宣布至少有20,000,000,000美元离开中国。另有一美元七十九美分。',
      summary: '研究记录1,000次和1,000,000次。', seo_title: null, seo_description: null });
    const before = await seed(db, input);
    const after = await backfill(db, before.id);
    assert.equal(after.content, '这也说明为何不能把20,000人乘以1,000,000美元，就宣布至少有20,000,000,000美元离开中国。另有1美元79美分。');
    assert.equal(after.summary, input.summary);
    const again = await backfill(db, before.id);
    assert.equal(again.content, after.content);
    assert.equal(again.summary, after.summary);
    for (const field of protectedFields) assert.deepEqual(again[field], before[field], field);
  }));

  await t.test('all five fields normalize, historical classification/date/source stay intact and only matching digests follow', async () => transaction(db, async () => {
    const input = article();
    input.metadata.reviewed_content_sha256 = digest(input);
    input.metadata.publisher_authorized_release = { approved: true, approved_by: 'existing-editor', content_sha256: digest(input) };
    const before = await seed(db, input);
    const after = await backfill(db, before.id);
    for (const field of ['title','content','summary','seo_title','seo_description']) {
      const { rows } = await db.query('select public.trrb_article_editorial_digits($1) as expected', [before[field]]);
      assert.equal(after[field], rows[0].expected, field);
      assert.notEqual(after[field], before[field], field);
    }
    assert.match(after.content, /564天/);
    assert.match(after.content, /21,078次/);
    assert.match(after.content, /9,590次/);
    for (const field of protectedFields) assert.deepEqual(after[field], before[field], field);
    assert.equal(after.metadata.reviewed_content_sha256, digest(after));
    assert.equal(after.metadata.publisher_authorized_release.content_sha256, digest(after));
    const expectedMetadata = structuredClone(before.metadata);
    expectedMetadata.reviewed_content_sha256 = digest(after);
    expectedMetadata.publisher_authorized_release.content_sha256 = digest(after);
    assert.deepEqual(after.metadata, expectedMetadata);
    assert.notEqual(after.publication_revision, before.publication_revision);
    assert.match(after.publication_html, /9,590/);
  }));

  await t.test('a private draft can be cosmetically corrected and stays private and unpublished', async () => transaction(db, async () => {
    const before = await seed(db, article({ status: 'draft', visibility: 'private', published_at: null,
      slug_locked: false, publication_path: null, publication_html: null, publication_revision: null,
      publication_updated_at: null, canonical_url: null }));
    const after = await backfill(db, before.id);
    assert.match(after.content, /9,590次/);
    for (const field of protectedFields) assert.deepEqual(after[field], before[field], field);
    assert.equal(after.publication_html, null);
    assert.equal(after.publication_revision, null);
  }));

  await t.test('newly supported currency units correct short historical copy through the same exact-format proof', async () => transaction(db, async () => {
    const input = article({
      title: '比较“四万台币”和“三四千人民币”的既有报道',
      content: '原话为“四万台币”。报道比较四万台币与三至四千人民币，并记录69英镑六十便士的金额。',
      summary: '另一个金额为14美元七十美分。', seo_title: null, seo_description: null,
    });
    input.metadata.reviewed_content_sha256 = digest(input);
    const before = await seed(db, input);
    const after = await backfill(db, before.id);
    assert.equal(after.title, input.title);
    assert.equal(after.content, '原话为“四万台币”。报道比较40,000台币与三至四千人民币，并记录69英镑60便士的金额。');
    assert.equal(after.summary, '另一个金额为14美元70美分。');
    assert.ok(hanCount(after.content) < 800);
    for (const field of protectedFields) assert.deepEqual(after[field], before[field], field);
    assert.equal(after.metadata.reviewed_content_sha256, digest(after));
    assert.match(after.publication_html, /40,000台币/);
    const { rows } = await db.query('select public.trrb_article_number_format_only($1::jsonb,$2::jsonb) as exact',
      [JSON.stringify(before), JSON.stringify(after)]);
    assert.equal(rows[0].exact, true);
  }));

  await t.test('absent optional summaries stay absent during a cosmetic update', async () => transaction(db, async () => {
    const before = await seed(db, article({ summary: null, seo_title: null, seo_description: null }));
    const after = await backfill(db, before.id);
    assert.match(after.content, /9,590次/);
    for (const field of ['summary','seo_title','seo_description']) assert.equal(after[field], null, field);
    for (const field of protectedFields) assert.deepEqual(after[field], before[field], field);
  }));

  for (const metadata of [
    { evidence: { source_url: 'https://official.example/report' } },
    { reviewed_content_sha256: 'mismatched', publisher_authorized_release: { approved: false, content_sha256: 'mismatched' } },
  ]) {
    await t.test(`missing or mismatched review metadata is never manufactured: ${Object.keys(metadata).join(',')}`, async () => transaction(db, async () => {
      const before = await seed(db, article({ metadata }));
      const after = await backfill(db, before.id);
      assert.deepEqual(after.metadata, metadata);
    }));
  }

  await t.test('long new public copy formats before saving without requiring a maintenance flag', async () => transaction(db, async () => {
    const input = article({ content: '文'.repeat(810) + stats, publication_path: null });
    input.metadata.reviewed_content_sha256 = digest(input);
    const after = await insert(db, input);
    assert.match(after.content, /21,078次/);
    assert.equal(after.metadata.reviewed_content_sha256, digest(after));
    assert.equal(after.status, 'published');
  }));

  await t.test('new short public copy still fails the 800-Han-character gate', async () => transaction(db, async () => {
    await assert.rejects(insert(db, article()), error => error.code === '23514' && /news_body_minimum_800/.test(error.message));
  }));

  await t.test('new copy cannot reach 800 by spelling statistical digits as Chinese words', async () => transaction(db, async () => {
    const content = '文'.repeat(792) + '统计了九千五百九十次。';
    assert.ok(hanCount(content) >= 800);
    const { rows } = await db.query('select public.trrb_article_editorial_digits($1) as content', [content]);
    assert.ok(hanCount(rows[0].content) < 800);
    await assert.rejects(insert(db, article({ content })), error => error.code === '23514' && /news_body_minimum_800/.test(error.message));
  }));

  for (const oldState of [{ status: 'draft', visibility: 'private' }, { status: 'published', visibility: 'private' }]) {
    await t.test(`${oldState.status}/private to public still requires 800 Chinese characters`, async () => transaction(db, async () => {
      const before = await seed(db, article(oldState));
      await assert.rejects(db.query("update public.articles set status='published',visibility='public' where id=$1", [before.id]),
        error => error.code === '23514' && /news_body_minimum_800/.test(error.message));
    }));
  }

  await t.test('maintenance flag cannot publish a long draft', async () => transaction(db, async () => {
    const before = await seed(db, article({ status: 'draft', visibility: 'private', content: '文'.repeat(810) + stats }));
    await db.exec("set local trrb.editorial_number_backfill = '20261208'");
    await assert.rejects(db.query("update public.articles set status='published',visibility='public' where id=$1", [before.id]),
      error => error.code === '23514' && /editorial_number_backfill_must_be_format_only/.test(error.message));
  }));

  await t.test('legacy scope is preserved only for exact cosmetic maintenance', async () => transaction(db, async () => {
    const before = await seed(db, article({ title: '法国记录九千五百九十次事件', content: '法国记录九千五百九十次事件。',
      summary: '统计期为五百六十四天', seo_title: '法国记录九千五百九十次事件', seo_description: '研究记录九千五百九十次事件。' }));
    const after = await backfill(db, before.id);
    assert.match(after.content, /9,590次/);
    assert.equal(after.published_at, before.published_at);
  }));

  await t.test('a substantive short revision still fails 800 with the maintenance flag', async () => transaction(db, async () => {
    const before = await seed(db, article());
    await db.exec("set local trrb.editorial_number_backfill = '20261208'");
    await assert.rejects(db.query("update public.articles set content=content||'这是一项新增事实。' where id=$1", [before.id]),
      error => error.code === '23514' && /news_body_minimum_800/.test(error.message));
  }));

  const protectedMutations = [
    ['identity', "id='00000000-0000-4000-8000-000000009999'"],
    ['first publication time', "published_at=published_at+interval '1 hour'"],
    ['creation time', "created_at=created_at+interval '1 hour'"],
    ['source URL', "source_url='https://other.example/report'"],
    ['source name', "source_name='另一个来源'"],
    ['source account', "source_account='another-account'"],
    ['automation source', "automation_source='another-producer'"],
    ['source metadata', "metadata=jsonb_set(metadata,'{evidence,source_url}','\"https://other.example/report\"')"],
    ['human category override metadata', "metadata=metadata||'{\"human_category_override\":\"中国热门头条\"}'::jsonb"],
    ['new review flag', "metadata=metadata||'{\"data_verified\":true}'::jsonb"],
    ['publisher approval', "metadata=metadata||'{\"publisher_authorized_release\":{\"approved\":true,\"approved_by\":\"new-editor\"}}'::jsonb"],
    ['invented review digest', "metadata=metadata||'{\"reviewed_content_sha256\":\"invented\"}'::jsonb"],
    ['author', "author='另一个作者'"],
    ['cover', "cover_image='https://other.example/cover.jpg'"],
    ['future column', "editorial_note='changed'"],
    ['status', "status='draft'"],
    ['visibility', "visibility='private'"],
    ['hidden state', "hidden_at=now()"],
    ['archived state', "archived_at=now()"],
    ['extra fact in body', "content=content||'这是一项新增事实。'"],
    ['extra fact in SEO summary', "seo_description=seo_description||'新增事实。'"],
    ['changed numerical value', "content=replace(content,'九千五百九十','九千九百九十九')"],
  ];
  for (const [name, expression] of protectedMutations) {
    await t.test(`maintenance flag cannot alter ${name}`, async () => transaction(db, async () => {
      const before = await seed(db, article({ content: '文'.repeat(810) + stats }));
      await db.exec("set local trrb.editorial_number_backfill = '20261208'");
      await assert.rejects(db.query(`update public.articles set ${expression} where id=$1`, [before.id]),
        error => error.code === '23514' && /editorial_number_backfill_must_be_format_only/.test(error.message));
    }));
  }
});
