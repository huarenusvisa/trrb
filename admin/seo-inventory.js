(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let page=1;
  function bingPanel(data,table){
    const b=data.bing?.report;
    if(!b?.query)return '<p>Bing 关键词周报暂无数据</p>';
    const change=n=>n==null?'—':(n>0?'+':'')+n;
    const ctr=v=>v?.i?(v.c/v.i*100).toFixed(1)+'%':'—';
    const pair=(x,y)=>(x??'—')+' → '+(y??'—');
    const label=key=>{try{return decodeURI(key)}catch{return key}};
    const detail=(name,html)=>'<details><summary>'+esc(name)+'</summary>'+html+'</details>';
    const band=(name,g)=>{
      if(!g?.prior)return '<p>'+esc(name)+'缺少相邻周数据</p>';
      const list=rows=>rows.length?table([name,'点击','点击变化','展示','点击率','平均展示排名','名次数字变化'],rows.map(x=>[label(x.key),pair(x.old.c,x.now.c),change(x.dc),pair(x.old.i,x.now.i),pair(ctr(x.old),ctr(x.now)),pair(x.old.p,x.now.p),change(x.dp)])):'<p>无符合项</p>';
      return '<h4>'+esc(name)+' · '+esc(pair(g.prior,g.day))+'</h4><p>'+esc('本期样本 '+g.size+'，可对比 '+g.matched+'，点击下降 '+g.declines+'，排名下降 '+g.worse+'，本期未返回 '+g.absent)+'</p>'+
        detail('点击下降最多的'+name,list(g.loss))+detail('排名下降的'+name,list(g.rank))+
        detail('本期未返回的'+name,table([name,'上期点击','上期展示','上期排名'],g.missing.map(x=>[label(x.key),x.old.c,x.old.i,x.old.p])))+
        detail('本期新进入样本的'+name,table([name,'点击','展示','排名'],g.added.map(x=>[label(x.key),x.now.c,x.now.i,x.now.p])));
    };
    return '<h3>Bing 搜索流量变化</h3><p>周报按 Bing 报告日期对比，排名数字增大代表排名下降。只比较两期均有记录的项目，未返回不代表零点击。栏目按热门页面的路径汇总，表格仅列主要变化。</p>'+
      (b.errors||[]).map(x=>'<p>'+esc(x)+'</p>').join('')+band('关键词',b.query)+band('页面',b.page)+band('栏目',b.section)+
      '<h4>热门词每日点击与展示</h4><div id="bing-days"></div>';
  }
  function dailyCompare(out,data,table){
    const raw=data.bing?.report?.daily;
    if(!raw)return;
    const extra=data.probes?.dates?.join()===raw.dates.join()?data.probes.queries:[];
    const d={...raw,rows:[...new Map([...extra,...raw.rows].map(r=>[r.key,r])).values()]};
    if(!d?.dates?.length)return;
    const box=out.querySelector('#bing-days');
    if(!box)return;
    const options=d.dates.map((day,i)=>'<option value="'+i+'">'+esc(day)+'</option>').join('');
    box.innerHTML='<label>基准日 <select>'+options+'</select></label> <label>对比日 <select>'+options+'</select></label><div aria-live="polite"></div>';
    const [a,b]=box.querySelectorAll('select'),body=box.lastElementChild;
    const clicks=day=>(data.traffic||[]).find(r=>r.day===day&&r.engine==='Bing')?.clicks;
    let end=d.dates.length-1,start=Math.max(0,end-2),drop=0;
    for(let i=start;i<end;i++){
      const loss=clicks(d.dates[i])-clicks(d.dates[end]);
      if(loss>drop){start=i;drop=loss}
    }
    a.value=String(start);b.value=String(end);
    const render=()=>{
      const i=+a.value,j=+b.value;
      if(i>=j){body.textContent='请选择晚于基准日的对比日。';return}
      const rows=d.rows.filter(r=>r.values[i]&&r.values[j]).map(r=>[r.key,r.values[i][0],r.values[j][0],r.values[j][0]-r.values[i][0],r.values[i][1],r.values[j][1]]).sort((x,y)=>x[3]-y[3]);
      const x=clicks(d.dates[i]),y=clicks(d.dates[j]);
      const articles=new Map();
      for(const r of data.entries||[]){
        if(r.day!==d.dates[i]&&r.day!==d.dates[j])continue;
        const v=articles.get(r.path)||{title:r.title,a:0,b:0};
        if(r.day===d.dates[i])v.a+=Number(r.reads);else v.b+=Number(r.reads);
        articles.set(r.path,v);
      }
      const pageRows=[...articles.entries()].map(([path,v])=>[v.title,v.a,v.b,v.b-v.a,data.probes?.pages?.find(p=>p.path===path)?.crawl||'—']).sort((a,b)=>a[3]-b[3]);
      const sum=k=>pageRows.reduce((n,r)=>n+r[k],0);
      const parts=(data.traffic||[]).filter(t=>t.engine==='Bing');
      const before=parts.find(t=>t.day===d.dates[i]),after=parts.find(t=>t.day===d.dates[j]);
      const volume=before?.impressions&&after?.impressions?Math.round((after.impressions-before.impressions)*before.clicks/before.impressions):null;
      const landing=(volume!==null?'<p>'+esc('按基准日点击率计算，展示量变化对应 '+volume+' 次点击，点击率变化对应 '+(y-x-volume)+' 次。此为算术拆分，不能判断排名原因。')+'</p>':'')+
        '<h4>站内可识别的 Bing 来源文章阅读</h4><p>'+esc('太平洋时间，当前公开文章样本 '+sum(1)+' → '+sum(2)+'。受浏览器隐私设置和来源丢失影响，不能与 Bing 点击相加。仅列降幅最大的 15 篇。')+'</p>'+
        table(['文章','基准阅读','对比阅读','变化','Bing 最近抓取'],pageRows.filter(r=>r[3]<0).slice(0,15));
      body.innerHTML='<p>'+esc('全站点击 '+(x??'—')+' → '+(y??'—')+'，样本中有 '+rows.length+' / '+d.rows.length+' 个词两天都有记录，点击合计变化 '+rows.reduce((n,r)=>n+r[3],0)+' 次。日数据含额外查询的搜索词，不代表全站跌幅。')+'</p>'+
        landing+'<h4>两日都有记录的关键词</h4>'+table(['关键词','基准点击','对比点击','点击变化','基准展示','对比展示'],rows)+
        '<details><summary>查看全部样本，每格为点击 / 展示</summary>'+table(['关键词',...d.dates],d.rows.map(r=>[r.key,...r.values.map(v=>v?v.join(' / '):'—')]))+'</details>';
    };
    a.onchange=b.onchange=render;render();
  }
  async function watch() {
    const out=document.getElementById('search-watch-data');
    out.textContent='正在读取监测记录…';
    try{
      const token=await window.getAdminAccessToken?.();
      if(!token)throw Error('请先登录后台');
      const res=await fetch('/.netlify/functions/admin-seo-inventory',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({searchWatch:true})});
      const data=await res.json();
      if(!res.ok)throw Error(data.error||'读取失败');
      const table=(headers,rows)=>'<div style="overflow:auto"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
      out.innerHTML='<h3>搜索日报</h3><p>按各引擎报告日统计，数据有延迟。非品牌词仅统计已返回的查询，横线表示暂无数据。</p>'+
        table(['日期','引擎','点击','展示','非品牌词数','非品牌点击','告警'],(data.traffic||[]).map(r=>[r.day,r.engine,r.clicks,r.impressions,r.nonbrand_queries,r.nonbrand_clicks,r.warning]))+
        bingPanel(data,table)+'<h3>公开文章巡检</h3>'+table(['美东日期','检查篇数','404','服务异常','正文或标记异常','不具备索引条件'],(data.health||[]).map(r=>[r.day,r.checked,r.missing,r.failures,r.defects,r.excluded]))+
        '<h3>Google 新闻正文收录</h3><p>按美东发稿日分组，准时收录率仅计算节点后两小时内有 Google 结果的样本，补查单列在总数内。</p>'+
        table(['发稿日','小时','页面就绪 / 检查','已收录 / 有结果（含补查）','准时收录 / 有结果','准时收录率'],(data.stages||[]).map(r=>[r.day,r.stage,r.ready+' / '+r.checked,r.indexed+' / '+r.inspected,r.ontime_indexed+' / '+r.ontime_inspected,r.ontime_inspected?(100*r.ontime_indexed/r.ontime_inspected).toFixed(1)+'%':'—']));
      dailyCompare(out,data,table);
    }catch(e){out.textContent=e.message;}
  }
  async function load() {
    const output=document.getElementById('seo-inventory-output');
    try {
      output.textContent='正在读取总控全量台账…';
      const token=await window.getAdminAccessToken?.();
      if (!token) throw new Error('请先登录后台');
      const response=await fetch('/.netlify/functions/admin-seo-inventory',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({page,q:document.getElementById('seo-inventory-query').value,pilot:document.getElementById('seo-inventory-pilot').checked,issue:document.getElementById('seo-inventory-issue').value})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'读取失败');
      if(!data.summary){output.textContent=data.message;return;}
      const s=data.summary;
      output.innerHTML=`<p>生成时间：${esc(data.created_at)} · 版本：${esc((data.commit_sha||'').slice(0,12))}</p><p>内容总数 ${s.total} · 公开 ${s.public} · 来源缺口 ${s.sourceGaps} · 相同正文待复核 ${s.duplicateCandidates} · 快照缺口 ${s.missingSnapshots}</p><p>站点地图：待核对缺口 ${s.missingFromSitemap ?? '未知'} · 栏目规则排除 ${s.sitemapExcludedByPolicy ?? '未知'} · 相同正文排除 ${s.sitemapExcludedDuplicates ?? '未知'}。规则排除仍需复核内容，不代表已经解决收录。</p><p>Google 数据：${esc(s.googleAvailability)}；没有返回记录表示未知，不代表未收录。相同正文须人工复核，系统不会据此删除或合并。</p><details><summary>ICE 各发布月份的表现</summary><p>点击与展示仅累计 Google 返回的页面，不能视为栏目完整流量。</p><table><thead><tr><th>发布月份</th><th>公开文章</th><th>来源缺口</th><th>返回页面</th><th>返回记录点击 / 展示</th></tr></thead><tbody>${Object.entries(s.cohorts||{}).filter(([k])=>k.startsWith('ice:')).sort(([a],[b])=>b.localeCompare(a)).map(([k,c])=>`<tr><td>${esc(k.slice(4))}</td><td>${c.public}</td><td>${c.sourceGaps}</td><td>${c.googleObservedPages}</td><td>${c.googleObservedPages?`${c.observedClicks} / ${c.observedImpressions}`:'暂无返回数据'}</td></tr>`).join('')}</tbody></table></details><p>当前筛选 ${data.total} 篇，第 ${page} 页</p><div style="overflow:auto"><table><thead><tr><th>文章</th><th>栏目</th><th>待处理</th><th>Google</th></tr></thead><tbody>${data.items.map(x=>`<tr><td>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>`:esc(x.title)}<small style="display:block">${esc(x.id)}</small></td><td>${esc(x.category)}</td><td>${esc(x.issues.map(y=>({'missing-external-source':'补充来源','exact-body-duplicate-review':'相同正文待复核','missing-from-sitemap-review':'站点地图缺口，待核对','sitemap-excluded-category-policy-review':'栏目规则排除，待内容复核','sitemap-excluded-exact-body-duplicate-review':'相同正文被地图排除，待复核','missing-body':'正文缺失','missing-title':'标题缺失','missing-publication-snapshot':'快照缺失','missing-publication-path':'固定地址缺失'}[y]||y)).join('；'))||'—'}</td><td>${x.google.performance?`已返回：${x.google.performance.clicks} 点击 / ${x.google.performance.impressions} 展示`:'暂无返回数据'}</td></tr>`).join('')}</tbody></table></div>`;
      document.getElementById('seo-inventory-next').disabled=!data.has_more;
      document.getElementById('seo-inventory-prev').disabled=page===1;
    } catch(e){output.textContent=e.message;}
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const container=document.getElementById('automation-control-page');
    if(!container)return;
    const section=document.createElement('section');section.className='card';
    section.innerHTML='<h2>内容与收录全量台账</h2><p>由现有 SEO 总控更新。先处理证据和重复内容，再比较 ICE 栏目各发布月份的搜索表现。</p><input id="seo-inventory-query" placeholder="标题、网址或文章 ID" aria-label="搜索台账"><label><input id="seo-inventory-pilot" type="checkbox">只看 ICE</label><select id="seo-inventory-issue" aria-label="待处理类型"><option value="">全部</option><option value="missing-external-source">来源缺口</option><option value="exact-body-duplicate-review">相同正文待复核</option><option value="missing-from-sitemap-review">站点地图待核对缺口</option><option value="sitemap-excluded-category-policy-review">栏目规则排除</option><option value="sitemap-excluded-exact-body-duplicate-review">地图相同正文排除</option><option value="missing-publication-snapshot">快照缺口</option></select><button id="seo-inventory-refresh" type="button">查询 / 刷新台账</button><div id="seo-inventory-output" aria-live="polite">点击查询读取最新全量台账。</div><button id="seo-inventory-prev" type="button" disabled>上一页</button><button id="seo-inventory-next" type="button" disabled>下一页</button>';
    container.append(section);
    section.insertAdjacentHTML("afterbegin",'<details id="search-watch"><summary>搜索流量与新闻收录监测</summary><div id="search-watch-data" aria-live="polite"></div></details>');
    document.getElementById("search-watch").ontoggle=e=>{if(e.target.open)watch();};
    document.getElementById('seo-inventory-refresh').onclick=()=>{page=1;load();};
    document.getElementById('seo-inventory-prev').onclick=()=>{page=Math.max(1,page-1);load();};
    document.getElementById('seo-inventory-next').onclick=()=>{page++;load();};
  });
})();
