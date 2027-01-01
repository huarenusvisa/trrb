// One bounded read of the edge-rendered article. A metadata defect must never
// trigger a second publication. These checks cannot establish search inclusion.
const failed = issue => ({live:false, seoOk:false, issues:[issue]});
const list = value => Array.isArray(value) ? value : [value];
const decode = value => String(value ?? '')
 .replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (_,x,d) => {
  const n = x ? parseInt(x,16) : Number(d);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
 })
 .replace(/&quot;/gi,'"').replace(/&apos;/gi,"'").replace(/&nbsp;/gi,' ')
 .replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&amp;/gi,'&');
const clean = s => decode(s).normalize('NFKC').replace(/[\s\u200B-\u200D]/g,'');
const visible = s => clean(s.replace(/<[^>]*>/g,''));
const tags = (html,name) => [...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(m => m[0]);
function attr(tag,key){
 const m = tag?.match(new RegExp('\\s'+key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'));
 return decode(m?.[1] ?? m?.[2] ?? m?.[3]);
}
function date(value){
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)$/i.test(value))return NaN;
 const time = Date.parse(value);
 return Number.isFinite(time) && new Date(value.slice(0,10)).toISOString().slice(0,10)===value.slice(0,10) ? time : NaN;
}
function checkSchema(head,article,title,url,publishedAt,issues){
 const news = [];
 for(const [,tag,json] of head.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script\s*>/gi)){
  if(attr(tag,'type').toLowerCase()!=='application/ld+json')continue;
  try{
   for(const item of list(JSON.parse(json))){
    for(const node of list(item?.['@graph'] ?? item)){
     if(list(node?.['@type']).includes('NewsArticle'))news.push(node);
    }
   }
  }catch{issues.push('invalid-json-ld');}
 }
 if(news.length!==1){issues.push('news-article-count');return;}
 const n = news[0];
 if(clean(n.headline)!==clean(title))issues.push('headline');
 const page = n.mainEntityOfPage?.['@id'] ?? n.mainEntityOfPage;
 if(page && page!==url)issues.push('schema-url');
 const published = date(n.datePublished), modified = date(n.dateModified);
 const visibleDate = date(attr(tags(article,'time')[0],'datetime'));
 if(!Number.isFinite(published) || (publishedAt && published!==Date.parse(publishedAt)))issues.push('date-published');
 if(!Number.isFinite(modified) || modified<published)issues.push('date-modified');
 if(visibleDate!==published)issues.push('byline-date');
 if(!list(n.author).some(a=>['Person','Organization'].includes(a?.['@type']) && typeof a.name==='string' && a.name.trim()))issues.push('author');
 const img = tags(article,'img').find(t=>attr(t,'class').split(/\s+/).includes('article-image'));
 const cover = attr(img,'src');
 if(!/^https:\/\/[^\s/]+\//i.test(cover) || !list(n.image).some(i=>(i?.url ?? i?.contentUrl ?? i)===cover))issues.push('image');
}
function inspect(html,headers,url,title,body,publishedAt){
 const issues = [];
 const raw = html.replace(/<!--[\s\S]*?-->/g,'');
 const head = raw.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? raw;
 // Never count text in the JSON hydration payload or the related stories.
 const markup = raw.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const article = markup.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] ?? '';
 const h1 = [...article.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
 const titles = [...markup.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
 const heading = h1.length===1 && visible(h1[0][1])===clean(title);
 const pageTitle = titles.length===1 && [clean(title),clean(title)+'|唐人日报'].includes(visible(titles[0][1]));
 if(!pageTitle)issues.push('title');
 if(!heading)issues.push('h1');
 const copy = article.match(/<div\b[^>]*\sclass=["']article-body["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
 const lead = clean(body).slice(0,28);
 const bodyOk = !lead || visible(copy ?? article.split(/<nav\b/i)[0]).includes(lead);
 if(!copy || !visible(copy) || !bodyOk)issues.push('article-body');
 const live = title.length>=8 && (h1.length ? heading : pageTitle) && bodyOk;
 const cleanHead = head.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'');
 const links = tags(cleanHead,'link').filter(t=>attr(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 const httpLinks = [...(headers.get('link') || '').matchAll(/<([^>]+)>\s*;[^,]*?\brel\s*=\s*["']?canonical\b/gi)];
 // The edge renderer intentionally emits the same URL in HTML and Link.
 if(links.length!==1 || attr(links[0],'href')!==url || httpLinks.some(m=>m[1]!==url))issues.push('canonical');
 const robots = tags(cleanHead,'meta').filter(t=>/^(robots|googlebot|googlebot-news)$/i.test(attr(t,'name'))).map(t=>attr(t,'content'));
 robots.push(headers.get('x-robots-tag') || '');
 if(robots.some(s=>/\b(?:noindex|none)\b/i.test(s)))issues.push('noindex');
 try{checkSchema(head,article,title,url,publishedAt,issues);}catch{issues.push('schema-error');}
 return {live,seoOk:live&&!issues.length,issues};
}

export async function inspectArticlePage(url,title,fetcher=fetch,body='',publishedAt=''){
 try{
  const u = new URL(url);
  if(u.origin!=='https://trrb.net'||u.username||u.password||u.search||u.hash||
   !/^\/(?:hot-headlines|china-politics|ice|iceandpolice|us-politics|trump|important-news)\/rolling-[a-z]+-\d+$/.test(u.pathname))return failed('invalid-route');
  const r = await fetcher(u,{redirect:'error',signal:AbortSignal.timeout(7000),headers:{Accept:'text/html'}});
  if(r.status!==200 || !/^text\/html\b/i.test(r.headers.get('content-type') || '')){
   await r.body?.cancel();
   return failed(r.status!==200 ? 'http-'+r.status : 'not-html');
  }
  const reader=r.body.getReader(), decoder=new TextDecoder();
  let bytes=0, html='';
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   bytes+=value.length;
   if(bytes>600000){await reader.cancel();return failed('page-too-large');}
   html+=decoder.decode(value,{stream:true});
  }
  return inspect(html+decoder.decode(),r.headers,u.href,title,body,publishedAt);
 }catch{return failed('read-failed');}
}
