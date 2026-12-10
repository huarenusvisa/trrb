import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import policy from '../netlify/functions/_shared/news-source-claims.js';
const source='11月29日，网传储户在北京示威。据称20多人被捕，其中7人死亡。';
const bad={title:'储户示威遭镇压，7人死亡',content:'据某媒体报道，储户在北京示威。警方逮捕多人。\n\n据知情人士透露，受害者家属表示强烈谴责，维权组织要求调查。'};
test('rumour attribution cannot be promoted to fact even by a passing model or a second repost',()=>{
 const errors=policy.sourceClaimErrors({...bad,editorial_review:{grounded:true,source_chain_complete:true}},{source,research:source});
 assert.ok(errors.some(x=>x.includes('标题')));assert.ok(errors.some(x=>x.includes('导语')));
 for(const label of ['知情人士','家属发言','组织回应'])assert.ok(errors.some(x=>x.includes(label)));
 const attributed={title:'网传储户北京示威，伤亡说法暂未证实',content:'网传消息称，储户在北京示威，伤亡及拘捕说法目前暂未获得独立核实。'};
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
 assert.deepEqual(policy.sourceClaimErrors({...article,content:'分析人士指出，部分发动机具有军民两用性质。'},
   {source:'路透社采访的分析人士指出，部分发动机具有军民两用性质。'}),[]);
});
