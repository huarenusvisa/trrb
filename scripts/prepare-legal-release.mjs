import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const dbPath='data/legal/unified-legal-authorities-latest.json';
const aiPath='data/legal/legal-ai-analysis-latest.json';
const snapshot='data/legal/releases/accepted.json';
const digest=value=>createHash('sha256').update(value).digest('hex');
const fields=['chineseTitle','summary','legalIssue','holdingOrRule','impact','sourceGrounding','disclaimer'];
const binding=r=>({sourceSystem:r.sourceSystem,authorityType:r.authorityType,issuingBody:r.issuingBody,officialUrl:r.officialUrl,officialPdfUrl:r.officialPdfUrl||null,title:r.title||null,publicationDate:r.publicationDate||null,docket:r.docket||null,citation:r.citation||null,precedentialStatus:r.precedentialStatus||null,sourceKey:r.sourceKey||null});

export function completeLegalRelease(db,ai){
 const records=db?.records,analyses=ai?.analyses;
 if(!Array.isArray(records)||!records.length||!Array.isArray(analyses)||
   !db.datasetVersion||db.datasetVersion!==ai.datasetVersion||db.count!==records.length||ai.count!==analyses.length||records.length!==analyses.length)return false;
 const byId=new Map(analyses.map(a=>[a.recordId,a]));
 if(byId.size!==records.length||new Set(records.map(r=>r.id)).size!==records.length)return false;
 return records.every(r=>{
  const a=byId.get(r.id);
  return r.id&&a&&fields.every(k=>typeof a[k]==='string'&&a[k].trim())&&a.disclaimer.includes('不构成法律意见')&&
   a.datasetVersion===db.datasetVersion&&a.recordFingerprint===digest(JSON.stringify(binding(r)))&&
   ['sourceSystem','authorityType','issuingBody','officialUrl','title'].every(k=>String(a[k]??'')===String(r[k]??''));
 });
}

export function prepareLegalRelease({checkpoint=false}={}){
 const db=JSON.parse(readFileSync(dbPath)),ai=JSON.parse(readFileSync(aiPath));
 if(checkpoint){
  if(!completeLegalRelease(db,ai))throw Error('Cannot checkpoint an incomplete legal generation');
  const bytes=Buffer.from(JSON.stringify({database:db,analysis:ai}));
  if(existsSync(snapshot)&&JSON.parse(readFileSync(snapshot)).sha256===digest(bytes))return;
  writeFileSync(snapshot+'.gz',gzipSync(bytes,{mtime:0}));
  writeFileSync(snapshot,JSON.stringify({schemaVersion:1,sourceSha:process.env.GITHUB_SHA||process.env.COMMIT_REF||'',datasetVersion:db.datasetVersion,count:db.count,sha256:digest(bytes)},null,2)+'\n');
  return;
 }
 let status={mode:'current',datasetVersion:db.datasetVersion,count:db.count,pendingRecords:0};
 if(!completeLegalRelease(db,ai)){
  const manifest=JSON.parse(readFileSync(snapshot));
  const bytes=gunzipSync(readFileSync(snapshot+'.gz'));
  if(digest(bytes)!==manifest.sha256)throw Error('Accepted legal release checksum mismatch');
  const accepted=JSON.parse(bytes);
  if(!completeLegalRelease(accepted.database,accepted.analysis)||accepted.database.datasetVersion!==manifest.datasetVersion||accepted.database.count!==manifest.count)
   throw Error('Accepted legal release failed exact coverage and fingerprint checks');
  // Preserve the entire previously accepted pair, never mix pending records
  // with another generation's analyses. Source files remain unchanged in Git.
  writeFileSync(dbPath,JSON.stringify(accepted.database,null,2)+'\n');
  writeFileSync(aiPath,JSON.stringify(accepted.analysis,null,2)+'\n');
  const readyIds=new Set(ai.analyses.map(a=>a.recordId));
  status={mode:'accepted-snapshot',datasetVersion:manifest.datasetVersion,count:manifest.count,sourceSha:manifest.sourceSha,pendingDatasetVersion:db.datasetVersion,pendingRecords:db.records.filter(r=>!readyIds.has(r.id)).length};
  console.warn('Legal generation pending; preserved the last complete accepted legal release while publishing independent application changes.');
 }
 writeFileSync('data/legal/release-status.json',JSON.stringify(status,null,2)+'\n');
 console.log('LEGAL_RELEASE='+JSON.stringify(status));
 return status;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)prepareLegalRelease({checkpoint:process.argv.includes('--checkpoint')});
