import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {mergeVerifiedBiaDecisions,verifyBiaPrecedentFirstPage} from './bia-precedent-pdf-verification.mjs';
import {consolidateScotusOpinionRecords} from './lib/scotus-opinion-records.mjs';

const f = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const candidate = {volume:30,reporterPage:249,year:2026,caseName:'Matter of GOMEZ PACHECO',
  citation:'Matter of GOMEZ PACHECO, 30 I&N Dec. 249 (BIA 2026)',officialPdfUrl:'https://www.justice.gov/eoir/media/1473971/dl?inline='};
const pdf = [
  '           Cite as 30 I&N Dec. 249 (BIA 2026)   Interim Decision #4276',
  '                     Matter of Victor Manuel GOMEZ PACHECO, Respondent',
  '                                Decided November 23, 2026',
  '                               Board of Immigration Appeals',
  ' (1) This fixture is a synthetic holding long enough to exercise verification.',
  ' (2) A second numbered statement is included.',
  ' FOR THE RESPONDENT: Example Counsel'
].join('\n');

test('BIA official first-page verifier accepts one matching citation and exact date and rule excerpt', () => {
  const a = verifyBiaPrecedentFirstPage(pdf, candidate);
  assert.equal(a.ok,true);
  assert.equal(a.decisionDate,'2026-11-23');
  assert.match(a.coreRuleEnglish,/^\(1\).* \(2\)/);
  assert.doesNotMatch(a.coreRuleEnglish,/Example Counsel/);
});

test('Mares Villagomez-shaped official PDF accepts a single holding and preserves separate dates', () => {
  const mares={...candidate,reporterPage:262,caseName:'Matter of MARES VILLAGOMEZ'};
  const source=[
    'Cite as 30 I&N Dec. 262 (BIA 2026)   Interim Decision #4278',
    'Matter of Mario MARES VILLAGOMEZ, Respondent',
    'Decided by Board October 8, 2026 1',
    'U.S. Department of Justice',
    'Executive Office for Immigration Review',
    'Board of Immigration Appeals',
    '',
    'This synthetic headnote has a complete, unnumbered statement that precedes the counsel block.',
    'FOR THE RESPONDENT: Example Counsel',
    '1 Pursuant to Order No. 7354-2026, dated November 25, 2026, the Attorney General',
    ' designated the Board’s decision in Matter of Mares Villagomez (BIA Oct. 8, 2026), as precedent.'
  ].join('\n');
  const result=verifyBiaPrecedentFirstPage(source,mares);
  assert.equal(result.ok,true);
  assert.equal(result.decisionDate,'2026-10-08');
  assert.equal(result.precedentDesignationDate,'2026-11-25');
  assert.match(result.precedentDesignationNote,/7354-2026/);
  assert.match(result.coreRuleEnglish,/^This synthetic headnote/);
  assert.doesNotMatch(result.coreRuleEnglish,/Counsel|Order No/);
  assert.equal(verifyBiaPrecedentFirstPage(source.replace('November 25','September 25'),mares).ok,false);
});

