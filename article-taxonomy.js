(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.TRRBArticleTaxonomy=api;})(typeof window!=='undefined'?window:null,function taxonomyFactory(){
 'use strict';
 const RESERVED=new Set(['community','immigration-judge-approval-rate','legal','jobs','ice','trump','midterm-elections','xijinping','xi-jinping','important-news']);
 const RESERVED_NAMES=new Set(['移民社区','移民法官通过率','特朗普实时动态','特朗普动态','美国中期选举实时追踪','习近平','ICE']);
 const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch]));
 function categories(rows){return(Array.isArray(rows)?rows:[]).filter(row=>row.is_active!==false&&!RESERVED.has(row.slug)&&!RESERVED_NAMES.has(row.name));}
 function kind(row){return row.slug==='immigrate'||row.name==='移民美国知识库'?'移民知识':'新闻栏目';}
 function options(rows){
  const list=categories(rows);
  return ['新闻栏目','移民知识'].map(group=>{
   const entries=list.filter(row=>kind(row)===group);
   return entries.length?`<optgroup label="${group}">${entries.map(row=>`<option value="${escape(row.id)}" data-name="${escape(row.name)}">${escape(row.name)}</option>`).join('')}</optgroup>`:'';
  }).join('');
 }
 function destination(row){if(row.slug==='immigrate')return'/immigrate/#editorial-reading';if(row.slug==='chinese-community')return'/chinese-community/';return`/${encodeURIComponent(row.slug||'')}`;}
 return{categories,options,kind,destination};
});
