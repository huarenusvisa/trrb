import {windowCheck} from './_shared/newsroom-progress.mjs';
import admin from './_shared/supabase-admin.js';

export const config = { schedule: '8,18,28,38,48,58 * * * *' };
const env=key=>globalThis.Netlify?.env?.get(key)||process.env[key]||'';
const endpoint='https://api.github.com/repos/huarenusvisa/trrb/actions/workflows/rolling-news.yml';
const active=new Set(['queued','in_progress','waiting','requested','pending']);
const hour=3600000;
const redact=e=>String(e?.message||e).replace(/Bearer\s+\S+|gh[pousr]_\S+|github_pat_\S+/gi,'[redacted]').slice(0,240);

// Only completed editorial heartbeats count; a collector alone cannot hide an idle editor.
export function newsroomHealth(rows,lanes,now){
 const cutoff=now-200*60000;
 const missing=lanes.filter(l=>!rows.some(r=>r.pipeline==='rolling-'+l&&Number(r.failed||0)===0&&Date.parse(r.run_at)>=cutoff));
 const groups=new Map();
 for(const r of rows){
  if(!r.details?.run||!lanes.some(l=>r.pipeline==='rolling-'+l))continue;
  const list=groups.get(r.details.run)||[];if(!list.some(x=>x.pipeline===r.pipeline&&!!x.details.refillPass===!!r.details.refillPass))list.push(r);groups.set(r.details.run,list);
 }
 const complete=[...groups.entries()].find(([,list])=>lanes.every(l=>list.some(r=>r.pipeline==='rolling-'+l)));
 let cycle=null;
 if(complete){
  const [run,list]=complete, newest=list[0];
  // Format ISO date independently of locale output punctuation.
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
  const today=parts.year+'-'+parts.month+'-'+parts.day;
  if(newest.details.date===today){
   const total=Number(newest.details.combined||0);
   const latest=lanes.map(l=>list.find(r=>r.pipeline==='rolling-'+l));
   const shortfall=lanes.length===3?Number(newest.details.dueShortfall||0):latest.reduce((n,r)=>n+Math.max(0,Number(r.details.due||0)-Number(r.details[r.pipeline.slice(8)]||0)),0);
   cycle={run,total,shortfall,processed:list.reduce((n,r)=>n+Number(r.processed||0),0),published:list.reduce((n,r)=>n+Number(r.published||0),0),failed:list.reduce((n,r)=>n+Number(r.failed||0),0),budgetDeferred:list.some(r=>r.details.budgetDeferred===true)};
  }
 }
 return {missing,cycle};
}

