import './news-budget-preload.mjs';
import {assignedChinaBatchIdentity} from './news-assigned-china-batch.mjs';
export const X_FULL_TEXT_VERSION='x-note-text-20261210-v1';
export function xPostText(post){
 const note=post?.note_tweet?.text;
 return typeof note==='string' && note.trim() ? note : String(post?.text||'');
}
export async function recoverAssignedFullText(rows,{request,readJson,rest,bearer,max=100,now=()=>new Date().toISOString()}){
 const eligible=rows.filter(row=>assignedChinaBatchIdentity(row)
  && ['processing','review_required','failed'].includes(row.decision)
  && !row.ai_payload?.manual_editor_lock && !row.ai_payload?.manual_override && !row.ai_payload?.editor_rejected
  && row.ai_payload?.assigned_full_text_checked!==X_FULL_TEXT_VERSION).slice(0,Math.min(20,max));
 if(!eligible.length)return rows;
 const url=new URL('https://api.x.com/2/tweets');
 url.searchParams.set('ids',eligible.map(row=>row.external_id.split(':').pop()).join(','));
 url.searchParams.set('tweet.fields','id,text,note_tweet,created_at');
 let payload;
 try{payload=await readJson(await request(url,{headers:{Authorization:`Bearer ${bearer}`,Accept:'application/json'}}));}
 catch(error){console.log(JSON.stringify({event:'assigned-full-text-deferred',count:eligible.length,error:String(error.message).slice(0,150)}));return rows;}
 const posts=new Map((payload?.data||[]).map(post=>[String(post.id),post]));
 const recovered=new Map();
 for(const row of eligible){
  const post=posts.get(row.external_id.split(':').pop());if(!post)continue;
  const full=xPostText(post).replace(/\u0000/g,'').toWellFormed().trim();
  if(!full)continue;
  const changed=full.length>String(row.raw_text||'').length+20;
  const ai_payload={...row.ai_payload,assigned_full_text_checked:X_FULL_TEXT_VERSION,
   ...(changed?{assigned_full_text_recovered:X_FULL_TEXT_VERSION,assigned_full_text_original:row.raw_text,assigned_full_text_recovered_at:now()}: {})};
  const body={ai_payload,updated_at:changed?now():row.updated_at,...(changed?{raw_text:full}: {})};
  // CAS protects an editor or another worker claiming this row after the read.
  const saved=await rest('news_candidates',{method:'PATCH',query:{id:`eq.${row.id}`,updated_at:`eq.${row.updated_at}`,decision:'in.(processing,review_required,failed)'},body,prefer:'return=representation'});
  if(saved?.[0])recovered.set(row.id,{...row,...saved[0]});
 }
 console.log(JSON.stringify({event:'assigned-full-text-readback',checked:recovered.size,expanded:[...recovered.values()].filter(row=>row.ai_payload?.assigned_full_text_recovered===X_FULL_TEXT_VERSION).map(row=>row.id)}));
 return rows.map(row=>recovered.get(row.id)||row);
}
