import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preferredPublicationSource,makeAttributionExplicit} from './news-attributed-report-policy.mjs';
import writing from '../netlify/functions/_shared/news-writing-standard.js';
const research={web_search_completed:true,sources:[{url:'https://example.org/report.pdf',kind:'web_evidence',tool_cited:true}]};
function article(name,title='网友回忆做家教的经历'){
 return {title,content:'一名网友讲述了家教经历。',editorial_depth:'standard',editorial_review:{attributed_source:true,source_chain_complete:true,primary_source_url:research.sources[0].url,primary_source_name:name,primary_source_supports_core:true}};
}
test('a dated background document cannot be promoted to the current event source',()=>{
 for(const name of ['CIDEG 决策参考（总第35期）','亳州市谯城区住房和城乡建设局2024年工作报告']){
  assert.equal(preferredPublicationSource(article(name),research),null);
 }
});
test('the report itself may remain the subject without acquiring an invented media lead',()=>{
 const draft=article('地方政府工作报告','地方政府公布工作报告，介绍年度建设安排');
 assert.ok(preferredPublicationSource(draft,research));
 makeAttributionExplicit(draft,'原帖账号',research);
 assert.equal(draft.content,'一名网友讲述了家教经历。');
});
test('confirmed media metadata does not mechanically rewrite a natural lead',()=>{
 const draft=article('BBC');
 makeAttributionExplicit(draft,'原帖账号',research);
 assert.equal(draft.content,'一名网友讲述了家教经历。');
});
test('both observed document-as-media failures are rejected; ordinary attributed posts stay valid',()=>{
 for(const text of ['据CIDEG 决策参考（总第35期）报道，近日一名家教发文。','据亳州市谯城区住房和城乡建设局2024年工作报告报道，2026年12月6日某车库被曝光。']){
  assert.ok(writing.readerLeadErrors(text).some(x=>x.includes('文件不是报道')));
 }
 assert.deepEqual(writing.readerLeadErrors('一名网友回忆家教经历，并在帖文中谈到求职压力。'),[]);
});
