function escape(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch]));}
export const config={path:['/immigrate','/immigrate/','/immigrate/index.html','/immigrate/center','/immigrate/center.html']};
export default async function editorialReading(request,context){
 if(request.method!=='GET')return context.next();
 const upstream=await context.next();
 if(!upstream.ok||!/text\/html/i.test(upstream.headers.get('content-type')||''))return upstream;
 const url=new URL(request.url),api=new URL('/.netlify/functions/public-reading-articles',url.origin);
 api.searchParams.set('kind','knowledge');api.searchParams.set('limit','50');
 if(url.pathname.includes('/center'))for(const key of['path','topic'])if(url.searchParams.has(key))api.searchParams.set(key,url.searchParams.get(key));
 let cards='';
 try{
  const response=await fetch(api,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(7000)});
  if(response.ok){const data=await response.json();cards=(Array.isArray(data.articles)?data.articles:[]).filter(row=>/^[0-9a-f-]{36}$/i.test(row.id)).map(row=>`<article><h3><a href="/a/${encodeURIComponent(row.id)}">${escape(row.title)}</a></h3><p>${escape(String(row.summary||'').slice(0,180))}</p></article>`).join('');}
 }catch{}
 let html=await upstream.text();
 const empty='<p>暂时没有可显示的文章。可到<a href="/listing.html?type=search">站内搜索</a>查找相关内容。</p>';
 const section=`<section class="container editorial-reading" id="editorial-reading"><h2>编辑部移民知识解读</h2><p>庇护、工卡、身份、教育及移民生活问题的专题解读。</p><div class="editorial-reading-grid">${cards||empty}</div></section>`;
 html=html.replace('</head>','<link rel="stylesheet" href="/editorial-reading.css?v=20261130" /></head>');
 html=html.includes('<!-- editorial-reading -->')?html.replace('<!-- editorial-reading -->',section):html.replace('</main>',section+'</main>');
 const headers=new Headers(upstream.headers);headers.delete('content-length');headers.delete('etag');headers.set('cache-control','no-store');headers.set('x-trrb-editorial-reading',cards?'knowledge':'empty');
 return new Response(html,{status:upstream.status,headers});
}
