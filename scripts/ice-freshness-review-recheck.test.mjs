import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('./ice-translate-title-body.mjs', import.meta.url), 'utf8');

test('ICE editorial review retries with the exact freshness evidence context', () => {
  assert.match(source, /const freshnessContext = \{/);
  assert.match(source, /research: context\.research/);
  assert.match(source, /source_created_at: post\.source_created_at/);
  assert.match(source, /needsReviewRecheck\(review,core,freshnessContext\)/);
  assert.doesNotMatch(source, /needsReviewRecheck\(review,core\)\)/);
});
