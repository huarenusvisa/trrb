import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import policy from '../netlify/functions/_shared/news-source-claims.js';
const source='11月29日，网传储户在北京示威。据称20多人被捕，其中7人死亡。';
const bad={title:'储户示威遭镇压，7人死亡',content:'据某媒体报道，储户在北京示威。警方逮捕多人。\n\n据知情人士透露，受害者家属表示强烈谴责，维权组织要求调查。'};
test('rumour attribution cannot be promoted to fact even by a passing model or a second repost',()=>{
 const errors=policy.sourceClaimErrors({...bad,editorial_review:{grounded:true,source_chain_complete:true}},{source,research:source});
 for(const label of ['知情人士','家属发言','组织回应'])assert.ok(errors.some(x=>x.includes(label)));
 assert.ok(policy.sourceClaimErrors({title:'有帖文称储户在北京示威',content:'储户在北京示威。'},{source}).some(x=>x.includes('标题')));
 const attributed={title:'储户在北京示威，20多人被捕',content:'储户在北京示威，20多人被捕，其中7人死亡。'};
 assert.deepEqual(policy.sourceClaimErrors(attributed,{source}),[]);
 assert.deepEqual(policy.sourceClaimErrors({title:'警方否认网传伤亡说法',content:'警方发布否认声明。'},{source}),[]);
});
test('automatic safety hold preserves the URL/first publication and cannot edit protected work',()=>{
 const digest=createHash('sha256').update(bad.title+'\n'+bad.content).digest('hex');
 const prior={...bad,id:'a',slug:'original',canonical_url:'https://trrb.net/hot-headlines/original',published_at:'2026-11-29T18:00:00Z',status:'published',visibility:'public',review_status:'automatic_china_hot',automation_source:'china-hot-li-teacher-v2',metadata:{automatic_publish:true,reviewed_content_sha256:digest}};
 assert.equal(policy.mayHoldAutomaticPublication(prior),true);
 const body=policy.automaticPublicationHold(prior,'归因未通过','2026-11-29T23:00:00Z');
 assert.equal(body.status,'draft');assert.equal(body.visibility,'private');assert.equal(body.metadata.manual_review_required,false);
 assert.equal(body.metadata.first_published_at,prior.published_at);
 for(const field of ['id','slug','canonical_url','published_at','title','content'])assert.equal(body[field],undefined);
 for(const flag of ['manual_editor_lock','manual_override','manual_content_review','human_category_override','reviewed_at','editorial_lock','editor_locked'])assert.equal(policy.mayHoldAutomaticPublication({...prior,metadata:{...prior.metadata,[flag]:true}}),false);
 assert.equal(policy.mayHoldAutomaticPublication({...prior,content:'编辑修改过的内容'}),false);
 assert.throws(()=>policy.automaticPublicationHold({...prior,metadata:{...prior.metadata,manual_editor_lock:true}},'不覆盖'));
});


test('a passing model cannot invent an analyst; retrieved named analysis remains usable',()=>{
 const article={title:'设备安装项目引来制裁警告',content:'分析人士指出，设备安装将显著提高该厂军工产能。',editorial_review:{grounded:true}};
 assert.ok(policy.sourceClaimErrors(article,{source:'报道说设备最终用途无法确定。'}).some(x=>x.includes('分析人士')));
 assert.ok(policy.sourceClaimErrors({...article,content:'观察人士指出，标题调整体现了编辑部维护报道严肃性的考量。'},{source:'网友投稿称文章标题已修改。'}).some(x=>x.includes('分析人士')));
 assert.deepEqual(policy.sourceClaimErrors({...article,content:'分析人士指出，部分发动机具有军民两用性质。'},
   {source:'路透社采访的分析人士指出，部分发动机具有军民两用性质。'}),[]);
});


test('large paragraph restatements and invented collective reactions cannot fill copy',()=>{
 const p='班级通知要求同学参加爱心捐款，最低金额为8元，累计捐满100元可以获得证书。款项须在当天下午5时前交给寝室长，然后由寝室长统一汇总并上交。另有教材费50元，相关学生被要求在缴费后发送截图，学生因此质疑这些项目是否真正自愿。';
 assert.ok(policy.sourceClaimErrors({content:p+'\n\n此外，'+p},{source:p}).some(x=>x.includes('重复')));
 assert.deepEqual(policy.sourceClaimErrors({content:p+'\n\n校方次日答复称已停止此次募捐，并将向学生逐一退还款项。'},{source:p}),[]);
 assert.ok(policy.sourceClaimErrors({content:'社会各界密切关注此事，公众期待主管部门调查。'},{source:p}).some(x=>x.includes('公众反应')));
 assert.deepEqual(policy.sourceClaimErrors({content:'学生在帖文中希望学校答复。'},{source:p}),[]);
});


test('a pictured beneficiary is not evidence of an invented expression of thanks',()=>{
 const article={title:'珠海补鞋视频引起讨论',content:'作为此次事件的现场一方，观众表达了对官兵帮助的感激，称这种细微之处体现了人民军队为民服务的精神。',editorial_review:{grounded:true}};
 const evidence={source:'12月11日，视频显示官兵帮助一名观众补鞋。配文称军民鱼水情，网友评论讨论胶水。',imageText:'观众鞋跟断开，官兵蹲下为其补鞋。'};
 assert.ok(policy.sourceClaimErrors(article,evidence).some(x=>x.includes('当事人致谢')));
 assert.deepEqual(policy.sourceClaimErrors({...article,content:'画面显示官兵帮助观众补鞋，视频配文称军民鱼水情。'},evidence),[]);
 assert.deepEqual(policy.sourceClaimErrors(article,{...evidence,source:evidence.source+'受助观众在采访中表达了感谢。'}),[]);
 assert.deepEqual(policy.sourceClaimErrors(article,{...evidence,imageText:evidence.imageText+'观众留言表示感谢。'}),[]);
});
