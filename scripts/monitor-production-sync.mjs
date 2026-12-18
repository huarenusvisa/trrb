#!/usr/bin/env node
/**
 * TRRB production parity check. A failing run produces the repository's
 * existing GitHub Actions failure email (subject: Run failed).
 * Source of truth: GitHub main, Supabase published articles, Netlify live.
 */
import {isWorkflowOnlyDifference} from './production-parity-policy.mjs';
import {readFileSync} from 'node:fs';
import {incidentTransition} from './incident-state.mjs';
import {currentTopicChecks, hasTopicDocument} from './production-topic-policy.mjs';
const SITE = 'https://trrb.net';
const PROJECT = 'https://fwiznbpsqkfgkvyznebz.supabase.co';
const MAX_LAG = 20 * 60_000;
const NOW = Date.now();
const failures = [];
const outcomes = [];
const snooze = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function request(url, {headers={}, expectText=false, timeout=16000}={}) {
  let last;
  for (let attempt=0; attempt<3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {'Cache-Control':'no-cache',...headers},
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw new Error('HTTP '+response.status+' for '+new URL(url).pathname);
      if(expectText) return await response.text();
      return await response.json();
    } catch(error) { last=error; if(attempt<2) await snooze(600*(attempt+1)); }
  }
  throw last;
}

async function verifySite() {
  const feature = await request(SITE+'/?monitor='+NOW,{expectText:true});
  const source = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const topics = currentTopicChecks(source,feature);
  failures.push(...topics.failures);
  for (const {id,href,image} of topics.cards) {
    try {
      const markup = await request(SITE+href+'?monitor='+NOW,{expectText:true});
      if (!hasTopicDocument(markup,SITE+href)) failures.push('当前专题正文或canonical不匹配：'+id+' / '+href);
      else outcomes.push('当前专题正常：'+id+' / '+href);
    } catch(e) { failures.push('当前专题请求失败 '+id+': '+String(e.message||e)); }
    try {
      const response = await fetch(new URL(image,SITE),{signal:AbortSignal.timeout(16000)});
      if (response.status !== 200 || !String(response.headers.get('content-type')||'').startsWith('image/')) {
        failures.push('当前专题封面不可访问: '+id+' / HTTP '+response.status);
      } else outcomes.push('当前专题封面正常: '+id);
      await response.body?.cancel();
    } catch(e) { failures.push('当前专题封面请求失败 '+id+': '+String(e.message||e)); }
  }
}

async function verifyDeployment() {
  const repo = process.env.GITHUB_REPOSITORY || 'huarenusvisa/trrb';
  const token = process.env.GITHUB_TOKEN || '';
  const endpoint = 'https://api.github.com/repos/'+repo+'/commits/main';
  const remote = await request(endpoint,{headers:{Accept:'application/vnd.github+json',...(token?{Authorization:'Bearer '+token}:{})}});
  const sha = String(remote.sha||'');
  const commitDate = Date.parse(remote.commit?.committer?.date||remote.commit?.author?.date||'');
  const live = (await request(SITE+'/deploy-version.txt?monitor='+NOW,{expectText:true})).trim();
  outcomes.push('GitHub='+sha.slice(0,12)+'; Netlify='+live.slice(0,12));
  if (sha && Number.isFinite(commitDate) && NOW-commitDate > MAX_LAG && live !== sha) {
    let workflowOnly = false;
    if (/^[a-f0-9]{40}$/.test(live) && /^[a-f0-9]{40}$/.test(sha)) {
      const comparison = await request('https://api.github.com/repos/'+repo+'/compare/'+live+'...'+sha,
        {headers:{Accept:'application/vnd.github+json',...(token?{Authorization:'Bearer '+token}:{})}});
      workflowOnly = isWorkflowOnlyDifference(comparison, live);
    }
    if (workflowOnly) outcomes.push('版本差异仅为无需网站部署的 GitHub 工作流；网站代码已同步');
    else failures.push('GitHub main 已更新超过20分钟，但Netlify版本号不一致（存在网站变更或无法确认差异）');
  }
}

