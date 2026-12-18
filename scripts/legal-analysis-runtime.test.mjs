import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {LEGAL_MODEL,responseOptions,verifyEvidence,boundedMap,sourceSegments,bindEvidence,officialGrounding} from './legal-analysis-runtime.mjs';
import {retainCourtOpinions,ca8OpinionUrls} from './legal-circuit-retention.mjs';
import {completeLegalRelease} from './prepare-legal-release.mjs';
const source='United States Court of Appeals for the Seventh Circuit. No. 26-1234. The district court dismissed the complaint. We affirm the judgment because the appeal is untimely. This nonprecedential disposition is to be cited in accordance with Federal Rule of Appellate Procedure 32.1.';
const analysis={chineseTitle:'第七巡回法院维持逾期上诉的驳回结果',summary:'法院认定上诉逾期，维持原判。',legalIssue:'上诉是否及时。',holdingOrRule:'维持原判。',impact:'限于本案，为非先例裁定。',sourceGrounding:'依据官方判决原文。',disclaimer:'仅供信息参考，不构成法律意见',evidenceQuotes:['United States Court of Appeals for the Seventh Circuit.','We affirm the judgment because the appeal is untimely.']};
test('supported legal model uses explicit reasoning mode and exact official-text evidence',()=>{
 assert.equal(LEGAL_MODEL,'gpt-6.2-sol');assert.deepEqual(responseOptions(),{reasoning:{effort:'low'}});
 assert.equal(verifyEvidence(analysis,source).sourceChars,source.length);
 assert.throws(()=>verifyEvidence({...analysis,evidenceQuotes:[...analysis.evidenceQuotes,'We reverse the district court.']},source),/absent/);
 assert.throws(()=>verifyEvidence({...analysis,evidenceQuotes:[]},source),/Two/);
});
test('bounded work queue processes every record and limits simultaneous requests',async()=>{
 let active=0,peak=0;const done=[];
 await boundedMap(Array.from({length:72},(_,i)=>i),3,async i=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,1));done.push(i);active--});
 assert.equal(done.length,72);assert.equal(new Set(done).size,72);assert.equal(peak,3);
});
function fixture({reject=false,unavailable=false,accepted=false}={}){
 const cwd=mkdtempSync(join(tmpdir(),'legal-analysis-'));mkdirSync(join(cwd,'data/legal/releases'),{recursive:true});
 const record={id:'test-record',sourceSystem:'US_CIRCUIT',authorityType:'Federal Appellate Opinion',issuingBody:'U.S. Court of Appeals for the Seventh Circuit',officialUrl:'https://media.ca7.uscourts.gov/example',officialPdfUrl:null,title:'Nonprecedential Disposition',publicationDate:null,docket:null,citation:null,precedentialStatus:'unknown',sourceKey:'CIRCUIT:ca7:test'};
 const db={schemaVersion:1,count:1,datasetVersion:'a'.repeat(64),records:[record]};
 writeFileSync(join(cwd,'data/legal/unified-legal-authorities-latest.json'),JSON.stringify(db));
 const empty={count:0,datasetVersion:db.datasetVersion,analyses:[]};writeFileSync(join(cwd,'data/legal/legal-ai-analysis-latest.json'),JSON.stringify(empty));
 if(accepted){const {id,...metadata}=record;delete metadata.jurisdiction;const a={...analysis,...metadata,recordId:id,datasetVersion:'b'.repeat(64),recordFingerprint:createHash('sha256').update(JSON.stringify(metadata)).digest('hex')};
  // Match the canonical binding's fixed property order, including nulls.
  const binding={sourceSystem:record.sourceSystem,authorityType:record.authorityType,issuingBody:record.issuingBody,officialUrl:record.officialUrl,officialPdfUrl:null,title:record.title,publicationDate:null,docket:null,citation:null,precedentialStatus:'unknown',sourceKey:record.sourceKey};a.recordFingerprint=createHash('sha256').update(JSON.stringify(binding)).digest('hex');
  writeFileSync(join(cwd,'data/legal/releases/accepted.json.gz'),gzipSync(JSON.stringify({database:{...db,datasetVersion:a.datasetVersion},analysis:{count:1,datasetVersion:a.datasetVersion,analyses:[a]}})));
 }
 const mock=join(cwd,'mock.mjs');writeFileSync(mock,`const realSetTimeout=globalThis.setTimeout;globalThis.setTimeout=(fn,ms,...args)=>realSetTimeout(fn,Math.min(ms,5),...args);globalThis.fetch=async(url,options)=>{if(String(url).includes("/rest/v1/rpc/"))return Response.json({allowed:true,settled:true});if(!String(url).includes('api.openai.com'))return new Response(${JSON.stringify(source)},{status:${unavailable?503:200},headers:{'content-type':'text/html'}});const body=JSON.parse(options.body);if(!['gpt-6.2-sol','gpt-6.3-astra'].includes(body.model)||body.reasoning.effort!=='low')throw Error('Invalid model request');const review=body.text.format.name==='legal_factual_review';return new Response(JSON.stringify({output_text:JSON.stringify(review?{supported:${!reject},issues:${reject?'["Wrong holding"]':'[]'}}:${JSON.stringify({...analysis,evidenceIds:[0,1]})})}));};`);
 const script=new URL('./round15-node7-ai-legal-analysis.mjs',import.meta.url).pathname;
 const result=spawnSync(process.execPath,['--import',mock,script],{cwd,encoding:'utf8',env:{...process.env,SUPABASE_URL:'https://budget.fixture',SUPABASE_SERVICE_ROLE_KEY:'fixture',OPENAI_API_KEY:'fixture',OPENAI_LEGAL_MODEL:'gpt-6.2-sol'}});
 return{result,db,ai:JSON.parse(readFileSync(join(cwd,'data/legal/legal-ai-analysis-latest.json')))};
}
test('real incremental runner requires bound evidence and a separate factual review before adding an analysis',()=>{
 const {result,db,ai}=fixture();assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(completeLegalRelease(db,ai),true);assert.equal(ai.analyses[0].factualReview.supported,true);
});
test('rejected factual review and missing original text cannot be replaced with completion placeholders',()=>{
 for(const options of [{reject:true},{unavailable:true}]){const{result,ai}=fixture(options);assert.notEqual(result.status,0);assert.equal(ai.count,0);}
});
test('unchanged accepted analyses survive a new dataset version without regeneration',()=>{
 const{result,db,ai}=fixture({accepted:true,unavailable:true});assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(completeLegalRelease(db,ai),true);assert.equal(ai.analyses[0].datasetVersion,db.datasetVersion);
});

