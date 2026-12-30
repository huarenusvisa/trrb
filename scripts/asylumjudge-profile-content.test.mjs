import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { profileTable } from './asylumjudge-profile-content.mjs';


const output = '.netlify/asylumjudge-bundle/public/';
const carmanSlug = (await readdir(output + 'en/judges')).find((name) => name.startsWith('andre-carman--'));
assert.ok(carmanSlug, 'Andre Carman profile must be generated from the current EOIR extract');
const carman = await readFile(output + `en/judges/${carmanSlug}/index.html`, 'utf8');
assert.match(carman, /id="yearly"[^>]*>[\s\S]*?<b>FY 2026<\/b>/);
assert.match(carman, /id="nationality"[^>]*>[\s\S]*?Colombia/);
assert.match(carman, /href="\/en\/courts\/[a-z0-9-]+\/"/);
assert.match(carman, new RegExp(`rel="canonical" href="https://asylumjudge.com/en/judges/${carmanSlug}/"`));
assert.match(carman, /name="robots" content="index,follow/);
assert.equal(carmanSlug, 'andre-carman--1464535cbe4c');
for (const [locale, court] of [['en','newark-new--new'],['en','portland-poo--poo'],['fr','detroit-det--det'],['es','seattle-sea--sea']]) {
  const html = await readFile(output + `${locale}/courts/${court}/index.html`, 'utf8');
  // The source snapshot advances over time; assert a valid FY 2026 EOIR
  // reporting period rather than pinning CI to the July 2026 extract.
  const match = html.match(/id="court-source"[^>]*>FY 2026 · 2025-10-01 – (2026-\d{2}-\d{2}) · EOIR/);
  assert.ok(match, 'Court profile must expose a verifiable FY 2026 EOIR reporting period');
  assert.ok(match[1] >= '2026-01-01' && match[1] <= '2026-09-30', 'Court reporting period must remain within FY 2026');
  assert.match(html, new RegExp(`id="judge-list"[^>]*>[\\s\\S]*?href="/${locale}/judges/`));
  assert.match(html, new RegExp(`rel="canonical" href="https://asylumjudge.com/${locale}/courts/${court}/"`));
}
const table = profileTable([
  {name:'<sample>',grants:49,denials:0,total_asylum_decisions:49},
  {name:'enough',grants:25,denials:25,total_asylum_decisions:50}
], 'en', 'Sample', row => row.name === '<sample>' ? '&lt;sample&gt;' : row.name);
assert.match(table, /Fewer than 50; rate hidden/);
assert.match(table, /50\.0%/);
assert.doesNotMatch(table, /100\.0%/);

const proxy = await readFile('asylumjudge/immigration-judges-proxy.js', 'utf8');
const id = '44c7f8ef-d844-4dd5-b48d-c6f6ec92f26a';
let calls = 0;
let upstream = { judge: { id, judge_name: 'Carman, Andre' } };
let status = 200;
const context = { exports:{}, URL, AbortSignal, console:{error(){}}, fetch:async () => {
  calls++;
  return { ok:status===200, status, headers:new Headers({'content-type':'application/json'}), text:async()=>JSON.stringify(upstream) };
}};
runInNewContext(proxy, context);
const request = params => context.exports.handler({httpMethod:'GET',queryStringParameters:params});
let response = await request({mode:'detail',id:'not-a-valid-id'});
assert.equal(response.statusCode,400);
assert.equal(calls,0,'invalid IDs must not reach the upstream');
response = await request({mode:'detail',id});
assert.equal(response.statusCode,200);
assert.equal(JSON.parse(response.body).judge.id,id);
upstream = {judge:{id:'9dbc9f4a-e3b7-4186-8483-994eb431d142',judge_name:'Wrong judge'}};
response = await request({mode:'detail',id});
assert.equal(response.statusCode,502);
assert.doesNotMatch(response.body,/Wrong judge/);
assert.equal(response.headers['Cache-Control'],'no-store');
upstream = {court:{court_name:'Newark (NEW)',court_state:'NJ'}};
assert.equal((await request({mode:'court-detail',court:'Newark (NEW)',state:'NJ'})).statusCode,200);
assert.equal((await request({mode:'court-detail',court:'Portland (POO)',state:'OR'})).statusCode,502);
status = 404; upstream = {error:'not_found'};
assert.equal((await request({mode:'detail',id})).statusCode,404);
console.log('Verified static profile tables, canonical court links, sample suppression and proxy identity checks.');

// Exercise the exact deployable proxy and snapshot across a complete upstream outage.
import {createRequire} from 'node:module';
const req = createRequire(import.meta.url);
const bundled = req('../.netlify/asylumjudge-bundle/netlify/functions/immigration-judges.js');
const savedFetch = globalThis.fetch;
const liveBackup = async params => {
  const r = await bundled.handler({httpMethod:'GET',queryStringParameters:params});
  assert.equal(r.statusCode,200,JSON.stringify(params));
  assert.equal(r.headers['Cache-Control'],'no-store');
  const result = JSON.parse(r.body);
  assert.equal(result.source_mode,'verified_snapshot');
  assert.ok(result.source_snapshot_date);
  return result;
};
try {
  globalThis.fetch = async()=>new Response('Service temporarily unavailable',{status:503});
  const list=await liveBackup({mode:'directory'});
  assert.ok(list.count>=1240);
  const judge=list.results.find(r=>r.judge_name==='Carman, Andre');
  const result=await liveBackup({mode:'detail',id:judge.id});
  assert.equal(result.judge.id,judge.id);
  assert.ok(result.yearly.some(y=>Number(y.fiscal_year)===2026));
  assert.ok(result.nationality_yearly.some(r=>r.nationality==='Colombia'));
  const bos=await liveBackup({mode:'court-detail',court:'Boston (BOS)',state:'MA',fy:'2026'});
  assert.equal(bos.court.court_name,'Boston (BOS)');
  assert.ok(bos.judges.length);
  assert.ok((await liveBackup({mode:'courts',state:'MA',fy:'2024'})).courts.every(c=>c.court_state==='MA'));
  assert.ok((await liveBackup({mode:'states',fy:'2026'})).national);
  assert.ok((await liveBackup({mode:'trend-locations'})).locations.length);
  assert.ok((await liveBackup({mode:'state-trend',state:'NY'})).periods.length);
  assert.ok((await liveBackup({mode:'nationalities'})).countries.length);
  assert.equal((await bundled.handler({httpMethod:'GET',queryStringParameters:{mode:'detail',id:'00000000-0000-0000-0000-000000000000'}})).statusCode,503);
  globalThis.fetch=async()=>{throw new Error('simulated timeout')};
  assert.equal((await liveBackup({mode:'detail',id:judge.id})).judge.id,judge.id);
  globalThis.fetch=async()=>new Response('{}',{status:404});
  assert.equal((await bundled.handler({httpMethod:'GET',queryStringParameters:{mode:'detail',id:judge.id}})).statusCode,404);
} finally {globalThis.fetch=savedFetch}
console.log('Verified bundled snapshot fallback, identity, years, small samples and genuine 404 handling.');

// The AsylumJudge public release must remain usable when the older shared API
// has not yet received the new profiles, and must not attach results by surname.
const roster=JSON.parse(await readFile('data/asylumjudge-roster.json','utf8')).roster;
const release=JSON.parse(await readFile(output+'eoir-monthly.json','utf8'));
const incoming=roster.filter(r=>r.id);
assert.equal(incoming.length,141);
assert.ok(incoming.every(r=>r.bio?.source_url?.startsWith('https://www.justice.gov/') && r.bio.appointment_date));
assert.equal(incoming.filter(r=>r.link).length,139);
const directory=await liveBackup({mode:'directory'});
assert.equal(directory.count,roster.filter(r=>r.name!=='Test IJ for OIT YYY').length);
assert.ok(!directory.results.some(r=>r.judge_name==='Test IJ for OIT YYY'));
assert.equal(directory.results.filter(j=>j.no_published_cases).length,51);
const fixtureId='53315661-5120-4ebb-9740-38a1e9aae115';
assert.equal((await request({mode:'detail',id:fixtureId})).statusCode,404);
const fixturePath='judges/test-ij-for-oit-yyy--533156615120/';
assert.ok(!(await readFile(output+'sitemap-judges.xml','utf8')).includes(fixturePath));
for (const lang of ['','en/','es/','fr/','pt-br/','hi/','zh-hant/','ru/','ar/','tr/']) {
  const notice=await readFile(output+lang+fixturePath+'index.html','utf8');
  assert.ok(notice.includes('name="robots" content="noindex,follow"'));
  assert.ok(notice.includes('href="/'+lang+'"'));
  assert.doesNotMatch(notice,/data-judge-id=|application\/ld\+json|Webex/);
  assert.doesNotMatch(await readFile(output+lang+'index.html','utf8'),/test-ij-for-oit-yyy|Test IJ for OIT YYY/i);
}
for (const month of release.months) {
  const events=directory.results.flatMap(j=>j.monthly).filter(m=>m.month===month.month);
  for (const field of ['total_asylum_decisions','grants','denials','other_decisions'])
    assert.equal(events.reduce((n,r)=>n+r[field],0)+(month.unassigned_before_appointment?.[field]||0),month[field],month.month+' '+field);
  assert.ok(events.every(r=>r.adjudicated_decisions>=50 || r.approval_rate===null));
}
assert.deepEqual(release.months.map(m=>m.unassigned_before_appointment?.total_asylum_decisions||0),[1,0,0]);
assert.equal(release.months[0].unassigned_before_appointment.other_decisions,1);
assert.equal(directory.results.filter(j=>j.webex?.links?.length).length,840);
for (const row of roster.filter(r=>r.hearing_name)) {
  const judge=directory.results.find(j=>j.eoir_code===row.code);
  assert.equal(judge.judge_name,row.name);
  assert.ok(row.hearing_name.endsWith('('+row.code+')'));
  assert.equal(judge.webex.links[0].webex_url,row.link[1]);
}
for(const row of incoming){
  const record=await liveBackup({mode:'detail',id:row.id});
  assert.equal(record.judge.judge_name,row.name);
  assert.equal(record.judge.court_name,row.court);
  assert.equal(record.judge.court_basis,row.court_basis);
  const start=new Date(row.bio.appointment_date+' UTC').toISOString().slice(0,7);
  if(row.src) assert.ok(record.judge.data_start_date.slice(0,7)>=start,row.name+' before appointment');
  for(const m of record.judge.monthly) assert.ok(m.month>=start);
  assert.equal(record.background.source_url,row.bio.source_url);
  assert.equal(record.judge.webex?.links?.[0]?.webex_url,row.link?.[1]);
  if(!row.src)assert.equal(record.judge.approval_rate,null);
}
const babbin=await readFile(output+'judges/dana-babbin--db159f47503b/index.html','utf8');
assert.match(babbin,/data-court-basis="appointment"/);
assert.match(babbin,/Chelmsford \(CHE\)/);
assert.doesNotMatch(babbin,/eoir\.webex\.com\/meet\/|Hyattsville|2025-09-25/);
assert.match(babbin,/data-missing-months>2026-09/);
const beach=await readFile(output+'judges/jackson-beach--41cb748c6041/index.html','utf8');
assert.match(beach,/data-missing-months>2026-09 · 2026-11/);
assert.doesNotMatch(beach,/eoir\.webex\.com\/meet\//);
console.log('Verified all new judge identities, sources, Webex links and three monthly outcome totals');