async function verifyNews() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key) throw new Error('缺少 GitHub Actions Secret: SUPABASE_SERVICE_ROLE_KEY');
  const headers = {apikey:key,Authorization:'Bearer '+key,Accept:'application/json'};
  const live=await request(SITE+'/.netlify/functions/public-home-bundle?limit=200&per_category=20&monitor='+NOW);
  if(live.mode!=='homepage'||!Array.isArray(live.articles)) throw new Error('首页新闻服务无有效文章数据');
  const liveIds = new Set(live.articles.map(row=>String(row.id)));
  for(const category of ['中国热门头条','中国政治']){
    const query = new URL(PROJECT+'/rest/v1/articles');
    for (const [name,value] of Object.entries({
       select:'id,title,published_at,category_name',
       category_name:'eq.'+category,
       status:'eq.published',
       visibility:'eq.public',
       published_at:'gte.'+new Date(NOW-96*3600_000).toISOString(),
       order:'published_at.desc',
       limit:'4',
    })) query.searchParams.set(name,value);
    const rows=await request(query.href,{headers});
    const mature=rows.filter(x=>NOW-Date.parse(x.published_at)>MAX_LAG);
    if (!mature.length) {
      outcomes.push(category+': 近期无已超过20分钟的合格新稿，跳过落后判定');
      continue;
    }
    const newest=mature[0];
    outcomes.push(category+': 最新检查 '+newest.id+' / '+newest.title.slice(0,40));
    if(!liveIds.has(String(newest.id))) {
      failures.push(category+'：最新已发布文章超过20分钟仍未进入首页接口：'+newest.id);
    }
  }
}

async function verifyNewsWorkers(){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)throw Error('Missing SUPABASE_SERVICE_ROLE_KEY');
 const headers={apikey:key,Authorization:'Bearer '+key};
 const flags=await request(PROJECT+'/rest/v1/automation_controls?select=control_key,enabled&control_key=in.(global,china_hot)',{headers});
 if(!['global','china_hot'].every(k=>flags.some(r=>r.control_key===k&&r.enabled))){outcomes.push('中国采编已按现有开关暂停；不报告停机');return;}
 const rows=await request(PROJECT+'/rest/v1/automation_logs?select=pipeline,failed,details,run_at&pipeline=in.(rolling-hot,rolling-regular,rolling-hot-collect,rolling-regular-collect)&order=run_at.desc&limit=80',{headers});
 for(const pipeline of ['rolling-hot','rolling-regular','rolling-hot-collect','rolling-regular-collect']){
  const row=rows.find(r=>r.pipeline===pipeline);
  if(!row||NOW-Date.parse(row.run_at)>35*60000){failures.push(pipeline+'：超过35分钟没有完成回执');continue;}
  if(row.failed>0)failures.push(pipeline+' 技术故障：'+[...new Set(row.details?.errors||[])].sort().join('；'));
  else outcomes.push(pipeline+' 最近执行完成；预算递延及单篇编辑暂缓单列，不计技术失败');
 }
}

async function deduplicateIncidents(){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)throw Error('Missing incident state credentials');
 const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
 const pipeline='production-sync-alert-state';
 const rows=await request(PROJECT+'/rest/v1/automation_logs?select=details&pipeline=eq.'+pipeline+'&order=run_at.desc&limit=1',{headers});
 const result=incidentTransition(rows[0]?.details,failures);
 if(result.changed){
  const response=await fetch(PROJECT+'/rest/v1/automation_logs',{method:'POST',headers:{...headers,Prefer:'return=minimal'},signal:AbortSignal.timeout(16000),body:JSON.stringify({pipeline,fetched:0,processed:0,published:0,failed:0,drafted:0,duplicates:0,details:result.state,run_at:new Date().toISOString()})});
  if(!response.ok)throw Error('Incident state write HTTP '+response.status);
 }
 return result;
}

for (const [name,fn] of [['当前首页专题与配图',verifySite],['GitHub→Netlify',verifyDeployment],['数据库→首页新闻',verifyNews],['自动采编运行',verifyNewsWorkers]]) {
 try {await fn()} catch(e) { failures.push(name+'检查失败：'+String(e.message||e));}
}
console.log('TRRB 同步检查 / '+new Date().toISOString());
for(const x of outcomes) console.log('OK '+x);
for(const f of failures) console.error('ALERT '+f);
try{
 const incident=await deduplicateIncidents();
 if(incident.notify){console.error('新故障或故障范围改变：合并为一次报警。');process.exitCode=1;}
 else if(failures.length)console.log('持续故障已合并：当前问题仍记录在本次日志，不重复发送失败通知。');
 else console.log(incident.recovered?'已恢复：关闭此前合并故障。':'通过：无部署、新闻同步或采编运行异常。');
}catch(e){console.error('报警状态读写失败：'+e.message);process.exitCode=1;}

