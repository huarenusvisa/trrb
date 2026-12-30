import test from 'node:test';
import assert from 'node:assert/strict';
import {readerText,readerArticle,publicCopyViolation} from '../netlify/shared/reader-copy.mjs';
test('source attribution is platform neutral and idempotent',()=>{
 for(const platform of ['小红书','X','微博','抖音','Facebook','Instagram','TikTok','Reddit','YouTube','Threads']){
  const copy=readerText(platform+'用户Busoni贴出的文件');
  assert.equal(copy,'网友贴出的文件');
  assert.equal(readerText(copy),copy);
 }
 assert.equal(readerText('有网友发帖称，情况属实'),'有网友称，情况属实');
 assert.equal(readerText('美国移民局在X平台发布政策快讯'),'美国移民局发布政策快讯');
 assert.equal(readerText('小红书宣布调整规则'),'小红书宣布调整规则');
 assert.equal(publicCopyViolation({body:'并非微信账号被盗'}),false);
 assert.equal(publicCopyViolation({body:'小红书用户Busoni贴出的'}),true);
 const row={source_account:'Busoni',content:'小红书用户Busoni称，联系 a@example.com'};
 assert.deepEqual(readerArticle(row),{content:'网友称，联系 a@example.com'});
 assert.equal(row.source_account,'Busoni');
});