export function createWatchdog({rest=admin.rest,fetcher=fetch,getEnv=env,now=Date.now,log=console.info,source='netlify-health-monitor',verifyIdle=false,delegateToOperations=false,checkWindow=false}={}){
 return async function wake(_request,context={}){
  if((context.deploy?.context||getEnv('CONTEXT'))!=='production')return new Response(null,{status:204});
  const record=async(failed,details)=>rest('automation_logs',{method:'POST',body:{pipeline:'rolling-watchdog',run_at:new Date(now()).toISOString(),fetched:0,processed:0,published:0,failed,details},prefer:'return=minimal',timeoutMs:2500});
  const alert=async(title,severity,message,details)=>{
   const recent=await rest('automation_notifications',{query:{select:'id',control_key:'eq.global',title:'eq.'+title,created_at:'gte.'+new Date(now()-hour).toISOString(),limit:1},timeoutMs:2500});
   if(recent.length)return false;
   await rest('automation_notifications',{method:'POST',body:{control_key:'global',severity,title,message,details},prefer:'return=minimal',timeoutMs:2500});
   return true;
  };
  try{
   const flags=await rest('automation_controls',{query:{select:'control_key,enabled',control_key:'in.(global,china_hot,us_news)'},timeoutMs:2500});
   const enabled=Object.fromEntries(flags.map(x=>[x.control_key,x.enabled]));
   if(!enabled.global)return new Response(null,{status:204});
   const lanes=[...(enabled.china_hot?['hot','regular']:[]),...(enabled.us_news?['us']:[])];
   if(!lanes.length)return new Response(null,{status:204});
   const pipelines=lanes.map(l=>'rolling-'+l);
   const rows=await rest('automation_logs',{query:{select:'pipeline,run_at,processed,published,failed,details',pipeline:'in.('+pipelines.join(',')+')',run_at:'gte.'+new Date(now()-4*hour).toISOString(),order:'run_at.desc',limit:60},timeoutMs:2500});
   const health=newsroomHealth(rows,lanes,now()),cycle=health.cycle;
   // The explicitly requested verification mode tests the same dispatcher with
   // real controls and current run status. It never manufactures stale heartbeats.
   const verify=verifyIdle&&!health.missing.length&&cycle&&cycle.shortfall>0&&cycle.published===0&&!cycle.budgetDeferred&&!cycle.failed;
   if(verify)await record(0,{outcome:'verification_check',lanes,cycle,source});
   // A completed runner and empty queue are not success. A genuine hour
   // without a public X-sourced story triggers recovery even if all heartbeats
   // are current. Never re-dispatch during an explicit budget pause.
   let publicationStalled=false;
   if(cycle&&cycle.shortfall>0&&cycle.published===0&&!cycle.budgetDeferred){
    const sections=[...(lanes.includes('hot')?['hot-headlines']:[]),...(lanes.includes('regular')?['china-politics']:[]),...(lanes.includes('us')?['iceandpolice','us-politics']:[])];
    const publicRows=await rest('articles',{query:{select:'id,published_at',status:'eq.published',visibility:'eq.public',hidden_at:'is.null',archived_at:'is.null',source_platform:'eq.x',primary_section:'in.('+sections.join(',')+')',and:'(published_at.gte.'+new Date(now()-hour).toISOString()+',published_at.lte.'+new Date(now()).toISOString()+')',limit:1},timeoutMs:2500});
    // Absence of actual public records for a full rolling hour is distinct
    // from a single low-yield cycle. Warn even if a recovery is rate-limited.
    publicationStalled=publicRows.length===0;
   }
   if(publicationStalled&&await alert('新闻采编持续零发布','error','最近60分钟没有实际公开发布的X来源新闻，距累计目标缺'+cycle.shortfall+'篇。系统检查唯一工作流并触发补采恢复。',{...cycle,lanes,source,outcome:'publication_stalled'}))await record(1,{outcome:'publication_stalled',...cycle,lanes,source});
   let window=null;
   if(checkWindow){
    try{window=await windowCheck(rest,lanes,now(),rows);}
    catch(e){await alert('新闻批次核验异常','warning',redact(e),{source,outcome:'window_check_failed'});}
   }
   if(health.missing.length||publicationStalled||verify||window?.recovery){
    const details={outcome:'stale',lanes,missing:health.missing,cycle,publicationStalled,source};
    const sent=health.missing.length&&await alert('新闻采编停摆','error','启用的采编线路超过三小时未完成编辑：'+health.missing.join('、')+'。'+(cycle?'最近一轮发布'+cycle.published+'篇，距累计目标缺'+cycle.shortfall+'篇。':'')+'系统将检查是否可安全恢复。',details);
    if(sent)await record(1,details);
    // No new secret or permissions are provisioned here. Only an existing
    // dedicated dispatch credential may recover the same single workflow.
    const cooldown=await rest('automation_logs',{query:{select:'run_at,details',pipeline:'eq.rolling-watchdog',run_at:'gte.'+new Date(now()-6*hour).toISOString(),order:'run_at.desc',limit:90},timeoutMs:2500});
    const recent=cooldown.filter(r=>!r.run_at||Date.parse(r.run_at)>=now()-hour);
    const sameWindow=recent.filter(r=>!r.details?.window?.slot||!window||r.details.window.slot===window.slot);
    if(sameWindow.some(r=>['recovery_attempt','dispatched'].includes(r.details?.outcome)||(r.details?.outcome==='recovery_blocked'&&(r.details.source||'netlify-health-monitor')===source)))return new Response(null,{status:204});
    // Production Netlify never holds a GitHub dispatch credential. The operations
    // gate independently checks the same heartbeat with its repository job token.
    if(delegateToOperations){
     if(!sameWindow.some(r=>r.details?.outcome==='recovery_requested')){
      await record(0,{outcome:'recovery_requested',source,lanes,window,publicationStalled,via:'github-operations-recovery'});
     }
     return new Response(null,{status:204});
    }
    // An invalid site token must not disable GitHub's job-scoped recovery.
    // Back off the rejected credential only. A new deployment can probe it immediately.
    const site=source==='netlify-health-monitor',deploy=site?getEnv('DEPLOY_ID')||'':'';
    if(site&&cooldown.some(r=>r.details?.source===source&&r.details?.awaitingOperations&&r.details?.deploy===deploy)){
     if(sent)await record(0,{outcome:'awaiting_operations',source,lanes,reason:'site_auth'});
     return new Response(null,{status:204});
    }
    const token=getEnv('GITHUB_AUTOMATION_TOKEN')||getEnv('GH_AUTOMATION_TOKEN');
    try{
     if(!token)throw Error('缺少已授权的 GitHub 工作流恢复凭据');
     const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
     const check=()=>fetcher(endpoint+'/runs?per_page=10',{headers,redirect:'error',signal:AbortSignal.timeout(4000)});
     // Retry a read-only connection failure in the operations job, never
     // repeat an ambiguous POST or an authorization denial.
     const response=await check().catch(e=>{if(source!=='github-operations-recovery')throw e;return check();});
     if(!response.ok)throw Error('GitHub 工作流状态查询 HTTP '+response.status);
     const payload=await response.json();
     if(!Array.isArray(payload.workflow_runs))throw Error('工作流状态响应无效');
     if(payload.workflow_runs.some(r=>active.has(r.status))){if(verify)await record(0,{outcome:'verification_busy',lanes,source});return new Response(null,{status:204});}
     // Explicit verification may wake the desk only when an actual pending X
     // candidate exists; the normal watchdog still requires stale heartbeats.
     if(verify&&!publicationStalled&&!window?.recovery){const ready=await rest('news_candidates',{query:{select:'id',pipeline:'in.('+pipelines.join(',')+')',decision:'in.(pending,retry)',source_url:'like.https://x.com/*',article_id:'is.null',collected_at:'gte.'+new Date(now()-hour*24).toISOString(),limit:1},timeoutMs:2500});if(!ready.length){await record(0,{outcome:'verification_empty',lanes,source});return new Response(null,{status:204});}}
     await record(0,{outcome:'recovery_attempt',window,lanes,source,verification:!!verify,publicationStalled});
     const payloadForRun={ref:'main'};
     if(window?.recovery&&!window.missing.length&&window.outstanding>0&&!health.missing.length)payloadForRun.inputs={drain_backlog:'true'};
     const dispatched=await fetcher(endpoint+'/dispatches',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(4000),body:JSON.stringify(payloadForRun)});
     if(![200,204].includes(dispatched.status))throw Error('GitHub 工作流恢复 HTTP '+dispatched.status);
     await record(0,{outcome:'dispatched',window,lanes,source,verification:!!verify,publicationStalled});
     await alert(verify?'新闻采编恢复链路验收':'新闻采编自动恢复已启动','info',verify&&!publicationStalled?'真实待处理队列存在，原采编工作流处于空闲，恢复验证已成功提交同一个工作流。发布结果仍需核对。':'监控已唤醒唯一采编工作流，等待实际补采、编辑与发布结果。',{outcome:'dispatched',lanes,source,verification:!!verify});
     log(JSON.stringify({event:'rolling-watchdog',outcome:'dispatched',lanes}));
    }catch(error){
     const message=redact(error);
     const awaitingOperations=site&&/HTTP 401$|缺少已授权/.test(message);
     const failure={outcome:'recovery_blocked',error:message,lanes,source,awaitingOperations,deploy};
     await record(1,failure);
     await alert('新闻采编自动恢复受阻','error',message+(awaitingOperations?'。站点恢复凭据不可用，等待现有 GitHub 运维任务复查。尚未确认启动或发布。':'。未确认工作流已启动，请核对运行记录。'),failure);
    }
    return new Response(null,{status:204});
   }
   // Successful Actions status is not a publication success. Warn on zero
   // output while behind target, including an empty eligible queue or budget hold.
   if(cycle&&cycle.shortfall>0&&(cycle.published===0||cycle.failed||cycle.budgetDeferred)){
    const title=cycle.budgetDeferred?'新闻采编预算暂停':cycle.failed?'新闻采编异常':'新闻采编零发布';
    const message='最近一轮实际审核'+cycle.processed+'篇，发布'+cycle.published+'篇，今日累计'+cycle.total+'篇，距当前累计目标缺'+cycle.shortfall+'篇。'+(cycle.budgetDeferred?'预算保护已暂停请求，不自动提高预算。':'请检查候选队列和退稿原因。');
    if(await alert(title,cycle.failed?'error':'warning',message,{...cycle,lanes,source}))await record(cycle.failed?1:0,{outcome:'publication_warning',...cycle,lanes});
   }
   log(JSON.stringify({event:'rolling-watchdog',outcome:cycle&&cycle.shortfall>0&&(cycle.published===0||cycle.failed||cycle.budgetDeferred)?'publication_warning':'healthy',lanes,cycle}));
   return new Response(null,{status:204});
  }catch(error){
   const message=redact(error);
   await record(1,{outcome:'failed',error:message}).catch(()=>{});
   await alert('新闻采编监控异常','error','监控执行失败：'+message,{outcome:'failed',error:message}).catch(()=>{});
   log(JSON.stringify({event:'rolling-watchdog',outcome:'failed',error:message}));
   throw new Error(message);
  }
 };
}
export default createWatchdog({delegateToOperations:true,checkWindow:true});
