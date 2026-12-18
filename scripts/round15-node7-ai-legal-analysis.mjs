import '../netlify/functions/_shared/paid-api-preload.cjs';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyReviewedBiaAnalysis } from './legal-bia-reviewed-analysis.mjs';
import {gunzipSync} from 'node:zlib';
import {LEGAL_MODEL,responseOptions,verifyEvidence,boundedMap,sourceSegments,bindEvidence,officialGrounding} from './legal-analysis-runtime.mjs';
import {completeLegalRelease} from './prepare-legal-release.mjs';

const KEY=process.env.OPENAI_API_KEY||'';
const MODEL=LEGAL_MODEL;
const LIMIT=Math.max(3,Math.min(500,Number(process.env.ROUND15_AI_BATCH||24)));
const DISCLAIMER='仅供信息参考，不构成法律意见，法律效力以官方原文及后续裁判/规则为准';
if(!KEY) throw new Error('Missing OPENAI_API_KEY');
const checks=[];let failures=0;
function check(ok,label,detail=''){checks.push({ok:Boolean(ok),label,detail});if(!ok)failures++;console.log(`${ok?'PASS':'FAIL'} ${label}${detail?` — ${detail}`:''}`)}
function outputText(data){if(data?.output_text)return data.output_text;for(const item of data?.output||[])for(const c of item?.content||[])if(c?.type==='output_text'&&c?.text)return c.text;return''}
function cleanHtml(s=''){return s.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#39;/g,"'").replace(/&quot;/gi,'"').replace(/\s+/g,' ').trim()}
function sha(value){return createHash('sha256').update(String(value)).digest('hex')}
function bindingMetadata(record){return{sourceSystem:record.sourceSystem,authorityType:record.authorityType,issuingBody:record.issuingBody,officialUrl:record.officialUrl,officialPdfUrl:record.officialPdfUrl||null,title:record.title||null,publicationDate:record.publicationDate||null,docket:record.docket||null,citation:record.citation||null,precedentialStatus:record.precedentialStatus||null,sourceKey:record.sourceKey||null}}
function recordFingerprint(record){return sha(JSON.stringify(bindingMetadata(record)))}
function historicalRecordMap(datasetVersion){
  const wanted=String(datasetVersion||'').trim();
  if(!wanted)return null;
  try{
    const hashes=execFileSync('git',['log','--format=%H','--','data/legal/unified-legal-authorities-latest.json'],{encoding:'utf8',timeout:15000}).trim().split(/\s+/).filter(Boolean).slice(0,250);
    for(const commit of hashes){
      try{
        const text=execFileSync('git',['show',`${commit}:data/legal/unified-legal-authorities-latest.json`],{encoding:'utf8',timeout:10000,maxBuffer:30*1024*1024});
        const snapshot=JSON.parse(text);
        if(String(snapshot.datasetVersion||'')!==wanted)continue;
        console.log(`PASS located historical legal dataset ${wanted.slice(0,16)} at ${commit.slice(0,12)} records=${(snapshot.records||[]).length}`);
        return new Map((snapshot.records||[]).map(r=>[String(r.id),r]));
      }catch{}
    }
  }catch(e){console.log(`WARN historical legal dataset lookup unavailable: ${e.message}`)}
  return null;
}
async function fetchTextOnce(url,id){
  const r=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(45000),headers:{'user-agent':'TRRB-Legal-AI/1.0 (+https://trrb.net)','accept':'application/pdf,text/html,*/*;q=0.8'}});
  if(!r.ok)throw new Error(`source ${r.status}`);
  const type=r.headers.get('content-type')||'';
  if(/pdf/i.test(type)||/\.pdf(?:$|[?#])/i.test(r.url)){
    const bytes=Buffer.from(await r.arrayBuffer());
    const pdf=join(tmpdir(),`r15-${id}.pdf`),txt=join(tmpdir(),`r15-${id}.txt`);
    await import('node:fs').then(fs=>fs.writeFileSync(pdf,bytes));
    try{execFileSync('pdftotext',['-layout',pdf,txt],{stdio:'ignore',timeout:45000});return readFileSync(txt,'utf8').replace(/\s+/g,' ').trim()}catch{return''}
  }
  return cleanHtml(await r.text());
}
async function fetchText(url,id){
 let last;
 for(let attempt=0;attempt<3;attempt++){
  try{return await fetchTextOnce(url,id)}catch(e){last=e;if(attempt<2){console.log(`WARN official-source retry ${id} attempt=${attempt+1}: ${e.message}`);await new Promise(r=>setTimeout(r,1000*(attempt+1)))}}
 }
 throw last;
}
async function analyze(record,sourceText,feedback=[],model=MODEL){
  const schema={type:'object',additionalProperties:false,required:['chineseTitle','summary','legalIssue','holdingOrRule','impact','sourceGrounding','disclaimer','evidenceIds'],properties:{evidenceIds:{type:'array',items:{type:'integer'}},chineseTitle:{type:'string'},summary:{type:'string'},legalIssue:{type:'string'},holdingOrRule:{type:'string'},impact:{type:'string'},sourceGrounding:{type:'string'},disclaimer:{type:'string'}}};
  const glossary=[];
  if(/Merit Systems Protection Board/.test(sourceText))glossary.push('Merit Systems Protection Board（MSPB）：功绩制度保护委员会');
  if(/Physical Disability Board of Review/.test(sourceText))glossary.push('Physical Disability Board of Review（PDBR）：身体伤残审查委员会');
  const prompt=`你是唐人日报“美国判例与新规”法律资料编辑。编辑基准日期：${new Date().toISOString().slice(0,10)}。仅依据下方官方原文生成中文解析，不得引入外部案件事实或商业摘要。准确保留案件身份、程序阶段、审查标准、裁判范围，区分实体结论、放弃审查的请求与附带说明，区分多数意见和异议。机构名称依据本案原文；术语表：${glossary.join('；')||'按原文准确翻译'}。${record.sourceSystem==='BIA'?'本案机关为移民上诉委员会。':''}\n记录元数据：${JSON.stringify(record)}\n官方全文（方括号数字为程序分配的程序分段标记，并非官方段落编号）：\n${sourceSegments(sourceText).map((s,i)=>`[${i}] ${s}`).join('\n')}\n要求：标题用清晰的中文陈述案件核心结果；summary为120至320个汉字；legalIssue写本案法律问题；holdingOrRule准确写本案处置及必要理由，不扩大法院实际裁判范围；impact只写本案直接效力与明确标注为可能的影响，不推定原文未标明的先例地位；sourceGrounding说明官方原文依据，不得将程序分段标记称为原文的正式段落编号。只写与本案有关的事实。evidenceIds选择至少两个真实程序分段标记，并非官方段落编号，分别支持案件身份和主要裁判结论，摘录由程序完成。disclaimer固定为“${DISCLAIMER}”。${feedback.length?`上轮事实复核发现问题，请逐项修正：${JSON.stringify(feedback)}`:''}只返回JSON。`;

  const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(240000),headers:{Authorization:`Bearer ${KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model,...responseOptions(model),input:prompt,max_output_tokens:10000,text:{format:{type:'json_schema',name:'trrb_legal_analysis',strict:true,schema}}})});
  const raw=await res.text();if(!res.ok)throw new Error(`OpenAI ${res.status}: ${raw.slice(0,500)}`);const data=JSON.parse(raw),text=outputText(data);if(!text)throw new Error('OpenAI returned no output text');return JSON.parse(text)
}
async function reviewAnalysis(record,analysis,sourceText,model=MODEL){
 const schema={type:'object',additionalProperties:false,required:['supported','issues'],properties:{supported:{type:'boolean'},issues:{type:'array',items:{type:'string'}}}};
 const prompt=`你是独立法律资料事实复核员。编辑基准日期：${new Date().toISOString().slice(0,10)}。仅依据给出的官方原文核对中文解析。只有存在实质性的无依据事实、错误案件/机构身份、颠倒裁判结果、混淆程序或实体处置、夸大裁判效力时，才设supported=false并指出具体错误及原文正确内容。不要因文风、可省略的细节或原文未标注先例地位而拒绝一份事实准确且未自行推定先例地位的解析。摘要不是全文翻译。可能影响明确标注为可能即可，不能将其误认为对既成事实的断言。\n官方URL：${record.officialUrl}\n官方全文：${sourceText}\n待核对解析：${JSON.stringify(analysis)}`;

 const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(240000),headers:{Authorization:`Bearer ${KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model,...responseOptions(model),input:prompt,max_output_tokens:6000,text:{format:{type:'json_schema',name:'legal_factual_review',strict:true,schema}}})});
 const raw=await res.text();if(!res.ok)throw Error(`Factual review HTTP ${res.status}`);return JSON.parse(outputText(JSON.parse(raw)));
}

