import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {budgetDatabase} from './news-budget-preload.mjs';

export function collectionAllowed(status){
 return ['openai','x'].every(provider=>status?.[provider]?.enabled===true&&Number(status[provider].remaining_micros)>=(provider==='x'?150000:25000));
}
export function createCycle({database,env=process.env,output=console.log}={}){
 return async function run(mode){
  if(mode!=='budget')throw Error('Invalid newsroom cycle mode');
  let allowed=false;
  try{allowed=collectionAllowed(await database.rpc('news_paid_budget_status'));}catch{output('Budget preflight unavailable; paid collection paused.');}
  if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,'collect='+allowed+'\n');
  return allowed;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 createCycle({database:budgetDatabase()})(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
}
