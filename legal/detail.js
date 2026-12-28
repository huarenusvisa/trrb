(()=>{
  const params=new URLSearchParams(location.search);
  const recordId=(params.get('id')||'').trim();
  const $=s=>document.querySelector(s);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const labels={SCOTUS:'美国最高法院',US_CIRCUIT:'联邦巡回上诉法院',BIA:'BIA先例裁决',WHITE_HOUSE:'白宫行政命令',FEDERAL_REGISTER:'Federal Register'};
  function cleanField(v){return String(v??'').normalize('NFKC').replace(/\s+/g,' ').trim()}
  function recordDate(r){return r.sourceSystem==='BIA'?r.decisionDate:r.publicationDate}
  function dateLabel(r){return r.sourceSystem==='BIA'?'裁决日期':'发布日期'}
  function displayDate(v){if(!v)return'日期未提取';const d=new Date(v);if(Number.isNaN(d.getTime()))return cleanField(v);const y=d.getUTCFullYear(),m=String(d.getUTCMonth()+1).padStart(2,'0'),day=String(d.getUTCDate()).padStart(2,'0');return `${y}-${m}-${day}`}
  function displayBody(r){return cleanField(r.issuingBody)||labels[r.sourceSystem]||'发布机构未提取'}
  function displayDocket(v){const s=cleanField(v);return s||'案号未提取'}
  function displayCitation(v){const s=cleanField(v);return s||'正式引证未提取'}
  function titleOf(r){return cleanField(r.title)||cleanField(r.citation)||cleanField(r.docket)||`${labels[r.sourceSystem]||r.sourceSystem}资料`}
  function pair(label,value){if(value===null||value===undefined||String(value).trim()==='')return'';return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`}
  function normWords(v){return new Set(String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').split(/\s+/).filter(w=>w.length>=3))}
  function overlapScore(a,b){let score=0;const aw=normWords(`${a.title||''} ${a.citation||''} ${a.docket||''}`),bw=normWords(`${b.title||''} ${b.citation||''} ${b.docket||''}`);for(const w of aw){if(bw.has(w))score+=1}return score}
  function relatedScore(base,candidate){
    let score=0;
    if(base.issuingBody&&candidate.issuingBody===base.issuingBody)score+=60;
    if(base.sourceSystem&&candidate.sourceSystem===base.sourceSystem)score+=30;
    if(base.authorityType&&candidate.authorityType===base.authorityType)score+=20;
    if(base.jurisdiction&&candidate.jurisdiction===base.jurisdiction)score+=10;
    score+=Math.min(20,overlapScore(base,candidate)*4);
    return score;
  }
  function relatedRecords(base,records){
    return records.filter(r=>String(r.id)!==String(base.id)).map(r=>({r,score:relatedScore(base,r)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(recordDate(b.r)||'').localeCompare(String(recordDate(a.r)||''))||titleOf(a.r).localeCompare(titleOf(b.r),'zh-CN')).slice(0,6).map(x=>x.r);
  }
  function relatedCard(r){const detail=`/legal/detail.html?id=${encodeURIComponent(r.id)}`;return `<article class="legal-card"><div class="legal-card-top"><span class="badge">${esc(labels[r.sourceSystem]||r.sourceSystem)}</span><span class="badge kind">${esc(cleanField(r.authorityType)||'法律资料')}</span></div><h3><a class="legal-title-link" href="${detail}">${esc(titleOf(r))}</a></h3><div class="meta"><span>${esc(displayBody(r))}</span><span>${esc(dateLabel(r))}：${esc(displayDate(recordDate(r)))}</span>${r.docket?`<span>案号 ${esc(cleanField(r.docket))}</span>`:''}</div><div class="card-actions"><a class="primary" href="${detail}">查看详情</a>${r.officialUrl?`<a href="${esc(r.officialUrl)}" target="_blank" rel="noopener noreferrer">官方原文</a>`:''}</div></article>`}
  function renderRelated(base,records){const related=relatedRecords(base,records);$('#detail-related-list').innerHTML=related.length?related.map(relatedCard).join(''):'<p class="muted">当前数据库中暂无可确认的相关记录。</p>'}
  function analysisHtml(a){return `${a.chineseTitle?`<h3>${esc(a.chineseTitle)}</h3>`:''}<p><strong>要旨：</strong>${esc(a.summary||'')}</p><p><strong>法律问题：</strong>${esc(a.legalIssue||'')}</p><p><strong>裁判/规则：</strong>${esc(a.holdingOrRule||'')}</p><p><strong>影响范围：</strong>${esc(a.impact||'')}</p><p class="muted">${esc(a.disclaimer||'')}</p>`;}
  function setRobots(content){let meta=document.querySelector('meta[name="robots"]');if(!meta){meta=document.createElement('meta');meta.name='robots';document.head.appendChild(meta)}meta.setAttribute('content',content)}
  function applySeo(r,a,title,canonical){
    const summary=(a&&a.summary)||`${labels[r.sourceSystem]||r.sourceSystem||'美国法律资料'}：${displayBody(r)}${r.citation?`，${cleanField(r.citation)}`:''}`;
    document.title=`${title}｜美国判例与新规｜唐人日报`;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href',canonical);
    setRobots('index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1');
    let meta=document.querySelector('meta[name="description"]');
    if(!meta){meta=document.createElement('meta');meta.name='description';document.head.appendChild(meta)}
    meta.setAttribute('content',String(summary).slice(0,180));
    document.querySelector('#legal-detail-jsonld')?.remove();
    const schema={
      '@context':'https://schema.org','@type':'WebPage',
      name:title,url:canonical,description:String(summary).slice(0,300),inLanguage:'zh-Hans',
      isPartOf:{'@type':'CollectionPage',name:'美国判例与新规',url:'https://trrb.net/legal/'},
      mainEntity:{'@type':'Legislation',name:title,url:r.officialUrl||canonical,legislationJurisdiction:r.jurisdiction||'United States',legislationDate:r.publicationDate||undefined,legislationIdentifier:r.citation||r.docket||r.sourceKey||recordId}
    };
    const script=document.createElement('script');script.type='application/ld+json';script.id='legal-detail-jsonld';script.textContent=JSON.stringify(schema);document.head.appendChild(script);
  }
  function fail(message){$('#detail-status').textContent=message;$('#detail-status').classList.add('is-error')}
  async function load(){
    if(!recordId){fail('缺少资料ID。请返回“美国判例与新规”数据库重新选择。');return}
    try{
      const [dbRes,aiRes]=await Promise.all([
        fetch('/data/legal/unified-legal-authorities-latest.json',{cache:'no-store'}),
        fetch('/data/legal/legal-ai-analysis-latest.json',{cache:'no-store'})
      ]);
      if(!dbRes.ok)throw new Error(`数据库HTTP ${dbRes.status}`);
      const db=await dbRes.json();
      const records=Array.isArray(db.records)?db.records:[];
      const r=records.find(item=>String(item.id)===recordId);
      if(!r){fail('这条法律资料当前不在数据库中，可能已被官方更新、合并或更正。');return}
      let a=null;
      if(aiRes.ok){const ai=await aiRes.json();a=(ai.analyses||[]).find(item=>String(item.recordId)===recordId)||null}
      if(!a){fail('该记录未通过中文内容完整性校验，请直接查看官方原文。');return}
      const title=titleOf(r);
      const canonical=`https://trrb.net/legal/detail.html?id=${encodeURIComponent(recordId)}`;
      applySeo(r,a,title,canonical);
      $('#detail-source').textContent=labels[r.sourceSystem]||r.sourceSystem||'资料详情';
      $('#detail-source-badge').textContent=labels[r.sourceSystem]||r.sourceSystem||'官方资料';
      $('#detail-type').textContent=cleanField(r.authorityType)||'法律资料';
      $('#detail-title').textContent=title;
      const meta=[displayBody(r),`${dateLabel(r)}：${displayDate(recordDate(r))}`,r.docket?`案号 ${cleanField(r.docket)}`:'',r.citation?displayCitation(r.citation):''].filter(Boolean);
      $('#detail-meta').innerHTML=meta.map(v=>`<span>${esc(v)}</span>`).join('');
      $('#detail-analysis').innerHTML=analysisHtml(a);
      $('#detail-fields-list').innerHTML=[
        pair('来源系统',labels[r.sourceSystem]||r.sourceSystem),pair('发布机构',displayBody(r)),pair('资料类型',cleanField(r.authorityType)||'法律资料'),pair(dateLabel(r),displayDate(recordDate(r))),...(r.sourceSystem==='BIA'&&r.precedentDesignationDate?[pair('指定为先例日期',displayDate(r.precedentDesignationDate))]:[]),pair('案号',displayDocket(r.docket)),pair('正式引证',displayCitation(r.citation)),pair('管辖范围',cleanField(r.jurisdiction)),pair('先例状态',cleanField(r.precedentialStatus)),pair('来源键',cleanField(r.sourceKey)),pair('数据库版本',cleanField(db.datasetVersion))
      ].join('');
      renderRelated(r,records);
      const official=[];
      if(r.officialUrl)official.push(`<a class="primary" href="${esc(r.officialUrl)}" target="_blank" rel="noopener noreferrer" data-official-primary="true">打开官方原文</a>`);
      if(r.officialPdfUrl&&r.officialPdfUrl!==r.officialUrl)official.push(`<a href="${esc(r.officialPdfUrl)}" target="_blank" rel="noopener noreferrer" data-official-pdf="true">打开官方PDF</a>`);
      $('#detail-official-actions').innerHTML=official.join('')||'<span class="muted">当前记录没有可用的官方原文链接。</span>';
      $('#detail-status').hidden=true;$('#detail-record').hidden=false;
    }catch(e){fail(`暂时无法加载资料：${e.message}`)}
  }
  if(!document.querySelector('[data-trrb-legal-prerender="edge"]')) load();
})();
