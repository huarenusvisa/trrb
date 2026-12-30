import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { profileLabels, profileTable } from './asylumjudge-profile-content.mjs';
import { testRecordName } from './asylumjudge-permalinks.mjs';

const read = file => readFileSync(new URL('../data/asylumjudge-'+file,import.meta.url));
const book = JSON.parse(read('roster.json'));
const release = JSON.parse(gunzipSync(read('decisions.json.gz')));
const metrics = ['total_asylum_decisions','grants','denials','other_decisions','other_protection','other_cancellation',
  'other_adjustment','other_voluntary_departure','other_withdrawn_or_terminated','other_administrative_closure'];
const calc = (values,ids=[]) => {
  const row = Object.fromEntries([...ids,...metrics,'data_start_date','data_end_date'].map((k,i)=>[k,values[i]]));
  const n=row.grants+row.denials, rate=n?100*row.grants/n:null;
  if (!metrics.every(k=>Number.isSafeInteger(row[k]) && row[k]>=0) || row.total_asylum_decisions!==n+row.other_decisions)
    throw Error('Inconsistent judge totals');
  return {...row,decision_count:n,adjudicated_decisions:n,calculated_approval_rate:rate,
    approval_rate:n>=50?rate:null,adjudicated_approval_rate:n>=50?rate:null,
    grant_share_all:row.total_asylum_decisions?100*row.grants/row.total_asylum_decisions:null,
    sample_level:n<50?'insufficient':n<200?'medium':'large',sample_status:n<50?'insufficient_sample':'reportable',
    minimum_reportable_decisions:50,rate_reliable:n>=50};
};
const roster=new Map(book.roster.map(r=>[r.name,r]));
const publicRows=book.roster.filter(r=>r.name!==testRecordName);
const fixture=roster.get(testRecordName);
if (fixture && (fixture.src || fixture.code || fixture.link || fixture.bio || fixture.id))
  throw Error('Unexpected source data attached to OIT test record');
const origin='https://www.justice.gov/eoir/foia-library-0';
export const metadata={source_snapshot_date:'2026-12-01',scope_start:'2020-01-01',scope_end:release.scope_end,source_url:origin};
export const monthlySummary=release.months.map(row=>{
  const held=release.unassigned.find(x=>x[0]===row[0]);
  const month=calc(row,['month']);
  // These outcomes count nationally but predate the judge's documented appointment.
  if (held) month.unassigned_before_appointment=Object.fromEntries(metrics.map((k,i)=>[k,held[i+1]]));
  return month;
});
const named = r=>r.name==='Stransky, Brian'?'Stransky, Eric':r.name; // EOIR code ERS, same permanent route
export function updateDirectory(directory) {
  const old=new Map(directory.results.map(j=>[j.judge_name,j]));
  if (old.size<publicRows.filter(r=>!r.id).length || [...old.keys()].some(k=>!roster.has(k))) throw Error('Review changed upstream identities before refreshing EOIR snapshot');
  const results=publicRows.map(r=>{
    const prior=old.get(r.name);
    if (!prior && !r.id) throw Error('Missing existing judge '+r.name);
    const item=release.profiles[r.src];
    if (r.src && !item) throw Error('Missing decisions '+r.src);
    const years=item?.y||[];
    const counts=metrics.map((_,i)=>years.reduce((s,v)=>s+v[i+1],0));
    const stats=calc([...counts,years[0]?.at(-2)||null,years.at(-1)?.at(-1)||null]);
    const judge={...prior,id:prior?.id||r.id,judge_name:named(r),court_name:prior?.court_name||r.court,
      court_city:prior?.court_city||r.city||null,court_state:prior?.court_state||r.state||null,
      ...stats,source:'EOIR FOIA · Deportation Data Project · 2026-11',source_updated_at:'2026-12-30',
      eoir_code:r.code,standalone_record:!prior,webex:null,background:r.bio||prior?.background||null,
      no_published_cases:!item};
    if (r.court_basis) judge.court_basis=r.court_basis;
    if (r.link) {
      const [court_name,webex_url,access_code]=r.link;
      if (r.hearing_name && !r.hearing_name.endsWith('('+r.code+')')) throw Error('Hearing directory identity mismatch');
      if (!/^https:\/\/eoir\.webex\.com\/meet\/[\w.-]+$/.test(webex_url)) throw Error('Invalid hearing link');
      judge.webex={links:[{court_name,webex_url,access_code}],source_url:book.hearing_source,
        source_updated_at:book.hearing_updated,telephonic_number:'1-415-527-5035'};
    }
    return judge;
  });
  if (new Set(results.map(r=>r.id)).size!==results.length || results.length!==publicRows.length) throw Error('Duplicate EOIR profile');
  directory.results=results;
  directory.count=results.length;
}

