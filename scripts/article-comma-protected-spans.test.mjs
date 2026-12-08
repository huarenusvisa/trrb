import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Fresh offline PostgreSQL, using the same pinned runtime as the numeral tests.
const modulePath = process.env.TRRB_PGLITE_MODULE;
const { PGlite } = modulePath ? await import(pathToFileURL(modulePath)) : await import('@electric-sql/pglite');
const db = new PGlite();
await db.exec(await readFile(new URL('../supabase/migrations/20261208231305_article_comma_protected_spans.sql', import.meta.url), 'utf8'));

// The first case is the reviewed db4cfcd4 article paragraph. Later cases make
// substring overlap, nested protection and literal sentinel characters explicit.
const cases = [
  ["这也说明为何不能把20,000人乘以1,000,000美元，就宣布至少有20,000,000,000美元离开中国。1,000,000美元是入选这类研究的个人门槛，不是每个人过境时实际转移的资金。有人迁居前已经在境外持有投资，有人迁居后仍把相当部分财富留在国内。净流出还涉及流入与流出两组人，这两组人的平均财富不一定相同。只掌握人数和门槛，既算不出资金净流量，也不能用这个乘积估算某年国内银行少了多少存款。","这也说明为何不能把20,000人乘以1,000,000美元，就宣布至少有20,000,000,000美元离开中国。1,000,000美元是入选这类研究的个人门槛，不是每个人过境时实际转移的资金。有人迁居前已经在境外持有投资，有人迁居后仍把相当部分财富留在国内。净流出还涉及流入与流出两组人，这两组人的平均财富不一定相同。只掌握人数和门槛，既算不出资金净流量，也不能用这个乘积估算某年国内银行少了多少存款。"],
  ["中文先20,000,再列20,000,000,000,结束。","中文先20,000，再列20,000,000,000，结束。"],
  ["中文先1,000，再1,000,000，重复1,000，最后1,000,000,000。","中文先1,000，再1,000,000，重复1,000，最后1,000,000,000。"],
  ["中文先1,000,000,000，再1,000，再1,000,000。","中文先1,000,000,000，再1,000，再1,000,000。"],
  ["金额1,000.50,另有1,000,000.50,调整-1,000,000.00。","金额1,000.50，另有1,000,000.50，调整-1,000,000.00。"],
  ["中文1,000；https://example.org/1,000,000?q=a,b 后文,结尾。","中文1,000；https://example.org/1,000,000?q=a,b 后文，结尾。"],
  ["中文https://example.org/a,b 和https://example.org/a,b,c ，后文,结尾。","中文https://example.org/a,b 和https://example.org/a,b,c ，后文，结尾。"],
  ["中文1,000；<span data-n=\"1,000,000\" title=\"a,b\">正文,后文</span>，结束。","中文1,000；<span data-n=\"1,000,000\" title=\"a,b\">正文，后文</span>，结束。"],
  ["中文1,000；`1,000,000,a,b`，正文,后文。","中文1,000；`1,000,000,a,b`，正文，后文。"],
  ["中文1,000\n```text\n1,000,000,a,b\n```\n正文,后文","中文1,000\n```text\n1,000,000,a,b\n```\n正文，后文"],
  ["中文1,000；`<span title=\"a,b\">https://example.org/1,000,000?q=a,b</span>`，正文,后文。","中文1,000；`<span title=\"a,b\">https://example.org/1,000,000?q=a,b</span>`，正文，后文。"],
  ["中文\u00011\u0002,金额1,000,结尾。","中文\u00011\u0002，金额1,000，结尾。"],
  ["## 标题\n###小标题\n正文,后文","标题\n小标题\n正文，后文"],
  ["中文## 小节,后文","中文小节，后文"],
  ["## English,a,b","English,a,b"],
  ["### 标题","标题"],
  ["## 标题\\n### 小标题,正文","标题\\n小标题，正文"],
  ["中文,后文,仍有20,000项。","中文，后文，仍有20,000项。"],
  ["English,a,b with 1,000,000","English,a,b with 1,000,000"],
  [null,null],
  ["",""],
];

try {
  for (const [before, expected] of cases) {
    const { rows } = await db.query('select public.trrb_chinese_commas($1) as actual', [before]);
    assert.equal(rows[0].actual, expected, before ?? 'null');
    const second = await db.query('select public.trrb_chinese_commas($1) as actual', [expected]);
    assert.equal(second.rows[0].actual, expected, `idempotent: ${expected}`);
  }
  const { rows } = await db.query("select provolatile, prosecdef from pg_proc where oid='public.trrb_chinese_commas(text)'::regprocedure");
  assert.equal(rows[0].provolatile, 'i');
  assert.equal(rows[0].prosecdef, false);
  console.log(`PASS: ${cases.length} comma protected-span cases, ${cases.length} idempotence cases; immutable invoker function.`);
} finally { await db.close(); }
