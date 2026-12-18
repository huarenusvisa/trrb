import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {completeLegalRelease} from './prepare-legal-release.mjs';
const script=new URL('./prepare-legal-release.mjs',import.meta.url).pathname;
const manifest=readFileSync(new URL('../data/legal/releases/accepted.json',import.meta.url));
const bytes=readFileSync(new URL('../data/legal/releases/accepted.json.gz',import.meta.url));
const release=JSON.parse(gunzipSync(bytes));
function fixture(){
 const cwd=mkdtempSync(path.join(tmpdir(),'legal-release-'));mkdirSync(path.join(cwd,'data/legal/releases'),{recursive:true});
 writeFileSync(path.join(cwd,'data/legal/unified-legal-authorities-latest.json'),JSON.stringify({...release.database,count:release.database.count+1,records:[...release.database.records,{id:'pending'}]}));
 writeFileSync(path.join(cwd,'data/legal/legal-ai-analysis-latest.json'),JSON.stringify(release.analysis));
 writeFileSync(path.join(cwd,'data/legal/releases/accepted.json'),manifest);
 writeFileSync(path.join(cwd,'data/legal/releases/accepted.json.gz'),bytes);
 return cwd;
}
test('pending legal generation preserves entire verified production pair without blocking independent deploys',()=>{
 assert.equal(completeLegalRelease(release.database,release.analysis),true);
 const cwd=fixture(),result=spawnSync(process.execPath,[script],{cwd,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const db=JSON.parse(readFileSync(path.join(cwd,'data/legal/unified-legal-authorities-latest.json')));
 const ai=JSON.parse(readFileSync(path.join(cwd,'data/legal/legal-ai-analysis-latest.json')));
 assert.deepEqual(db,release.database);assert.deepEqual(ai,release.analysis);
 assert.equal(JSON.parse(readFileSync(path.join(cwd,'data/legal/release-status.json'))).pendingRecords,1);
});
test('corrupted snapshots and mismatched fingerprints fail closed',()=>{
 const cwd=fixture();writeFileSync(path.join(cwd,'data/legal/releases/accepted.json'),JSON.stringify({...JSON.parse(manifest),sha256:'invalid'}));
 assert.notEqual(spawnSync(process.execPath,[script],{cwd,encoding:'utf8'}).status,0);
 const ai=structuredClone(release.analysis);ai.analyses[0].recordFingerprint='wrong';
 assert.equal(completeLegalRelease(release.database,ai),false);
});
test('complete current data is selected and cannot be checkpointed if incomplete',()=>{
 const cwd=fixture();
 assert.notEqual(spawnSync(process.execPath,[script,'--checkpoint'],{cwd,encoding:'utf8'}).status,0);
 writeFileSync(path.join(cwd,'data/legal/unified-legal-authorities-latest.json'),JSON.stringify(release.database));
 const result=spawnSync(process.execPath,[script],{cwd,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 assert.equal(JSON.parse(readFileSync(path.join(cwd,'data/legal/release-status.json'))).mode,'current');
});
