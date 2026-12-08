import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

process.env.SUPABASE_URL = 'https://database.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture-key';

const require = createRequire(import.meta.url);
const { handler } = require('../netlify/functions/public-category-page.js');

test('legacy ICE listing includes the current category name when topic_key is null', async t => {
  let query;
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(String(input));
    query = url.searchParams;
    return new Response(JSON.stringify([{
      id: 'current-category',
      title: 'ICE拘留案件出现新进展',
      summary: '移民与海关执法局公布案件进展。',
      content: '已经核实的案件事实。',
      category_name: 'ICE执法与警情',
      topic_key: null,
      status: 'published',
      visibility: 'public'
    }]), { headers: { 'content-type': 'application/json', 'content-range': '0-0/1' } });
  });

  const response = await handler({
    httpMethod: 'GET',
    queryStringParameters: { category: 'ICE执法动态', page: '1', page_size: '24' }
  });
  const payload = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.match(query.get('or'), /category_name\.eq\.ICE执法与警情/);
  assert.equal(payload.articles.length, 1);
  assert.equal(payload.articles[0].id, 'current-category');
});

test('all active public ICE readers keep the current category alias', () => {
  for (const path of [
    '../netlify/functions/public-articles.js',
    '../netlify/functions/public-home-focus.ts',
    '../netlify/functions/public-home-articles.ts'
  ]) {
    const source = require('node:fs').readFileSync(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /ICE执法与警情/, path);
  }
});
