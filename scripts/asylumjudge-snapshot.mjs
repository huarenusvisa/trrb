import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {metadata as judgePeriod} from './asylumjudge-release.mjs';
import { gzipSync } from 'node:zlib';

// Keep public, read-only records with the very build that generated the HTML.
// Never include private import tables, credentials, or data from a different ID.
export async function writeSnapshot(root, output, rows, courtData, stateData, nationalityData) {
  const data = async file => JSON.parse(await readFile(join(root,'data',file+'.json'),'utf8'));
  const src = await data('immigration-judge-state-periods');
  const trends = await Promise.all([1,2,3,4].map(i=>data('immigration-judge-trends-'+i)));
  const monthly = key => trends.flatMap(shard=>shard[key]||[]).map(item=>({
    state:item.state, court_code:item.court_code, monthly:item.monthly?.slice(-24)
  }));
  const profiles = rows.map(row=>{
    const {prerender_court, prerender_yearly, prerender_nationalities, prerender_snapshot,
      background, permalinkSuffix, ...judge} = row;
    // Year aggregates may include the original profile. Strip it before packing.
    const yearly = prerender_yearly?.map(({fiscal_year,grants,denials,total_asylum_decisions,other_decisions}) =>
      ({fiscal_year,grants,denials,total_asylum_decisions,other_decisions}));
    return {judge, background, yearly, nationality_yearly:prerender_nationalities?.map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>/^(fiscal_year|nationality|nationality_code|grants|denials|total_asylum_decisions|other_.*|data_.*)$/.test(k))))};
  });
  const {scope_start,scope_end,source_snapshot_date,years,latest_fiscal_year,latest_period_status,
    courts,states,national,court_judges} = src;
  const snapshot = {profiles,judgePeriod,scope_start,scope_end,source_snapshot_date,years,latest_fiscal_year,
    latest_period_status,courts,states,national,court_judges,monthlyStates:monthly('states'),
    monthlyCourts:monthly('courts'),locations:courtData.courts.map(({prerender_judges,prerender_period,...row})=>row),
    attribution:stateData.attribution,countries:nationalityData.countries};
  const bytes=gzipSync(JSON.stringify(snapshot));
  const dest=join(output,'..','netlify','functions','_shared');
  await mkdir(dest,{recursive:true});
  await writeFile(join(dest,'judge-snapshot.json'), JSON.stringify(bytes.toString('base64')));
  console.log('Read-only outage snapshot:', profiles.length, 'judges,',courts.length,'courts,',bytes.length,'bytes');
}
