import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { applyReviewedBiaAnalysis } from './legal-bia-reviewed-analysis.mjs';

const json = path => JSON.parse(readFileSync(path, 'utf8'));
const priorDb = json('data/legal/unified-legal-authorities-latest.json');
// Rebuild from the checked-in official source snapshot before exercising the UI.
const scratch = mkdtempSync(join(tmpdir(), 'trrb-bia-dates-'));
let db;
try {
  cpSync('data/legal', join(scratch, 'data/legal'), {recursive:true});
  execFileSync(process.execPath, [resolve('scripts/round15-node6-unified-legal-database.mjs')], {cwd:scratch});
  db = json(join(scratch, 'data/legal/unified-legal-authorities-latest.json'));
} finally {
  rmSync(scratch, {recursive:true,force:true});
}
const cases = db.records.filter(r => r.sourceSystem === 'BIA');
const [mkm, mares, aguilar] = [267,262,259].map(page => cases.find(r => r.sourceKey === `BIA:30:${page}`));
const unknown = cases.find(r => !r.decisionDate);

test('verified BIA dates survive without changing links, IDs or counts', () => {
  assert.deepEqual(db.records.map(r => [r.id,r.officialUrl]),priorDb.records.map(r => [r.id,r.officialUrl]));
  assert.equal(mkm.decisionDate,'2026-12-04');
  assert.equal(mares.decisionDate,'2026-10-08');
  assert.equal(mares.precedentDesignationDate,'2026-11-25');
  assert.equal(mares.publicationDate,null);
  assert.equal(aguilar.decisionDate,'2026-11-24');
  assert.equal(unknown.decisionDate,null);
});

test('reader date filter uses decision, not designation; undated cases stay visible without date bounds', () => {
  const ctx = {URLSearchParams, location:{search:'?source=BIA&from=2026-12-04&to=2026-12-04'}};
  const app = readFileSync('legal/legal-app.js','utf8');
  assert.match(app,/  bind\(\);load\(\);/);
  runInNewContext(app.replace('  bind();load();','  Object.assign(globalThis,{state,filtered,card});'),ctx);
  const {state,filtered,card} = ctx;
  state.records = [unknown, mares, mkm, aguilar];
  assert.equal(filtered().map(r=>r.id).join(),mkm.id);
  assert.match(card(mkm),/裁决日期：2026.12.04/);
  state.from = state.to = '2026-10-08';
  assert.equal(filtered().map(r=>r.id).join(),mares.id);
  state.from = state.to = '2026-11-25';
  assert.equal(filtered().length,0);
  state.from = state.to = '';
  assert.equal(filtered().map(r=>r.id).join(),[mkm,aguilar,mares,unknown].map(r=>r.id).join());
  state.sort = 'oldest';
  assert.equal(filtered().map(r=>r.id).join(),[mares,aguilar,mkm,unknown].map(r=>r.id).join());
});

test('reviewed translations replace reused analyses only with exact matched source fingerprints', () => {
  const ai = json('data/legal/legal-ai-analysis-latest.json');
  const before = ai.analyses.find(a=>a.recordId===mkm.id);
  const after = applyReviewedBiaAnalysis(before);
  assert.equal(after.recordFingerprint,before.recordFingerprint);
  assert.match(after.holdingOrRule,/为解决上诉所必需时/);
  assert.match(after.summary,/约旦/);
  assert.doesNotMatch(after.summary,/准许驱逐|被告|董事会/);
  assert.match(applyReviewedBiaAnalysis(ai.analyses.find(a=>a.recordId===mares.id)).sourceGrounding,/2026年10月8日作出裁决.*2026年11月25日.*指定为先例/);
  const reviewedAguilar = applyReviewedBiaAnalysis(ai.analyses.find(a=>a.recordId===aguilar.id));
  assert.match(reviewedAguilar.holdingOrRule,/不得在缺少有效I-693医疗体检表时附条件先批准/);
  assert.match(reviewedAguilar.holdingOrRule,/可以考虑短期延期/);
  assert.match(reviewedAguilar.holdingOrRule,/没有一概禁止.*裁决前.*补充材料/);
  assert.doesNotMatch(reviewedAguilar.holdingOrRule,/未来补交不符合规定/);
  assert.doesNotMatch(reviewedAguilar.impact,/所有在美申请调整身份.*不得事后补交/);
  const changed = {...before,recordFingerprint:'changed'};
  assert.equal(applyReviewedBiaAnalysis(changed),changed);
});