test('rolling court windows preserve older opinions and refresh a repeated official URL',()=>{
 const old=Array.from({length:70},(_,i)=>({url:`https://court.gov/${i}.pdf`,text:'old'}));
 const recent=[{url:old[0].url,text:'corrected'},{url:'https://court.gov/new.pdf',text:'new'}];
 const retained=retainCourtOpinions(recent,old);assert.equal(retained.length,71);assert.equal(retained.find(d=>d.url===old[0].url).text,'corrected');assert.ok(old.every(d=>retained.some(r=>r.url===d.url)));
});

test('Eighth Circuit PDF discovery never invents cgi-bin copies of existing opinion files',()=>{
 const html='<a href="../opndir/26/12/261409U.pdf">261409U.pdf</a><script>"/opndir/26/12/253012P.pdf"</script>';
 const urls=ca8OpinionUrls(html).map(d=>d.url);assert.deepEqual(urls,['https://ecf.ca8.uscourts.gov/opndir/26/12/261409U.pdf','https://ecf.ca8.uscourts.gov/opndir/26/12/253012P.pdf']);assert.ok(urls.every(u=>!u.includes('/cgi-bin/')));
});

test('evidence comes from immutable source segments rather than model-copied quotations',()=>{
 const bound=bindEvidence({...analysis,evidenceIds:[0,1],evidenceQuotes:['invented','invented']},source);assert.deepEqual(bound.evidenceQuotes,[sourceSegments(source)[0],sourceSegments(source)[1]]);assert.throws(()=>bindEvidence({...analysis,evidenceIds:[0,999]},source),/real official/);
});

test('source grounding never presents artificial evidence markers as official paragraph numbering',()=>{assert.match(officialGrounding(),/官方原文/);assert.doesNotMatch(officialGrounding(),/第[0-9]+|分段|指纹/)});
