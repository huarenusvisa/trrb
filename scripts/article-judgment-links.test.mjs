import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../netlify/edge-functions/article-prerender.ts',import.meta.url),'utf8');
const block=source.slice(source.indexOf('function officialJudgmentReference'),source.indexOf('const ARTICLE_SELECT'));
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#039;");
const context={URL,esc};
runInNewContext(stripTypeScriptTypes(block)+';this.render=omitArticleSourceBlocks',context);
const render=context.render;
const official='https://www.justice.gov/eoir/media/1477701/dl?inline=';
assert.equal(render('<p>司法部正式裁决原文：'+official+'</p>'),'<p class="article-judgment-reference"><a href="'+official+'" target="_blank" rel="noopener noreferrer">司法部正式裁决原文</a></p>');
for(const url of [
 'https://www2.ca3.uscourts.gov/opinarch/261326np.pdf',
 'https://www.ca4.uscourts.gov/opinions/251200.U.pdf',
 'https://www.govinfo.gov/content/pkg/USCOURTS-ca2-11_02546/pdf/USCOURTS-ca2-11_02546-0.pdf'
]) assert.match(render('<p>官方判决全文：'+url+'</p>'),/class="article-judgment-reference"/);
for(const url of [
 'https://www.justice.gov.evil.example/eoir/media/1477701/dl',
 'https://evil.example/opinion.pdf',
 'https://www.justice.gov/redirect?url=https://evil.example',
 'https://user:password@www.justice.gov/eoir/media/1477701/dl',
 'https://www.justice.gov:8443/eoir/media/1477701/dl',
 'https://www.justice.gov/eoir/media/1477701/dl?next=https://evil.example'
]) assert.doesNotMatch(render('<p>官方判决全文：'+url+'</p>'),/<a\s/);
assert.equal(render('<p>来源：https://x.com/example/status/123</p>'),'');
assert.equal(render('<p>新闻来源</p><p>1. https://example.org/story</p><p>正文事实继续。</p>'),'<p>正文事实继续。</p>');
assert.equal(render('<figure class="article-document"><img src="image.webp"></figure>'),'<figure class="article-document"><img src="image.webp"></figure>');
assert.equal(render('<p>报名：https://example.org/register</p>'),'<p>报名：https://example.org/register</p>');
assert.equal(render('<p>原文：https://www.justice.gov/eoir/media/1474811/dl?inline=</p>'),'');
console.log('Official judgment links: 15 assertions passed; ordinary source omission, image and service-link rules preserved.');
