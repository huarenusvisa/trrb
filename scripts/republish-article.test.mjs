import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import service from '../netlify/functions/_shared/republish-article.js';

const id = '12345678-1234-1234-1234-123456789abc';
const categoryId = '22345678-1234-1234-1234-123456789abc';
const actor = { user:{id:'32345678-1234-1234-1234-123456789abc'}, admin:{role:'editor'} };
const now = '2026-11-17T21:49:24Z';
const source = 'https://example.com/original';
const input = {article_id:id,category_id:categoryId,expected_updated_at:now,
  title:'编辑修改后的标题',content:'这是一段由编辑明确确认发布的内容。'.repeat(60),cover_image:'',tags:'测试'};
const deps = {validateExternalCover: x => x, assertNoPublishedDuplicate:async()=>{}};

function fixture({conflict = false} = {}) {
  const writes = [];
  const rest = async (table, request) => {
    if (request.method === 'PATCH') {
      writes.push({table,...request});
      return conflict ? [] : [{id, status:'published', visibility:'public'}];
    }
    return table === 'categories' ? [{id:categoryId,name:'美国时政'}] : [{
      id, title:'旧标题', category_id:categoryId, category_name:'美国时政', updated_at:now, published_at:now,
      status:'published', automation_source:'china-hot-li-teacher-v2', source_url:source,
      metadata:{collector:'china-hot-li-teacher-v2',automatic_review_pending:true,publication_blocked_until_edited:true,manual_review_required:true,review_status:'auto_review_pending',publisher_authorized_release:{content_sha256:'old'}}
    }];
  };
  return {rest,writes};
}

test('authorized edit publishes the same article without a cover and replaces stale authorization',async()=>{
  const {rest,writes} = fixture();
  const result = await service.republishArticle({...input, source_url:'https://example.com/forged', metadata:{forged:true}},actor,rest,deps);
  assert.equal(result.id,id);
  assert.equal(writes.length,2);
  const {query,body} = writes[0];
  assert.equal(query.id,'eq.'+id);
  assert.equal(query.updated_at,'eq.'+now);
  assert.equal(body.published_at,now);
  assert.match(body.summary,/^这是一段由编辑明确确认发布的内容。/);
  assert.equal(body.seo_description,body.summary);
  assert.equal(body.metadata.collector,'china-hot-li-teacher-v2');
  assert.equal(body.metadata.homepage_focus_override,'exclude');
  assert.equal(body.metadata.publisher_authorized_release.approved_by,actor.user.id);
  assert.equal(body.metadata.publisher_authorized_release.source_url,source);
  assert.equal(body.metadata.publisher_authorized_release.content_sha256,createHash('sha256').update(input.title+'\n'+input.content).digest('hex'));
  assert.equal(body.metadata.forged,undefined);
});

test('non-editor, stale revision, and incomplete revision cannot write',async()=>{
  const {rest,writes} = fixture();
  await assert.rejects(service.republishArticle(input,{...actor,admin:{role:'reader'}},rest,deps),{statusCode:403});
  await assert.rejects(service.republishArticle({...input,expected_updated_at:'old'},actor,rest,deps),{statusCode:409});
  await assert.rejects(service.republishArticle({...input,content:'待补写'},actor,rest,deps),{statusCode:422});
  assert.equal(writes.length,0);
});

test('a concurrent update does not return a successful publication receipt',async()=>{
  const {rest} = fixture({conflict:true});
  await assert.rejects(service.republishArticle(input,actor,rest,deps),{statusCode:409});
});


test('body language defects fail before a correction writes to the article',async()=>{
 for(const content of ['五十三和三十一共用一个分母','二〇二三至二〇二四学年，美国高校招收国际学生。','收入中位数以上仍有大批家庭处在贫困线附近']){
  const {rest,writes}=fixture();
  await assert.rejects(()=>service.republishArticle({...input,content},actor,rest,deps),error=>error.statusCode===400);
  assert.equal(writes.length,0);
 }
});


test('explicit CMS publication clears the superseded hold and reconciles only linked active candidates', async()=>{
 const {rest,writes}=fixture();
 await service.republishArticle(input,actor,rest,deps);
 const article=writes.find(x=>x.table==='articles').body;
 assert.equal(article.review_status,'publisher_authorized_release');
 for(const flag of ['automatic_review_pending','publication_blocked_until_edited','manual_review_required']) assert.equal(article.metadata[flag],false);
 assert.equal(article.metadata.reviewed_content_sha256,article.metadata.publisher_authorized_release.content_sha256);
 const candidate=writes.find(x=>x.table==='news_candidates');
 assert.equal(candidate.query.article_id,'eq.'+id);
 assert.equal(candidate.query.pipeline,'eq.china-hot-li-teacher-v2');
 assert.equal(candidate.query.decision,'in.(processing,review_required,failed)');
 assert.equal(candidate.body.decision,'published');
});

test('captions cannot satisfy the China news body length gate',async()=>{
 const {rest,writes}=fixture();
 await assert.rejects(()=>service.republishArticle({...input,content:'图：'+'说明'.repeat(500)+'\n\n'+'正文'.repeat(30)},actor,rest,deps),{statusCode:422});
 assert.equal(writes.length,0);
});

test('queue reconciliation failure preserves a truthful successful article receipt',async()=>{
 const {rest}=fixture();
 const broken=async(table,request)=>{if(table==='news_candidates')throw Object.assign(new Error('unavailable'),{statusCode:503});return rest(table,request);};
 const result=await service.republishArticle(input,actor,broken,deps);
 assert.equal(result.id,id);
 assert.equal(result.status,'published');
 assert.equal(result.candidate_reconciliation_pending,true);
});
