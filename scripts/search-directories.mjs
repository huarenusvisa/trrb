import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {readerText} from '../netlify/shared/reader-copy.mjs';

// Pairs are applied only when both paths survive the public sitemap selection.
const linkedReports = [
 ['rolling-hot-2137199763304931608','rolling-hot-2137990462472601647'],
 ['rolling-hot-2137432585970344419','rolling-hot-hangzhou-yanan-20261228']
].map(pair=>pair.map(slug=>'/hot-headlines/'+slug));
const origin = 'https://trrb.net';
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const anchor = (url, label) => `<a href="${esc(url)}">${esc(label)}</a>`;
const layout = `body{max-width:820px;padding:0 20px;margin:28px auto;color:#222;font:16px/1.65 system-ui,sans-serif}
a{color:#174b77;text-decoration:none}a:hover{text-decoration:underline}header,nav{display:flex;flex-wrap:wrap;gap:8px 18px}
header{padding-bottom:12px;border-bottom:3px solid #bb1e23}header a:first-child{color:#bb1e23;font-weight:bold}
h1{font-size:26px}li{border-bottom:1px solid #e4e4e4;padding:10px 0;list-style:none;overflow-wrap:anywhere}
ul{padding:0}small{color:#666;margin-right:14px}nav{padding:10px 0}nav a{padding:4px 8px;background:#f4f6f8}`;
function write(root,route,title,description,content){
  const folder = path.join(root,route);
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'index.html'),`<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}｜唐人日报</title>
<meta name="description" content="${esc(description)}"><meta property="og:title" content="${esc(title)}｜唐人日报">
<meta name="robots" content="index,follow"><link rel="canonical" href="${origin}${route}"><style>${layout}</style></head>
<body><header><a href="/">唐人日报</a><a href="/legal/">美国判例与新规</a><a href="/archive/news/">新闻存档</a></header>
<main><h1>${esc(title)}</h1>${content}</main></body></html>\n`);
}
function saveChanges(root,kind,changes) {
  const dir=path.join(root,'netlify/shared');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'indexnow-'+kind+'.mjs'),'export default '+JSON.stringify(changes)+';\n');
}
const revision = value=>createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,24);

export function connectReports(families,recent){
  const indexes=new Map(Object.entries(recent).map(([k,v])=>[k,new Set(v.map(x=>x.canonical_url))]));
  for(const child of families.values()){
    if(!child.parent)continue;
    const parent=families.get(String(child.parent));
    if(!parent||child.section!==parent.section||child.time<=parent.time||child.rec.canonical_url===parent.rec.canonical_url)continue;
    for(const [a,b] of [[parent,child],[child,parent]]){
      const index=indexes.get(a.section);
      if(!index.has(a.rec.canonical_url)){recent[a.section].push(a.rec);index.add(a.rec.canonical_url)}
      (a.rec.pairs??=[]).push(new URL(b.rec.canonical_url).pathname);
    }
  }
}
export function newsDirectory(root, entries) {
  // Reuse the validated sitemap selection. No article content, source or staff metadata in the bundle.
  const changes=[], chronological=[], families=new Map();
  const recent = Object.create(null), months = new Map(), seen = new Set();
  for(const {article,loc,published,lastmod} of entries){
    if (!article || !published || article.status!=='published' || article.visibility!=='public'
      || article.archived_at || article.hidden_at || published.timestamp > Date.now()) continue;
    const u = new URL(loc);
    if(u.origin!==origin || u.search || u.hash || u.username || u.password || seen.has(u.href)) continue;
    const section = u.pathname.split('/')[1];
    if(!/^\/[a-z0-9-]+\/[^/]+$/.test(u.pathname)) continue;
    const title = readerText(article.title).replace(/<[^>]+>/g,'').trim();
    if(!title) continue;
    seen.add(u.href);
    // The iterator is already ordered by publication time. Keep only the two public fields.
    let route=u.pathname;
    try { route=decodeURI(route); } catch {}
    chronological.push([route,title]);
    const rec = {title,canonical_url:u.href};
    if(article.id)families.set(String(article.id),{section,rec,parent:article.follow_up_id,time:published.timestamp});
    if (Math.max(published.timestamp, Date.parse(article.publication_updated_at)||0) >= Date.now()-7*86400000 ||
        /(?:bia-28-in-297|-wp95215|-wp95167)$/.test(u.pathname)) {
      changes.push([u.href,revision([title,article.publication_updated_at||published.value])]);
    }
    const sectionRows = recent[section] ??= [];
    if (sectionRows.length < 120) sectionRows.push(rec);
    const month = published.dateOnly.slice(0,7);
    if(!/^\d{4}-\d{2}$/.test(month)) continue;
    if (!months.has(month)) months.set(month,[]);
    months.get(month).push({...rec,date:published.dateOnly});
  }
  // Construct both edges only after the public selection. Never include draft URLs or raw IDs.
  connectReports(families,recent);
  for(const pair of linkedReports){
    const records=pair.map(path=>chronological.find(([p])=>p===path));
    if(!records.every(Boolean))continue;
    const group=recent['hot-headlines'];
    for(const [i,[path,title]] of records.entries()){
      const url=origin+path;
      let row=group.find(r=>r.canonical_url===url);
      if(!row){row={title,canonical_url:url};group.push(row)}
      row.pair=pair[1-i];
    }
  }
  fs.mkdirSync(path.join(root,'netlify/shared'),{recursive:true});
  fs.writeFileSync(path.join(root,'netlify/shared/news-links.mjs'), 'export const sectionLinks = '+JSON.stringify(recent)+';\nexport const chronological = '+JSON.stringify(chronological)+';\n');
  saveChanges(root,'news',changes);
  const menu = [];
  for (const [month, rows] of months) {
    const pages = Math.ceil(rows.length/80);
    const route = n => '/archive/news/'+month+'-'+n+'/';
    const nav = Array.from({length:pages},(_,i)=>anchor(route(i+1),'第 '+(i+1)+' 页')).join(' ');
    menu.push(`<li><b>${month} · ${rows.length} 篇</b><nav>${nav}</nav></li>`);
    for (let i=0;i<pages;i++){
      const content = rows.slice(i*80,(i+1)*80).map(r=>`<li><small>${r.date}</small>${anchor(r.canonical_url,r.title)}</li>`).join('');
      write(root,route(i+1),month+' 新闻存档 · 第 '+(i+1)+' 页','按发布日期浏览唐人日报中美时事、移民与华人社区新闻。'+month+' 第 '+(i+1)+' 页',
        '<ul>'+content+'</ul><nav>'+nav+'</nav>');
    }
  }
  write(root,'/archive/news/','新闻存档','唐人日报新闻存档，按月份和发布日期查阅中美时事与移民报道。','<ul>'+menu.join('')+'</ul>');
  console.log('News archive articles',seen.size,'months',months.size);
}

