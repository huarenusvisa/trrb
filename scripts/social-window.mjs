import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {intakeSlot} from './rolling-news-cycle.mjs';
import admin from '../netlify/functions/_shared/supabase-admin.js';

export async function duePlatforms(slot,rest=admin.rest) {
  if (!/^\d{4}-\d{2}-\d{2}-[0-7]$/.test(slot)) throw Error('Invalid newsroom window');
  // A completed batch is not a receipt for later stories in the same slot.
  // Ask the same queue as the publisher. No provider call on an empty queue.
  const started=await rest('social_sync_start',{query:{select:'platform'},timeoutMs:8000});
  const due=[];
  for(const destination of ['x','facebook']){
    if(!started.some(r=>r.platform===destination)){
      due.push(destination); // Publisher checks account identity before initialising.
      continue;
    }
    const candidates=await rest('rpc/social_sync_candidates',{
      method:'POST',body:{destination},query:{select:'id',limit:1},timeoutMs:8000
    });
    if(!Array.isArray(candidates))throw Error('Invalid social queue');
    if(candidates.length)due.push(destination);
  }
  return due;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const slot=process.env.SOCIAL_SLOT || intakeSlot(Date.now());
  const destinations=JSON.stringify(await duePlatforms(slot));
  console.log('Social window',slot,'pending',destinations);
  appendFileSync(process.env.GITHUB_OUTPUT,'slot='+slot+'\nplatforms='+destinations+'\n');
}
