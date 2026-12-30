// Only used when the upstream times out, returns 5xx/429, or fails validation.
let saved;
function snapshot() {
  if (!saved) {
    const packed=require('./judge-snapshot.json');
    saved=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(packed,'base64')));
  }
  return saved;
}
const metrics = row => {
  const n=Number(row.grants)+Number(row.denials);
  const rate=n>=50 ? 100*Number(row.grants)/n : null;
  return {...row, adjudicated_decisions:n, decision_count:n, approval_rate:rate,
    adjudicated_approval_rate:rate, grant_share_all:row.total_asylum_decisions ? 100*row.grants/row.total_asylum_decisions : null,
    sample_level:n<50?'insufficient':n<200?'medium':'large',rate_reliable:n>=50,minimum_reportable_decisions:50};
};
function get(p, s) {
  const state=String(p.state||'').toUpperCase().trim(), query=String(p.q||'').toLowerCase().trim();
  if (p.mode==='detail') {
    const x=s.profiles.find(row=>row.judge.id.toLowerCase()===p.id.toLowerCase());
    if (!x) return;
    return {...x,yearly:(x.yearly||[]).map(metrics),nationality_yearly:(x.nationality_yearly||[]).map(metrics),
      nationality_yearly_source:s.judgePeriod||{source_snapshot_date:s.source_snapshot_date,scope_start:s.scope_start,scope_end:s.scope_end}};
  }
  if (['all','directory'].includes(p.mode)) {
    const results=s.profiles.map(x=>p.mode==='all'?{...x.judge,background:x.background}:x.judge);
    return {count:results.length,results};
  }
  if (p.mode==='nationalities') {
    const countries=s.countries.filter(c=>!query||[c.nationality,c.nationality_code,c.nationality_zh].some(x=>String(x||'').toLowerCase().includes(query)));
    return {count:countries.length,total_countries:s.countries.length,countries,scope_start:s.scope_start,scope_end:s.scope_end};
  }
  if (p.mode==='trend-locations') return {locations:s.courts.map(({court_name,court_code,state})=>({court_name,court_code,state}))};
  if (p.mode==='state-trend') {
    const code=String(p.court||'').trim().toUpperCase(), interval=p.interval==='year'?'year':'month';
    const match=r=>code ? r.court_code===code : r.state===(state||'NY');
    const src=(code?s.courts:s.states).find(match);
    if (!src) return;
    const rows=interval==='year'?src.yearly:(code?s.monthlyCourts:s.monthlyStates).find(match)?.monthly;
    if(!rows?.length) return;
    return {state:src.state,court_code:code||null,court_name:src.court_name||null,interval,
      periods:rows.map(r=>metrics(interval==='year'?{...r,period:'FY '+r.fiscal_year}:r)),scope_start:s.scope_start,scope_end:s.scope_end};
  }
  const fy=Number(p.fy||s.latest_fiscal_year);
  if(!s.years.map(Number).includes(fy))return;
  const year=r=>Number(r.fiscal_year)===fy;
  const meta={fiscal_year:fy,period_status:fy===Number(s.latest_fiscal_year)?s.latest_period_status:'complete',
    period_end:fy===Number(s.latest_fiscal_year)?s.scope_end:fy+'-09-30'};
  if(p.mode==='states') {
    const national=s.national.find(year);
    if(!national)return;
    const states=s.states.flatMap(r=>{const per=r.yearly.find(year);return per?[metrics({...per,state:r.state})]:[]});
    return {...meta,available_fiscal_years:s.years,states,national:metrics(national),attribution:s.attribution};
  }
  if(!['court-detail','courts'].includes(p.mode))return;
  const courts=s.courts.filter(c=>(!state||c.state===state) && (p.mode==='court-detail'?c.court_name===p.court:
    !query||[c.court_name,c.court_code,c.state].join(' ').toLowerCase().includes(query))).flatMap(c=>{
      const r=c.yearly.find(year);
      if(!r)return [];
      const loc=s.locations.find(x=>x.court_code===c.court_code);
      const address=Object.fromEntries(Object.entries(loc||{}).filter(([k])=>k.startsWith('court_')));
      return [metrics({...address,...r,court_name:c.court_name,court_state:c.state,court_code:c.court_code})];
    }).sort((a,b)=>b.total_asylum_decisions-a.total_asylum_decisions);
  if(p.mode==='courts')return {...meta,courts,count:courts.length};
  if(courts.length!==1)return;
  const court=courts[0];
  const judges=s.court_judges.filter(r=>r.court_name===court.court_name&&r.state===court.court_state&&year(r)).map(metrics);
  if(judges.length)return {...meta,court,judges,judge_list_scope:'fiscal_year'};
}
exports.lookup = (params,s=snapshot()) => {
  const result=get(params,s);
  return result ? {...result,source_snapshot_date:(['detail','directory','all'].includes(params.mode)&&s.judgePeriod?.source_snapshot_date)||s.source_snapshot_date||s.scope_end,source_mode:'verified_snapshot'} : null;
};