const db=JSON.parse(readFileSync('data/legal/unified-legal-authorities-latest.json','utf8'));
let prior={analyses:[]};if(existsSync('data/legal/legal-ai-analysis-latest.json')){try{prior=JSON.parse(readFileSync('data/legal/legal-ai-analysis-latest.json','utf8'))}catch{}}
const recordMap=new Map((db.records||[]).map(r=>[String(r.id),r]));
const map=new Map();
const archivedOrphans=[];
const staleMetadata=[];
const seededFingerprints=[];
const historicalReused=[];
if(existsSync('data/legal/releases/accepted.json.gz')){
 const accepted=JSON.parse(gunzipSync(readFileSync('data/legal/releases/accepted.json.gz')));
 if(!completeLegalRelease(accepted.database,accepted.analysis))throw Error('Accepted legal release failed fingerprint validation');
 const priorIds=new Set((prior.analyses||[]).map(a=>a.recordId));
 for(const a of accepted.analysis.analyses||[])if(!priorIds.has(a.recordId)&&a.recordFingerprint)prior.analyses.push(a);
}
const priorRootCurrent=String(prior.datasetVersion||'')===String(db.datasetVersion||'');
const historicalMap=priorRootCurrent?null:historicalRecordMap(prior.datasetVersion);
for(const a of prior.analyses||[]){
  const id=String(a.recordId||'');
  const r=recordMap.get(id);
  if(!r){archivedOrphans.push(id);continue;}
  const fingerprint=recordFingerprint(r);
  const coreFields=['sourceSystem','authorityType','issuingBody','officialUrl','title'];
  if(coreFields.some(field=>String(a[field]??'')!==String(r[field]??''))){staleMetadata.push(`${id}:core-metadata`);continue;}

  if(String(a.recordFingerprint||'').trim()){
    if(String(a.recordFingerprint)!==fingerprint){staleMetadata.push(`${id}:record-fingerprint`);continue;}
  }else if(priorRootCurrent&&String(a.datasetVersion||'')===String(db.datasetVersion||'')){
    seededFingerprints.push(id);
  }else{
    const historical=historicalMap?.get(id);
    const sameHistoricalRecord=historical&&recordFingerprint(historical)===fingerprint;
    const analysisMatchesHistoricalVersion=String(a.datasetVersion||'')===String(prior.datasetVersion||'');
    if(!sameHistoricalRecord||!analysisMatchesHistoricalVersion){staleMetadata.push(`${id}:legacy-binding-changed`);continue;}
    historicalReused.push(id);
  }

  map.set(id,{...a,...(a.factualReview?.supported&&a.evidenceIds?{sourceGrounding:officialGrounding()}:{}),...bindingMetadata(r),datasetVersion:db.datasetVersion,recordFingerprint:fingerprint,disclaimer:DISCLAIMER});
}
const priority={SCOTUS:0,BIA:1,US_CIRCUIT:2,WHITE_HOUSE:3,FEDERAL_REGISTER:4};
const candidates=[...(db.records||[])].filter(r=>r.officialUrl&&!map.has(String(r.id))).sort((a,b)=>(priority[a.sourceSystem]??9)-(priority[b.sourceSystem]??9)||String(b.publicationDate||'').localeCompare(String(a.publicationDate||''))).slice(0,LIMIT);
check((db.records||[]).length>0,'unified legal database available',`records=${(db.records||[]).length}`);
check(db.datasetVersion&&/^[a-f0-9]{64}$/.test(db.datasetVersion),'unified dataset version available',String(db.datasetVersion).slice(0,16));
check(candidates.length>0||map.size>0,'AI analysis has records to process or preserve',`newOrChanged=${candidates.length}; preserved=${map.size}; model=${MODEL}; currentFingerprintsSeeded=${seededFingerprints.length}; historicalUnchangedReused=${historicalReused.length}`);
check(new Set([...map.keys()]).size===map.size,'active Chinese analyses have unique recordId bindings');
let generated=0,sourceFailures=0,modelFailures=0,fallbacks=0;
await boundedMap(candidates,3,async r=>{
 const binding={recordId:r.id,datasetVersion:db.datasetVersion,recordFingerprint:recordFingerprint(r),...bindingMetadata(r)};
 let sourceText;
 try{sourceText=await fetchText(r.officialUrl,r.id);if(sourceText.length<250||sourceText.length>600000)throw Error(`Official text outside supported bounds: ${sourceText.length}`)}
 catch(e){sourceFailures++;console.log(`WARN source ${r.id}: ${e.message}`);return;}
 try{
  let a;let review;
  for(let attempt=0;attempt<3;attempt++){
   const attemptModel=attempt<2?MODEL:'gpt-6.3-astra';
   try{
    a=bindEvidence(await analyze(r,sourceText,review?.issues||[],attemptModel),sourceText);
    a.sourceGrounding=officialGrounding();
    const evidence=verifyEvidence(a,sourceText);
    review=await reviewAnalysis(r,a,sourceText,attemptModel);
    if(!review.supported){console.log(`WARN factual review ${r.id}: ${JSON.stringify(review.issues)}`);continue;}
    a={...a,...evidence,model:attemptModel,factualReview:{supported:true,model:attemptModel},generatedAt:new Date().toISOString()};
    map.set(String(r.id),{...binding,...a,disclaimer:DISCLAIMER});generated++;console.log(`PASS AI analysis and official-text factual review ${r.sourceSystem} ${r.id} chars=${sourceText.length}`);return;
   }catch(e){if(e.code==='NEWS_BUDGET_DEFERRED')throw e;review={issues:[e.message]};console.log(`WARN retry ${r.id} attempt=${attempt+1}: ${e.message}`);}
  }
  throw Error('Independent factual review rejected the analysis');
 }catch(e){modelFailures++;console.log(`WARN model ${r.id}: ${e.message}`)}
});
const analyses=[...map.values()].map(applyReviewedBiaAnalysis).sort((a,b)=>a.sourceSystem.localeCompare(b.sourceSystem)||String(a.recordId).localeCompare(String(b.recordId)));
check(analyses.length>=Math.min(3,Math.max(1,candidates.length)),'Chinese legal analyses generated/preserved',`analyses=${analyses.length}; generated=${generated}`);
check(analyses.every(a=>a.chineseTitle&&a.summary&&a.legalIssue&&a.holdingOrRule&&a.impact&&a.sourceGrounding&&a.disclaimer),'AI analysis fields complete');
check(analyses.every(a=>a.disclaimer===DISCLAIMER),'all analyses include legal-information disclaimer');
check(analyses.every(a=>recordMap.has(String(a.recordId))),'all active analyses bind to current official records');
check(analyses.every(a=>String(a.datasetVersion||'')===String(db.datasetVersion||'')),'all active analyses bind to current dataset version');
check(analyses.every(a=>{const r=recordMap.get(String(a.recordId));return r&&String(a.recordFingerprint||'')===recordFingerprint(r)}),'all active analyses bind to exact current record fingerprints');
check(modelFailures===0,'AI model calls completed without failures',`failures=${modelFailures}`);
check(sourceFailures===0,'official-source extraction reliability acceptable',`sourceFailures=${sourceFailures}/${candidates.length}; groundedFallbacks=${fallbacks}`);
mkdirSync('data/legal',{recursive:true});
writeFileSync('data/legal/legal-ai-analysis-latest.json',JSON.stringify({schemaVersion:2,datasetVersion:db.datasetVersion,scope:'Chinese legal-information analyses grounded only in first-party official source text or, when the bound official text is unavailable, strictly limited to first-party record metadata with explicit insufficiency disclosure. Each analysis is bound to an exact official-record fingerprint. Database layer; not ordinary news articles.',count:analyses.length,analyses},null,2)+'\n');
writeFileSync('round15-node7-ai-legal-analysis-audit.json',JSON.stringify({generatedAt:new Date().toISOString(),datasetVersion:db.datasetVersion,candidates:candidates.length,generated,fallbacks,sourceFailures,modelFailures,count:analyses.length,archivedOrphans,staleMetadata,seededFingerprints:seededFingerprints.length,historicalUnchangedReused:historicalReused.length,checks,failures},null,2)+'\n');
console.log(`ROUND15 NODE7 audit: analyses=${analyses.length}; generated=${generated}; fallbacks=${fallbacks}; archivedOrphans=${archivedOrphans.length}; staleMetadata=${staleMetadata.length}; seededFingerprints=${seededFingerprints.length}; historicalUnchangedReused=${historicalReused.length}; checks=${checks.length}; failures=${failures}`);
if(failures===0)console.log('ROUND15 NODE7 PASS: per-record fingerprinted grounded Chinese legal analysis verified');else{console.log('ROUND15 NODE7 FAIL: Chinese legal analysis pipeline gaps remain');process.exitCode=1}
