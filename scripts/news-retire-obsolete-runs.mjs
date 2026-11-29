import {fileURLToPath} from 'node:url';

export async function retireObsoleteNewsRuns({repository,sha,token,request=fetch,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))}) {
  if(!/^[\w.-]+\/[\w.-]+$/.test(repository||'')||!/^[0-9a-f]{40}$/.test(sha||'')||!token)throw new Error('Missing valid retirement configuration');
  const base=`https://api.github.com/repos/${repository}`;
  const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10'};
  async function read(path){const response=await request(base+path,{headers,signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error(`Read workflow state: ${response.status}`);return response.json();}
  const current=async()=> (await read('/git/ref/heads/main')).object?.sha===sha;
  if(!await current())return {skipped:'verification-is-no-longer-main',retired:[]};
  const runs=(await read('/actions/workflows/operations-control-plane.yml/runs?status=in_progress&per_page=100')).workflow_runs||[];
  const retired=[];
  for(const run of runs){
    if(run.head_branch!=='main'||run.head_sha===sha||run.status!=='in_progress'||!/^TRRB Operations \[(?:push|ice|china-hot)\]$/.test(run.name)||!Number.isSafeInteger(run.id))continue;
    if(!await current())break;
    const cancelled=await request(`${base}/actions/runs/${run.id}/cancel`,{method:'POST',headers,signal:AbortSignal.timeout(20000)});
    if(![202,409].includes(cancelled.status))throw new Error(`Cancel obsolete news run ${run.id}: ${cancelled.status}`);
    await delay(2000);
    const latest=await read(`/actions/runs/${run.id}`);
    if(latest.status==='completed'){retired.push({id:run.id,method:'normal'});continue;}
    if(latest.status!=='in_progress'||latest.head_sha!==run.head_sha||!await current())continue;
    // Only an obsolete run that did not respond to ordinary cancellation may
    // use the documented endpoint that terminates always() jobs.
    const forced=await request(`${base}/actions/runs/${run.id}/force-cancel`,{method:'POST',headers,signal:AbortSignal.timeout(20000)});
    if(![202,409].includes(forced.status))throw new Error(`Force-cancel obsolete news run ${run.id}: ${forced.status}`);
    retired.push({id:run.id,method:'force-requested'});
  }
  return {retired};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await retireObsoleteNewsRuns({repository:process.env.REPOSITORY,sha:process.env.CURRENT_SHA,token:process.env.GH_TOKEN})));
