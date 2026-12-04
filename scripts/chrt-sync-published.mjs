// One-time repair of already-published records; no collection, AI calls or deletion.
import {supabase, buildChrtRecord} from './china-hot-li-teacher-ingest.mjs';
import {createChrtPoster} from './chrt-oidc.mjs';
import {readAllPages} from './paged-read.mjs';
import {chrtPublishedQuery,isPoliticalPersecution,chrtReceiptStats} from './chrt-published-selection.mjs';

const allHistory=process.env.CHRT_SYNC_LOOKBACK_HOURS==='all';
const hours = allHistory ? null : Number(process.env.CHRT_SYNC_LOOKBACK_HOURS || 72);
if (!allHistory && (!Number.isInteger(hours) || hours < 6 || hours > 672)) throw new Error('CHRT repair window must be all or 6–672 hours');
const rows = await readAllPages(page => supabase('articles', {query:{
  ...chrtPublishedQuery(allHistory?null:new Date(Date.now()-hours*3600000).toISOString()),...page,
}}), {pageSize:100,maxRows:100000});
const persecutionRows=rows.filter(isPoliticalPersecution);
console.log(JSON.stringify({event:'chrt-source-audit',published:rows.length,politicalPersecution:persecutionRows.length,allHistory,manualOrOtherSourcesIncluded:true}));
const records=rows.filter(row=>row.topic_key!=='ren-zhengfei').map(buildChrtRecord);
if(!records.length){console.log(JSON.stringify({received:0,inserted:0}));process.exit(0);}
const post=createChrtPoster();
const total={received:0,inserted:0,duplicates:0,rejected:0,removed:0,excluded:0};
for(let offset=0;offset<records.length;offset+=40){
  const batch=records.slice(offset,offset+40);
  const response=await post(batch);
  if(!response.ok)throw new Error(`CHRT: ${response.status} ${(await response.text()).slice(0,500)}`);
  const result=await response.json();
  const receipt=chrtReceiptStats(result,batch.length);
  for(const key of Object.keys(total))total[key]+=receipt[key]||0;
  console.log(JSON.stringify({offset,...result}));
}
console.log(JSON.stringify({event:'chrt-published-recovery',lookbackHours:allHistory?'all':hours,politicalPersecution:persecutionRows.length,...total}));
