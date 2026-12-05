const db = require('./_shared/supabase-admin');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categories=new Set(['experience','rant','pay','risk']);
const json=(code,body)=>({statusCode:code,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'},body:JSON.stringify(body)});
const fail=(message,statusCode=400)=>{throw Object.assign(new Error(message),{statusCode});};
const id=x=>{if(!UUID.test(x||''))fail('记录参数无效');return x;};
const clean=(x,max=2000)=>String(x??'').replace(/\u0000/g,'').trim().slice(0,max);
function publicEntry(e,user,blocked,liked){return {id:e.id,kind:e.kind,listing_id:e.listing_id,parent_id:e.parent_id,score:e.score,category:e.category,experience:e.experience,body:e.body,anonymous:e.anonymous,name:e.anonymous?'匿名用户':e.public_name,status:e.status,version:e.version,created_at:e.created_at,updated_at:e.updated_at,mine:e.author_id===user?.id,canReply:e.kind==='review'&&e.employer_id===user?.id,liked:liked.has(e.id)};}
function createHandler(api=db){return async event=>{
 try{
  const token=event.headers?.authorization||event.headers?.Authorization;
  const user=token?(await api.authenticateUser(event)).user:null;
  const rest=api.rest;
  async function one(entryId){const rows=await rest('hg_work_entries',{query:{id:`eq.${id(entryId)}`,limit:'1'}});if(!rows?.[0])fail('内容不存在',404);return rows[0];}
  async function job(listing){const rows=await rest('job_listings',{query:{select:'id,title,employer_user_id',id:`eq.${id(listing)}`,deleted_at:'is.null',moderation_hold:'eq.false',status:'in.(open,filled)',limit:'1'}});if(!rows?.[0])fail('岗位不存在或不可公开访问',404);return rows[0];}
  async function audit(e,action){await rest('hg_work_audit',{method:'POST',body:{actor_id:user.id,entry_id:e.id,action,old_version:e},prefer:'return=minimal'});}
  if(event.httpMethod==='GET'){
   const p=event.queryStringParameters||{},offset=Math.max(0,Math.min(10000,Number(p.offset)||0));
   if(p.admin==='1'){
    await api.authenticateStaff(event,['owner','editor']);
    const reports=await rest('hg_work_reports',{query:{status:'eq.open',order:'created_at.asc',limit:'100'}});
    const pending=await rest('hg_work_entries',{query:{status:'eq.pending',order:'created_at.asc',limit:'100'}});
    const targets=reports.length?await rest('hg_work_entries',{query:{id:`in.(${reports.map(r=>r.entry_id).join(',')})`,limit:'100'}}):[];
    return json(200,{entries:[...new Map([...pending,...targets].map(e=>[e.id,publicEntry(e,user,new Set(),new Set())])).values()],reports:reports.map(r=>({id:r.id,entry_id:r.entry_id,reason:r.reason}))});
   }
   const blocks=user?await rest('hg_work_blocks',{query:{user_id:`eq.${user.id}`,select:'blocked_id',limit:'1000'}}):[];
   const blocked=new Set(blocks.map(x=>x.blocked_id));
   const likes=user?await rest('hg_work_likes',{query:{user_id:`eq.${user.id}`,select:'entry_id',limit:'1000'}}):[];
   const liked=new Set(likes.map(x=>x.entry_id));
   const query={status:'eq.published',order:'created_at.desc,id.desc',limit:'31',offset:String(offset)};
   if(blocked.size)query.author_id=`not.in.(${[...blocked].join(',')})`;
   let listing=null,stats=null,parentRecord=null;
   if(p.listing){listing=await job(p.listing);const subject=listing.employer_user_id?`employer:${listing.employer_user_id}`:`listing:${listing.id}`;query.rating_subject=`eq.${subject}`;query.kind='eq.review';const s=await rest('hg_work_rating_stats',{query:{rating_subject:`eq.${subject}`}});stats=s[0]||{count:0,average:null};}
   else if(p.parent){query.parent_id=`eq.${id(p.parent)}`;query.kind='in.(comment,reply)';const parent=await one(p.parent);if(parent.status!=='published'||blocked.has(parent.author_id))fail('内容不可访问',404);parentRecord=publicEntry(parent,user,blocked,liked);}
   else {query.kind='in.(topic,review)';if(categories.has(p.category))query.category=`eq.${p.category}`;}
   if(p.mine==='1'){if(!user)fail('请先登录',401);query.author_id=`eq.${user.id}`;delete query.status;}
   const entries=await rest('hg_work_entries',{query});
   let mine=null;
   if(user&&listing){const rows=await rest('hg_work_entries',{query:{author_id:`eq.${user.id}`,rating_subject:query.rating_subject,limit:'1'}});if(rows[0]&&rows[0].status!=='deleted')mine=publicEntry(rows[0],user,blocked,liked);}
   // Reuse only active public profiles; anonymous content never exposes an author link.
   const visible=entries.slice(0,30),authorIds=[...new Set([...visible,...(parentRecord?[await one(p.parent)]:[])].filter(e=>e.anonymous===false).map(e=>e.author_id))];
   const profiles=authorIds.length?await rest('profiles',{query:{id:`in.(${authorIds.join(',')})`,select:'id,display_name,avatar_key,avatar_path,status,is_private',status:'eq.active',is_private:'eq.false',limit:'31'}}):[];
   const byAuthor=new Map(profiles.filter(p=>p.status==='active'&&p.is_private===false).map(p=>[p.id,{id:p.id,display_name:p.display_name,avatar_key:p.avatar_key,avatar_path:p.avatar_path}]));
   const project=e=>{const out=publicEntry(e,user,blocked,liked);if(e.anonymous===false&&byAuthor.has(e.author_id))out.profile=byAuthor.get(e.author_id);return out;};
   return json(200,{entries:visible.map(project),nextOffset:entries.length>30?offset+30:null,stats,mine,parent:parentRecord,listing:listing?{id:listing.id,title:listing.title,scope:listing.employer_user_id?'employer':'listing'}:null});
  }
  if(event.httpMethod!=='POST')return json(405,{error:'method_not_allowed'});
  if(!user)fail('请先登录',401);
  const profile=await rest('profiles',{query:{id:`eq.${user.id}`,select:'status',limit:'1'}});
  if(profile[0]?.status&&profile[0].status!=='active')fail('账户当前无法发布',403);
  let b;try{b=JSON.parse(event.body||'{}');}catch{fail('请求格式无效');}const action=b.action;
  if(action==='moderate'){
   await api.authenticateStaff(event,['owner','editor']);const e=await one(b.id);if(e.status==='deleted')fail('作者已删除的内容不能恢复',409);
   if(!['published','hidden'].includes(b.status))fail('审核状态无效');
   await audit(e,`moderate:${b.status}`);
   await rest('hg_work_entries',{method:'PATCH',query:{id:`eq.${e.id}`},body:{status:b.status,version:e.version+1,updated_at:new Date().toISOString()}});
   await rest('hg_work_reports',{method:'PATCH',query:{entry_id:`eq.${e.id}`,status:'eq.open'},body:{status:'resolved'}});return json(200,{ok:true});
  }
  if(['block','like','report','delete'].includes(action)){
   const e=await one(b.id);if(e.status!=='published'&&e.author_id!==user.id)fail('内容不可访问',404);
   if(action==='delete'){if(e.author_id!==user.id)fail('不能删除他人内容',403);await audit(e,'delete');await rest('hg_work_entries',{method:'PATCH',query:{id:`eq.${e.id}`,author_id:`eq.${user.id}`},body:{status:'deleted',version:e.version+1,updated_at:new Date().toISOString()}});}
   if(action==='report'){const reason=clean(b.reason,1000);if(!reason)fail('请填写举报原因');await rest('hg_work_reports',{method:'POST',query:{on_conflict:'entry_id,reporter_id'},body:{entry_id:e.id,reporter_id:user.id,reason,status:'open'},prefer:'resolution=merge-duplicates'});}
   if(action==='block'){if(e.author_id===user.id)fail('不能屏蔽自己');await rest('hg_work_blocks',{method:'POST',query:{on_conflict:'user_id,blocked_id'},body:{user_id:user.id,blocked_id:e.author_id},prefer:'resolution=ignore-duplicates'});}
   if(action==='like'){const q={user_id:`eq.${user.id}`,entry_id:`eq.${e.id}`};const rows=await rest('hg_work_likes',{query:q});await rest('hg_work_likes',rows.length?{method:'DELETE',query:q}:{method:'POST',body:{user_id:user.id,entry_id:e.id}});}
   return json(200,{ok:true});
  }
  if(action==='unblock_all'){await rest('hg_work_blocks',{method:'DELETE',query:{user_id:`eq.${user.id}`}});return json(200,{ok:true});}
  if(action!=='save')fail('操作无效');
  const body=clean(b.body);if(!body)fail('请填写内容');
  if(/儿童色情|雇凶|买卖毒品|人肉搜索/i.test(body))fail('内容含禁止发布的信息');
  const status=/\b\d{3}-\d{2}-\d{4}\b|身份证.{0,8}\d{10}|银行卡.{0,8}\d{12}/i.test(body)?'pending':'published';
  const recent=await rest('hg_work_entries',{query:{author_id:`eq.${user.id}`,created_at:`gt.${new Date(Date.now()-60000).toISOString()}`,select:'id',limit:'6'}});if(recent.length>=5)fail('操作过于频繁，请一分钟后再试',429);
  const kind=b.kind;if(!['review','topic','comment','reply'].includes(kind))fail('内容类型无效');
  const publicName=clean(b.name,40);if(b.anonymous===false&&(!publicName||/@|\d{7}/.test(publicName)))fail('请填写公开名称，不要使用邮箱或电话号码');
  let listing=null,parent=null,subject=null;
  if(b.listing)listing=await job(b.listing);
  if(kind==='review'){if(!listing)fail('请选择评价的岗位');if(listing.employer_user_id===user.id)fail('不能评价自己发布的招聘');if(!Number.isInteger(b.score)||b.score<1||b.score>5)fail('请选择1至5星');subject=listing.employer_user_id?`employer:${listing.employer_user_id}`:`listing:${listing.id}`;}
  if(kind==='comment'||kind==='reply'){parent=await one(b.parent);if(!['topic','review'].includes(parent.kind)||parent.status!=='published')fail('原内容不可回复');if(kind==='reply'&&(parent.kind!=='review'||parent.employer_id!==user.id))fail('只有对应招聘方可以发表招聘方回复',403);const blocks=await rest('hg_work_blocks',{query:{user_id:`eq.${user.id}`,blocked_id:`eq.${parent.author_id}`}});if(blocks.length)fail('已屏蔽该用户');}
  if(!b.id&&b.requestId){id(b.requestId);const repeated=await rest('hg_work_entries',{query:{id:`eq.${b.requestId}`,limit:'1'}});if(repeated[0]){const old=repeated[0];if(old.author_id!==user.id||old.body!==body||old.kind!==kind||old.status==='deleted')fail('提交标识冲突，请重新填写后提交',409);return json(200,{ok:true,status:old.status});}}
  let existing=b.id?await one(b.id):null;
  if(!existing&&subject){const rows=await rest('hg_work_entries',{query:{author_id:`eq.${user.id}`,rating_subject:`eq.${subject}`,limit:'1'}});existing=rows[0]||null;}
  if(existing){if(existing.author_id!==user.id||existing.kind!==kind||existing.rating_subject!==subject)fail('不能修改这条内容',403);if(existing.status==='hidden')fail('该内容已被管理处理，请联系支持申诉',403);if(existing.status!=='deleted'&&Number(b.version)!==existing.version)fail('内容已变化，请重新读取后编辑',409);await audit(existing,'edit');}
  const row={author_id:user.id,kind,body,anonymous:b.anonymous!==false,public_name:publicName||'用户',status,category:categories.has(b.category)?b.category:'experience',experience:['consult','interview','worked'].includes(b.experience)?b.experience:'consult',listing_id:listing?.id||null,employer_id:listing?.employer_user_id||null,rating_subject:subject,score:kind==='review'?b.score:null,parent_id:parent?.id||null,updated_at:new Date().toISOString()};
  if(existing){row.version=existing.version+1;const changed=await rest('hg_work_entries',{method:'PATCH',query:{id:`eq.${existing.id}`,version:`eq.${existing.version}`},body:row,prefer:'return=representation'});if(!changed?.length)fail('内容已变化，请重新读取',409);}
  else {if(b.requestId)row.id=b.requestId;await rest('hg_work_entries',{method:'POST',body:row});}
  return json(200,{ok:true,status});
 }catch(e){return json(e.statusCode||500,{error:e.statusCode?e.message:'服务暂时不可用，请稍后重试'});}
};}
exports.handler=createHandler();exports.createHandler=createHandler;exports.publicEntry=publicEntry;
