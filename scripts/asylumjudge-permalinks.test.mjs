import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judgeRoutes, registry, stableSuffix, keyOf, legacyRules } from './asylumjudge-permalinks.mjs';
const published = '.netlify/asylumjudge-bundle/public';
const snapshot = Object.keys(registry).map(key=>({judge_name:key, id: registry[key][0]}));
const {paths} = judgeRoutes(snapshot);
const changed = snapshot.map((row,i)=>({...row,id:'row-' + i}));
assert.deepEqual(judgeRoutes(changed).paths,paths);
assert.throws(()=>judgeRoutes([...snapshot,snapshot[0]]), /ambiguous/);
assert.throws(()=>judgeRoutes(snapshot.slice(1)), /Unmapped/);
assert.equal(keyOf('Lipiec, Keith'), 'keith-lipiec');
assert.equal(stableSuffix('keith-lipiec'),'3ba59c80c187');
assert.equal(stableSuffix('stephanie-arrache'),'6b3603c85256');
const rules = legacyRules(paths,snapshot);
assert.ok(rules.includes('/:lang/judges/stephanie-arrache--cf6f7033d8b2/ /:lang/judges/stephanie-arrache--6b3603c85256/ 301!'));
assert.ok(rules.includes('/judges/keith-lipiec--ba55d05d288c/ /judges/keith-lipiec--3ba59c80c187/ 301!'));
assert.ok(rules.includes('/:lang/judges/andre-carman--44c7f8efd844/ /:lang/judges/andre-carman--1464535cbe4c/ 301!'));
assert.ok(rules.includes('/judges/keith-lipiec--/ /judges/keith-lipiec--3ba59c80c187/ 301!'));
if (existsSync(join(published,'_redirects'))) {
  const all = new Set(readFileSync(join(published,'_redirects'),'utf8').split('\n'));
  for (const rule of rules) assert.ok(all.has(rule),'Missing redirect '+rule);
  for (const rule of all) {
    const [from,target] = rule.split(' ');
    if (!/^\/(?:\:lang\/)?judges\/.+/.test(from)) continue;
    for(const lang of from.startsWith('/:lang/') ? ['en','es','fr','pt-br','hi','zh-hant','ru','ar','tr']:['']) {
      const final=target.replace(':lang',lang);
      assert.ok(existsSync(join(published,final,'index.html')), 'Missing destination: '+final);
    }
  }
  const brand=readFileSync(join(published,'asylumjudge/domain-brand.js'),'utf8');
  assert.ok(brand.includes('judges/andre-carman--1464535cbe4c'));
  assert.ok(!brand.includes('/*ASYLUMJUDGE_ROUTES*/null'));
}
console.log('Judge permalink and historical redirect checks passed:',snapshot.length,'profiles,',rules.length,'rules');
