import './news-budget-preload.mjs';
import {depthCandidates,nyDate} from './news-daily-depth.mjs';
import {supabase,tweetFromCandidate,qualifyTweet,generateArticle,buildPublishedArticle,existingArticle,bodyCharacterCount} from './china-hot-li-teacher-ingest.mjs';
import {automationMayUpdate,articleUpdateBody,verifyArticleUpdate} from './news-article-updates.mjs';
import {isBudgetDeferred} from './news-cost-model.mjs';
import {readAllPages} from './paged-read.mjs';
import sourceClaims from '../netlify/functions/_shared/news-source-claims.js';

const date=nyDate(),results=[],seen=new Set(),deadline=Date.now()+25*60000;
// The existing repair stage checks its own automatic output before any further
// collection. Withdrawing an unsafe automatic copy never rewrites editor work.
const published=await readAllPages(page=>supabase('articles',{query:{select:'*',automation_source:'eq.china-hot-li-teacher-v2',status:'eq.published',visibility:'eq.public',published_at:`gte.${new Date(Date.now()-48*3600000).toISOString()}`,order:'published_at.desc,id.desc',...page}}),{pageSize:100,maxRows:1000});
for(const prior of published.filter(row=>nyDate(row.published_at)===date)) {
  const errors=sourceClaims.sourceClaimErrors(prior,{source:prior.metadata?.source_text_original,research:prior.metadata?.context_research?.text,imageText:(prior.metadata?.source_image_evidence||[]).map(item=>item.visible_text||'').join('\n')});
  if(!errors.length || !sourceClaims.mayHoldAutomaticPublication(prior))continue;
  const reason=errors.join('；'),body=sourceClaims.automaticPublicationHold(prior,reason);
  const saved=await supabase('articles',{method:'PATCH',query:{id:`eq.${prior.id}`,updated_at:`eq.${prior.updated_at}`,status:'eq.published',visibility:'eq.public'},body,prefer:'return=representation'});
  if(saved?.length!==1)throw new Error('自动稿已发生编辑变更，撤回未覆盖');
  const linked=await supabase('news_candidates',{query:{select:'id,updated_at,ai_payload',article_id:`eq.${prior.id}`,decision:'eq.published'}});
  for(const candidate of linked || [])if(!candidate.ai_payload?.manual_editor_lock)await supabase('news_candidates',{method:'PATCH',query:{id:`eq.${candidate.id}`,updated_at:`eq.${candidate.updated_at}`},body:{decision:'review_required',decision_reason:`自动发布后复核未通过：${reason}`,processed_at:body.updated_at,ai_payload:{...candidate.ai_payload,quality_hold:true,automatic_retry_exhausted:true,manual_review_required:false,automatic_publication_hold:body.metadata.automatic_publication_hold}}});
  console.log(JSON.stringify({event:'automatic-publication-held',id:prior.id,reason,first_published_at:prior.published_at}));
}
if(process.env.NEWS_REPAIR_AUDIT_ONLY==='1')process.exit(0);
for(const candidate of await depthCandidates(date)) {
  if(Date.now()>deadline)break;
  const tweet=tweetFromCandidate(candidate);
  const prior=candidate.article_id ? (await supabase('articles',{query:{select:'*',id:`eq.${candidate.article_id}`,limit:'1'}}))?.[0] : await existingArticle(tweet);
  if(!prior || seen.has(prior.id) || !prior.published_at || nyDate(prior.published_at)!==date || bodyCharacterCount(prior.content)>=800 || !automationMayUpdate(prior))continue;
  seen.add(prior.id);
  try {
    const qualified=qualifyTweet(tweet);
    if(!qualified.accepted)throw new Error(qualified.reason);
    const article=await generateArticle(qualified,tweet,0,null,'standard');
    if(article.appears_old_news)throw new Error('来源未核实近期进展');
    const next=buildPublishedArticle(tweet,qualified,article);
    const reason=await verifyArticleUpdate(prior,next,{request:async(url,options)=>{
      const response=await fetch(url,{...options,signal:AbortSignal.timeout(120000)});
      if(!response.ok)throw new Error(`更新复核 HTTP ${response.status}`);
      return response.json();
    }});
    if(!reason)throw new Error('补采重写未通过同一事件更新复核');
    const saved=await supabase('articles',{method:'PATCH',query:{id:`eq.${prior.id}`,updated_at:`eq.${prior.updated_at}`,status:'eq.published',visibility:'eq.public'},body:articleUpdateBody(prior,next,reason),prefer:'return=representation'});
    if(saved?.length!==1 || bodyCharacterCount(saved[0].content)<800)throw new Error('文章已被编辑修改或回读验收失败');
    results.push({id:prior.id,status:'repaired',chinese_chars:bodyCharacterCount(saved[0].content)});
  }catch(error){results.push({id:prior.id,status:'not-repaired',reason:String(error.message).slice(0,700)});if(isBudgetDeferred(error))break;}
  console.log(JSON.stringify({event:'short-news-repair',...results.at(-1)}));
}
console.log(JSON.stringify({event:'short-news-repair-report',date,results}));
if(results.some(r=>r.status!=='repaired'))console.error('::warning title=短稿修复仍有缺口::请查看逐稿补采或更新复核失败原因');
