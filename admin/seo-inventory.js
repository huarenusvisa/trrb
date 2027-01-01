(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let page=1;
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
        '<h3>公开文章巡检</h3>'+table(['美东日期','检查篇数','404','服务异常','正文或标记异常','不具备索引条件'],(data.health||[]).map(r=>[r.day,r.checked,r.missing,r.failures,r.defects,r.excluded]))+
        '<h3>Google 新闻正文收录</h3><p>按美东发稿日分组，准时收录率仅计算节点后两小时内有 Google 结果的样本，补查单列在总数内。</p>'+
        table(['发稿日','小时','页面就绪 / 检查','已收录 / 有结果（含补查）','准时收录 / 有结果','准时收录率'],(data.stages||[]).map(r=>[r.day,r.stage,r.ready+' / '+r.checked,r.indexed+' / '+r.inspected,r.ontime_indexed+' / '+r.ontime_inspected,r.ontime_inspected?(100*r.ontime_indexed/r.ontime_inspected).toFixed(1)+'%':'—']));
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
