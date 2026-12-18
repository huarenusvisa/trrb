import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync}from'node:fs';
import{tmpdir}from'node:os';import{join}from'node:path';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';
import{completeLegalRelease}from'./prepare-legal-release.mjs';
const root=new URL('../',import.meta.url).pathname;
const record=JSON.parse(readFileSync(root+'data/legal/unified-legal-authorities-latest.json')).records.find(r=>r.id==='e4022c24cb2aa11352821a04');
if(!record)throw Error('Official smoke-test opinion unavailable');
const cwd=mkdtempSync(join(tmpdir(),'legal-ai-smoke-'));
try{
 mkdirSync(join(cwd,'data/legal'),{recursive:true});
 const db={schemaVersion:1,count:1,records:[record],datasetVersion:createHash('sha256').update(JSON.stringify([record])).digest('hex')};
 writeFileSync(join(cwd,'data/legal/unified-legal-authorities-latest.json'),JSON.stringify(db));
 const result=spawnSync(process.execPath,[root+'scripts/round15-node7-ai-legal-analysis.mjs'],{cwd,env:{...process.env,ROUND15_AI_BATCH:'3'},encoding:'utf8',timeout:600000,maxBuffer:2000000});
 process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');
 if(result.status!==0)throw Error('Official-text legal analysis smoke test failed');
 const ai=JSON.parse(readFileSync(join(cwd,'data/legal/legal-ai-analysis-latest.json')));
 if(!completeLegalRelease(db,ai)||!ai.analyses[0].factualReview?.supported)throw Error('Incomplete smoke-test result');
 console.log('LEGAL_ANALYSIS_SMOKE_PASS '+JSON.stringify({model:ai.analyses[0].model,title:ai.analyses[0].chineseTitle,officialUrl:record.officialUrl,published:false}));
}finally{rmSync(cwd,{recursive:true,force:true})}