export function attachRelease(judges) {
  for (const j of judges) {
    const r=roster.get(j.judge_name==='Stransky, Eric'?'Stransky, Brian':j.judge_name);
    const record=release.profiles[r.src];
    j.prerender_snapshot=metadata;
    j.prerender_yearly=(record?.y||[]).map(row=>calc(row,['fiscal_year'])).reverse();
    j.prerender_nationalities=(record?.n||[]).map(row=>calc(row,['fiscal_year','nationality','nationality_code']));
    j.monthly=(record?.m||[]).map(row=>calc(row,['month']));
    if (r.bio) j.background=r.bio;
    if (j.prerender_yearly.reduce((s,x)=>s+x.total_asylum_decisions,0)!==j.total_asylum_decisions) throw Error('Judge/year mismatch');
  }
}
const ui={
 'zh-Hans':['月份','每月庇护裁决','暂无可核实的案件数据','请按开庭通知核实出庭方式','法官名录'],
 'zh-Hant':['月份','每月庇護裁決','暫無可核實的案件資料','請依開庭通知核實出庭方式','法官名錄'],
 en:['Month','Monthly asylum decisions','No verified decisions available','Check the hearing format on your notice','Judge directory'],
 es:['Mes','Decisiones mensuales de asilo','Sin decisiones verificadas','Confirme la modalidad en su aviso','Directorio de jueces'],
 fr:['Mois','Décisions mensuelles d’asile','Aucune décision vérifiée','Vérifiez votre convocation','Annuaire des juges'],
 'pt-BR':['Mês','Decisões mensais de asilo','Sem decisões verificadas','Confirme o formato na notificação','Lista de juízes'],
 hi:['माह','मासिक शरण निर्णय','सत्यापित निर्णय उपलब्ध नहीं हैं','नोटिस में सुनवाई का तरीका जाँचें','न्यायाधीश सूची'],
 ru:['Месяц','Решения об убежище по месяцам','Нет подтверждённых решений','Проверьте формат слушания в извещении','Список судей'],
 ar:['الشهر','قرارات اللجوء الشهرية','لا توجد قرارات مؤكدة','تحقق من طريقة الحضور في الإشعار','دليل القضاة'],
 tr:['Ay','Aylık iltica kararları','Doğrulanmış karar yok','Duruşma türünü bildirimden doğrulayın','Hâkim listesi']
};
const hearingLabels={
  'zh-Hans':['任命公告所列法院或辖区','EOIR 庭审名录所列地点','EOIR 名录暂未列出个人 Webex 链接'],
  'zh-Hant':['任命公告所列法院或轄區','EOIR 庭審名錄所列地點','EOIR 名錄暫未列出個人 Webex 連結'],
  en:['Court or region at appointment','EOIR hearing directory location','No individual Webex link listed by EOIR'],
  es:['Tribunal o región al ser nombrado','Sede del directorio de audiencias de EOIR','EOIR no publica un enlace individual de Webex'],
  fr:['Tribunal ou région à la nomination','Lieu indiqué par l’annuaire des audiences EOIR','Aucun lien Webex individuel dans l’annuaire EOIR'],
  'pt-BR':['Tribunal ou região na nomeação','Local no diretório de audiências da EOIR','A EOIR não lista um link individual do Webex'],
  hi:['नियुक्ति के समय अदालत या क्षेत्र','EOIR सुनवाई सूची में स्थान','EOIR की सूची में व्यक्तिगत Webex लिंक उपलब्ध नहीं है'],
  ru:['Суд или регион при назначении','Место в справочнике слушаний EOIR','В справочнике EOIR нет личной ссылки Webex'],
  ar:['المحكمة أو المنطقة عند التعيين','الموقع في دليل جلسات EOIR','لا يوجد رابط Webex فردي في دليل EOIR'],
  tr:['Atamadaki mahkeme veya bölge','EOIR duruşma rehberindeki yer','EOIR rehberinde kişisel Webex bağlantısı yok']
};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
export function renderRelease(html,j,locale) {
  const [month,title,empty,warning,rosterLabel]=ui[locale]||ui.en;
  const item=j.webex?.links[0];
  const [appointment,location,missingLink]=hearingLabels[locale]||hearingLabels.en;
  if (j.court_basis) {
    const byAppointment=j.court_basis==='appointment';
    const label=byAppointment?appointment:location;
    const date=byAppointment?j.background.source_date:book.hearing_updated;
    html=html.replace('<p id="judge-court"', '<small data-court-basis="'+j.court_basis+'">'+esc(label)+' · '+esc(date)+'</small><p id="judge-court"');
  }
  const phone=item?.access_code?'<small>1-415-527-5035 · '+esc(item.access_code)+'</small>':'';
  const hearing=item?'<div class="webex-link-item"><a href="'+esc(item.webex_url)+'" rel="noopener" target="_blank">Webex · '+esc(item.court_name)+' ↗</a>'+phone+'</div>':
    j.court_basis?'<span class="webex-link-item">'+esc(missingLink)+' · '+esc(book.hearing_updated)+'</span>':'';
  html=html.replace('<div id="judge-webex" class="detail-webex" hidden></div>', '<div id="judge-webex" class="detail-webex">'+hearing+'<small>'+warning+' · <a href="'+book.hearing_source+'">EOIR '+rosterLabel+'</a></small></div>');
  if (j.no_published_cases) html=html.replace(/(<p id="judge-source"[^>]*>).*?<\/p>/,'$1'+empty+' · EOIR 2026-11-30</p>');
  const absent=monthlySummary.filter(m=>!j.monthly?.some(row=>row.month===m.month));
  const noData=absent.length?'<p data-missing-months>'+absent.map(m=>esc(m.month)).join(' · ')+' — '+empty+'</p>':'';
  const recent=j.monthly?.length?'<div class="data-table" role="table" aria-labelledby="monthly-title">'+profileTable([...j.monthly].reverse(),locale,month,r=>'<b>'+esc(r.month)+'</b>')+'</div>'+noData:
    j.court_basis?noData:'<p>'+empty+'</p>';
  const content='<section id="judge-monthly" class="detail-section"><h2 id="monthly-title">'+title+' · 2026-09 – 2026-11</h2>'+recent+'<p class="source"><a href="'+origin+'">EOIR</a> · <a href="https://deportationdata.org/data/processed/eoir.html">Deportation Data Project</a> · 2026-11-30</p></section>';
  return html.replace(/<section class="detail-section">(?=[^<]*<div class="section-head"><div><span>[^<]*<\/span><h2 id="yearly-title")/,m=>content+m);
}
