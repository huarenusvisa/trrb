import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { profileLabels } from './asylumjudge-profile-content.mjs';
import { keyOf, historic } from './asylumjudge-permalinks.mjs';

const labels = {
  'zh-Hans':['历史裁决记录','法院','查法官'], 'zh-Hant':['歷史裁決紀錄','法院','查法官'],
  en:['Historical decisions','Court','Find judges'], es:['Decisiones históricas','Tribunal','Buscar jueces'],
  fr:['Décisions historiques','Tribunal','Rechercher un juge'], 'pt-BR':['Decisões históricas','Tribunal','Buscar juízes'],
  hi:['पिछले निर्णय','अदालत','न्यायाधीश खोजें'], ru:['Архив решений','Суд','Поиск судей'],
  ar:['سجل القرارات','المحكمة','البحث عن القضاة'], tr:['Geçmiş kararlar','Mahkeme','Hâkim ara']
};
const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

// Court/year totals can include historical labels that have no current
// judge UUID. Preserve those observations without attributing them to a
// different person, computing a new rate, or calling the live detail API.
export async function buildHistory(root,output,paths,locales,liveCourts) {
  const periods = JSON.parse(await readFile(join(root,'data/immigration-judge-state-periods.json'),'utf8'));
  const groups = new Map();
  for (const row of periods.court_judges || []) {
    const key = keyOf(row.judge_name);
    if (!key || paths[key]) continue;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(row);
  }
  const jobs = [];
  for (const [key,rows] of groups) {
    const route = 'judge-history/' + key;
    paths[key] = route;
    jobs.push([route,rows[0].judge_name,rows]);
  }
  const pis = periods.courts.find(c => c.court_code === 'PIS' && keyOf(c.court_name) === 'los-fresnos-pis');
  let courtAlias = '';
  if (pis?.yearly?.length && !liveCourts.some(c => c.court_code === 'PIS')) {
    jobs.push(['court-history/los-fresnos-pis',pis.court_name,pis.yearly.map(r => ({...r,court_name:pis.court_name}))]);
    courtAlias = 'court-history/los-fresnos-pis';
  }
  const missing = Object.keys(historic).filter(k => !paths[k]);
  console.log('Historical court-only records:',jobs.length,'unmatched:',missing);
  // These labels have no distinguishable current record. Route to the actual
  // visiting-judge directory, never to another numbered visiting judge.
  if (missing.length) {
    if (missing.some(k=>!/^visiting-judge-\d+$/.test(k))) throw Error('Unresolved judge alias '+missing.join(','));
    const route='judge-history/visiting-judges';
    const visiting=Object.entries(paths).filter(([k])=>/^visiting-judge-\d+$/.test(k))
      .sort(([a],[b])=>Number(a.split('-').at(-1))-Number(b.split('-').at(-1)));
    if(!visiting.length) throw Error('Missing visiting judge archive');
    for(const {code,path} of locales){
      const [title,,back]=labels[code],base=path?'/'+path+'/':'/';
      const label=k=>'Visiting Judge '+k.split('-').at(-1);
      const links=visiting.map(([k,p])=>'<li><a href="'+base+p+'/">'+label(k)+'</a></li>').join('');
      const folder=join(output,path,route);
      await mkdir(folder,{recursive:true});
      await writeFile(join(folder,'index.html'),'<!doctype html><html lang="'+code+'" dir="'+(code==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visiting Judges | '+title+' | AsylumJudge</title><link rel="canonical" href="https://asylumjudge.com'+base+route+'/"><meta name="description" content="EOIR · Visiting Judges · '+title+' · '+esc(periods.scope_start)+' – '+esc(periods.scope_end)+'"></head><body style="font:17px/1.8 system-ui;max-width:60rem;margin:2rem auto;padding:0 1rem"><main><a href="'+base+'">AsylumJudge · '+back+'</a><h1>Visiting Judges · '+title+'</h1><p>EOIR · '+esc(periods.scope_start)+' – '+esc(periods.scope_end)+'</p><p>'+missing.map(label).join(' / ')+' · '+profileLabels(code)[10]+'</p><ul>'+links+'</ul></main></body></html>');
    }
    for(const key of missing) paths[key]=route;
  }
  for (const [route,name,rows] of jobs) {
    for (const {code,path} of locales) {
      const [title,court,back] = labels[code], l = profileLabels(code);
      const base = path ? '/' + path + '/' : '/';
      const header = [l[0], court, ...l.slice(2,6)].map(s=>'<th>'+esc(s)+'</th>').join('');
      const table = rows.slice().sort((a,b)=>b.fiscal_year-a.fiscal_year).map(r=>{
        const vals = ['total_asylum_decisions','grants','denials','other_decisions'].map(f=>r[f]==null?'—':Number(r[f]).toLocaleString(code));
        return '<tr>'+[r.fiscal_year,r.court_name,...vals].map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>';
      }).join('');
      const dir = join(output,path,route);
      await mkdir(dir,{recursive:true});
      const html = '<!doctype html><html lang="'+code+'" dir="'+(code==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(name)+' | '+title+' | AsylumJudge</title><link rel="canonical" href="https://asylumjudge.com'+base+route+'/"><meta name="description" content="'+esc(name)+' · '+title+' · EOIR '+esc(periods.scope_start)+' – '+esc(periods.scope_end)+'"><style>body{font:16px/1.6 system-ui;color:#183846;max-width:68rem;margin:3rem auto;padding:0 1rem}table{width:100%;border-collapse:collapse}td,th{padding:.7rem;text-align:start;border-bottom:1px solid #ccdfe6}th{background:#eef6f8}div{overflow:auto}a{color:#075c76}</style></head><body><main><a href="'+base+'">AsylumJudge · '+back+'</a><h1>'+esc(name)+'</h1><h2>'+title+'</h2><p>EOIR · '+esc(periods.scope_start)+' – '+esc(periods.scope_end)+'</p><div><table><thead><tr>'+header+'</tr></thead><tbody>'+table+'</tbody></table></div></main></body></html>';
      await writeFile(join(dir,'index.html'),html);
    }
  }
  return courtAlias;
}