test('identity mismatch, invalid date, name mismatch and untethered rule each stay pending', () => {
  for(const altered of [pdf.replace('Dec. 249','Dec. 259'),pdf.replace('November 23','February 31'),
    pdf.replace('GOMEZ PACHECO','ANOTHER RESPONDENT'), pdf.replace('FOR THE RESPONDENT:','Unexpected heading:')]) {
    assert.equal(verifyBiaPrecedentFirstPage(altered,candidate).ok,false);
  }
});
test('one verified new decision advances while another is pending and unrelated verified history is preserved', async () => {
  const old = {...candidate,reporterPage:124,decisionDate:'2026-01-01'};
  const bad = {...candidate,reporterPage:259};
  const changed = {...old,officialPdfUrl:'https://www.justice.gov/eoir/media/1/dl'};
  const result = await mergeVerifiedBiaDecisions([old], [candidate,bad,changed], async item =>
    item.reporterPage === 249 ? verifyBiaPrecedentFirstPage(pdf,item) : {ok:false,reason:'PDF missing'});
  assert.deepEqual(result.decisions.map(d=>d.reporterPage),[249,124]);
  assert.equal(result.added.length,1);
  assert.equal(result.pending.length,2);
  assert.deepEqual(result.decisions.at(-1),old);
});
test('zero new verified decisions cannot delete history or fabricate an update', async () => {
  const checked = {...candidate,decisionDate:'2026-11-23'};
  const result = await mergeVerifiedBiaDecisions([checked], [{...candidate,reporterPage:259}],
    async()=>({ok:false,reason:'not verified'}));
  assert.deepEqual(result.decisions,[checked]);
  assert.equal(result.added.length,0);
  assert.equal(result.pending.length,1);
});
test('SCOTUS accepts a single current opinion and preserves previous-term records', () => {
  const s = f('scripts/round15-node1-supreme-court-collector.mjs');
  assert.doesNotMatch(s,/records.length\s*>=\s*20|latest.length\s*===\s*3/);
  assert.match(s,/records.length\s*>\s*0/);
  assert.match(s,/latest.length\s*>\s*0\s*&&\s*pdfBad\s*===\s*0/);
  assert.match(s,/consolidateScotusOpinionRecords\(\[\.\.\.\(prior\.records/);
});
test('SCOTUS revisions replace the original row while preserving the revision record', () => {
  const records=consolidateScotusOpinionRecords([
    {docket:'25-459',publicationDate:'2026-12-09',caseName:'Salazar v. Paramount Global',officialPdfUrl:'https://www.supremecourt.gov/opinions/26pdf/25-459_2d83.pdf',revisions:[]},
    {docket:'25-459',publicationDate:'2026-12-09',caseName:'Salazar v. Paramount Global Revisions : 12/10/26',officialPdfUrl:'https://www.supremecourt.gov/opinions/26pdf/25-459_new_o7jp.pdf',revisions:[{date:'2026-12-10',url:'https://www.supremecourt.gov/opinions/26pdf/25-459diff_k5fm.pdf'}]}
  ]);
  assert.equal(records.length,1);
  assert.equal(records[0].caseName,'Salazar v. Paramount Global');
  assert.match(records[0].officialPdfUrl,/_new_/);
  assert.equal(records[0].revisions.length,1);
});
test('each collector has independent outcome/fail-safe and successful data is committed before reporting partial failure', () => {
  const path = '.github/workflows/round16-node1-legal-source-sync.yml';
  const s = f(path);
  const ids = ['scotus','circuits','bia','whitehouse','register'];
  for(const id of ids){
    assert.match(s,new RegExp('id: '+id+'\\n\\s+timeout-minutes: 4\\n\\s+continue-on-error: true'));
    assert.match(s,new RegExp(id.toUpperCase()+': \\$\\{\\{ steps\\.'+id+'\\.outcome \\}\\}'));
    assert.match(s,new RegExp('stage_source "\\$'+id.toUpperCase()+'" data/legal/'));
  }
  assert.match(s,/git restore -- "\$file"/);
  assert.match(s,/if: github.event_name != 'pull_request' && github.ref == 'refs\/heads\/main'/);
  assert.ok(s.indexOf('git push origin HEAD:main') < s.indexOf('如实标记失败源'));
});
test('automated commits explicitly hand off only to the existing legal DB, AI and gated production bridge', () => {
  assert.match(f('.github/workflows/round16-node1-legal-source-sync.yml'),/gh workflow run round16-node2-unified-db-sync.yml --ref main/);
  assert.match(f('.github/workflows/round16-node2-unified-db-sync.yml'),/gh workflow run round16-node3-ai-incremental-grounding.yml --ref main/);
  assert.match(f('.github/workflows/round16-node3-ai-incremental-grounding.yml'),/gh workflow run legal-synchronized-production-bridge.yml --ref main/);
  assert.doesNotMatch(f('.github/workflows/round15-node3-bia-precedent.yml'),/^\s+push:/m);
});


test('a missed DB handoff recovers on a subsequent unchanged source run without a second ingestion', () => {
  const workflow = f('.github/workflows/round16-node1-legal-source-sync.yml');
  const dbScript = f('scripts/round15-node6-unified-legal-database.mjs');
  assert.match(workflow,/--check-sync/);
  assert.match(workflow,/steps\.convergence\.outputs\.pending == 'true'/);
  assert.match(dbScript,/if \(checkSyncOnly\)[\s\S]*priorVersion !== datasetVersion[\s\S]*\} else \{\s*writeFileSync/);
});
