import {createHash} from 'node:crypto';

// The monitor keeps the full current problem list in every log. Only a new
// incident, changed problem set, or a recovery writes a durable state change.
export function incidentTransition(previous,failures,now=new Date().toISOString()){
 const problems=[...new Set(failures)].sort();
 const signature=problems.length?createHash('sha256').update(JSON.stringify(problems)).digest('hex'):'';
 const changed=signature!==String(previous?.signature||'');
 return {notify:changed&&problems.length>0,changed,recovered:changed&&!problems.length,
  state:{signature,problems,open:problems.length>0,changedAt:changed?now:previous?.changedAt||now}};
}