export function legalDirectory(root,records,analyses){
  const file = path.join(root,'legal/index.html');
  const date = r => String((r.sourceSystem==='BIA'?r.decisionDate:r.publicationDate)||'').slice(0,10);
  const ordered = [...records].sort((a,b)=>date(b).localeCompare(date(a))||String(a.issuingBody||'').localeCompare(String(b.issuingBody||''))||String(a.title||'').localeCompare(String(b.title||'')));
  const pages = Math.ceil(ordered.length/20);
  const route = i=>i===1?'/legal/':'/legal/records/'+i+'/';
  const href = r=>origin+'/legal/detail.html?id='+encodeURIComponent(r.id);
  const title = r=>analyses.get(String(r.id)).chineseTitle;
  const changes=ordered.map(r=>[href(r),revision([r.id,title(r),analyses.get(String(r.id)).summary])]);
  for (let i=1;i<=pages;i++) changes.push([origin+route(i), revision(ordered.slice((i-1)*20,i*20).map(r=>[r.id,title(r)]))]);
  // Fail closed if a publishing change corrupts a canonical or drops any records.
  const locations=new Set(changes.map(([loc])=>loc));
  if (locations.size!==ordered.length+pages || changes.some(([loc])=>new URL(loc).origin!==origin))
    throw Error('Invalid or duplicated legal IndexNow location');
  saveChanges(root,'legal',changes);
  const pager = Array.from({length:pages},(_,i)=>anchor(route(i+1),String(i+1))).join(' ');
  const cards = ordered.slice(0,20).map(r=>`<article class="legal-card" data-record-id="${esc(r.id)}"><h2>${anchor(href(r),title(r))}</h2>
    <div class="meta">${esc(date(r))}　${esc(r.issuingBody)}</div><p>${esc(analyses.get(String(r.id)).summary)}</p></article>`).join('');
  const html=fs.readFileSync(file,'utf8').replace(/<!-- record-pages -->[\s\S]*?<!-- end-record-pages -->/,'')
    .replace(/(<section id="legal-list"[^>]*>)[\s\S]*?<\/section>/,(_,start)=>start+cards+'</section>')
    .replace('正在加载数据库…','共 '+ordered.length+' 条官方法律资料')
    .replace('</main>',()=>`<!-- record-pages --><details style="margin:18px 0"><summary>按页浏览全部 ${ordered.length} 条法律资料</summary><nav aria-label="法律资料目录" style="display:flex;flex-wrap:wrap;gap:14px;padding:12px">${pager}</nav></details><!-- end-record-pages --></main>`);
  if(!html.includes('<!-- record-pages -->') || !html.includes(href(ordered[0]))) throw Error('Legal directory template not found');
  fs.writeFileSync(file,html);
  for(let i=2;i<=pages;i++){
    const page=ordered.slice((i-1)*20,i*20);
    const list=page.map(r=>`<li><small>${esc(date(r))}　${esc(r.issuingBody)}</small><br>${anchor(href(r),title(r))}<p>${esc(analyses.get(String(r.id)).summary)}</p></li>`).join('');
    const nav=anchor(route(i-1),'上一页')+anchor(route(1),'检索全部判例')+(i<pages?anchor(route(i+1),'下一页'):'');
    write(root,route(i),'美国判例与新规 · 第 '+i+' 页','唐人日报美国判例与新规目录，查看裁决要旨、案号及官方原文。第 '+i+' 页','<nav>'+nav+'</nav><ul>'+list+'</ul><nav>'+nav+'</nav>');
  }
  console.log('Legal directory pages',pages,'records',ordered.length);
}
