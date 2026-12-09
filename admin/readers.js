(()=>{
 const page=document.getElementById('readers-page');
 page.innerHTML=`<style>
 #readers-page{color:#18334a;min-width:0}#readers-page .rg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px;margin:16px 0}
 #readers-page .rk{grid-template-columns:repeat(auto-fit,minmax(132px,1fr))}
 #readers-page article{padding:18px;background:white;border:1px solid #dbe5ef;border-radius:14px;min-width:0}
 #readers-page strong{display:block;font-size:26px;margin-top:9px;font-variant-numeric:tabular-nums}
 #readers-page h3{font-size:16px;margin:0 0 14px}
 #readers-page .rr{display:flex;justify-content:space-between;gap:12px;padding:9px 4px;margin-top:5px;background:linear-gradient(90deg,#e4f5f4 var(--width),transparent 0);overflow-wrap:anywhere;font-size:14px}
 #readers-page .rr a{color:#125a80}#readers-page small,#rd-note{color:#596e82;line-height:1.8}
 #readers-page form{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
 #readers-page form>*{width:auto;border:1px solid #c9d7e2;background:white;border-radius:8px;padding:8px;color:#18334a}
 #readers-page form button{background:#126864;color:white;cursor:pointer}
 </style><form><select aria-label="时间范围"><option value="1">今天</option><option value="-1">昨天</option><option selected value="7">近7天</option><option value="30">近30天</option><option value="0">自定义</option></select><input type="date" required aria-label="开始日期">至<input type="date" required aria-label="结束日期"><button>查询 / 刷新</button></form>
 <p id="rd-note" role="status"></p><div id="rd-results"></div>
 <small>北京时间 · 仅统计接入的网页，明细保留180天。访客按浏览器匿名标识去重，回访指所选时段前已有访问记录。来源按每次浏览识别，微信按内置浏览器识别。地区为网络估算。文章停留按页面可见秒数估算，停留至少10秒且看到正文90%计为读完。数据可能受隐私设置、缓存及自动访问影响。</small>`;
 const form=page.querySelector('form'),sel=form.querySelector('select'),[a,b]=form.querySelectorAll('input'),note=page.querySelector('#rd-note'),out=page.querySelector('#rd-results');
 const date=n=>new Date(Date.now()+28800000-n*86400000).toISOString().slice(0,10);
 function range(){const n=+sel.value;if(n){a.value=date(n<0?1:n-1);b.value=date(n<0?1:0)}a.max=b.max=date(0);a.min=b.min=date(179)}
 const add=(p,t,s,c)=>{const el=document.createElement(t);el.textContent=s||'';if(c)el.className=c;p.append(el);return el};
 let seq=0;
 async function load(){
  const n=++seq;out.replaceChildren();note.textContent='正在读取统计…';
  if(!a.value||!b.value||a.value>b.value||!form.checkValidity()){note.textContent='请选择最近180天内的有效日期';return}
  try{
   const token=await window.getAdminAccessToken();
   const res=await fetch('/.netlify/functions/reader-report?from='+a.value+'&to='+b.value,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
   if(n!==seq)return;
   if(!res.ok)throw Error([401,403].includes(res.status)?'请使用管理员账号重新登录':'读取失败，请稍后重试');
   const d=await res.json();if(n!==seq)return;
   note.textContent=(d.pv?'':'当前时段暂无数据。')+(d.first?'最早保留记录 '+new Date(d.first).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):'从首次有效访问开始统计');
   const cards=add(out,'div','','rg rk');
   for(const [label,value] of Object.entries({'网页浏览':d.pv,'文章阅读':d.reads,'独立访客':d.uv,'首次访问':d.uv-d.returning,'回访访客':d.returning,'平均停留':d.time==null?'—':d.time+'秒','估算读完率':d.rate==null?'—':d.rate+'%'})){
    const box=add(cards,'article');add(box,'small',label);add(box,'strong',value.toLocaleString());
   }
   if(!d.pv)return;
   const grid=add(out,'div','','rg');
   for(const [key,title] of Object.entries({day:'每日浏览趋势',top:'热门文章 · 阅读次数',section:'热门栏目 · 阅读次数',channel:'访问来源',device:'设备系统',country:'国家或地区',region:'州 / 省',city:'城市'})){
    const box=add(grid,'article');add(box,'h3',title);
    let rows=key==='top'?d.top||[]:d.rows.filter(r=>r.k===key);
    if(key==='day'){const counts=new Map(rows.map(r=>[r.label,r.n]));rows=[];for(let i=Date.parse(b.value);i>=Date.parse(a.value);i-=86400000){const label=new Date(i).toISOString().slice(0,10);rows.push({label,n:counts.get(label)||0})}box.style.maxHeight='440px';box.style.overflow='auto'}
    if(!rows.length)add(box,'small','暂无数据');
    const max=Math.max(1,...rows.map(r=>r.n));
    for(const r of rows){
     const row=add(box,'div','','rr');row.style.setProperty('--width',100*r.n/max+'%');
     if(key==='top'&&new URL(r.path,location.origin).origin===location.origin){const link=add(row,'a',r.label);link.href=r.path;link.target='_blank';link.rel='noopener'}else add(row,'span',r.label);
     add(row,'b',r.n.toLocaleString())
    }
   }
  }catch(e){if(n===seq)note.textContent=e.message}
 }
 range();sel.onchange=()=>{range();if(+sel.value)load()};a.onchange=b.onchange=()=>sel.value='0';form.onsubmit=e=>{e.preventDefault();load()};
 new MutationObserver(()=>{if(!page.classList.contains('hidden')){document.getElementById('page-title').textContent='读者分析';range();load()}else{seq++;out.replaceChildren()}}).observe(page,{attributes:true,attributeFilter:['class']});
})();
