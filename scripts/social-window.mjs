import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {intakeSlot} from './rolling-news-cycle.mjs';
import admin from '../netlify/functions/_shared/supabase-admin.js';

export async function duePlatforms(slot,rest=admin.rest) {
  if (!/^\d{4}-\d{2}-\d{2}-[0-7]$/.test(slot)) throw Error('Invalid newsroom window');
  const rows=await rest('automation_logs',{query:{
    select:'pipeline',pipeline:'in.(social-window-x,social-window-facebook)',
    'details->>slot':'eq.'+slot,failed:'eq.0',limit:20
  },timeoutMs:8000});
  return ['x','facebook'].filter(p=>!rows.some(r=>r.pipeline==='social-window-'+p));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const slot=process.env.SOCIAL_SLOT ?? intakeSlot(Date.now());
  const destinations=JSON.stringify(await duePlatforms(slot));
  console.log('Social window',slot,'pending',destinations);
  appendFileSync(process.env.GITHUB_OUTPUT,'slot='+slot+'\nplatforms='+destinations+'\n');
}
