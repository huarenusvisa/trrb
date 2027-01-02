import test from 'node:test';
import assert from 'node:assert/strict';
import {readerDetail,readerArticle} from '../netlify/shared/reader-copy.mjs';
const url='https://example.supabase.co/storage/v1/object/public/article-images/press/1.webp';
test('text detail hides image code and duplicate summary without changing web or stored body',()=>{
 const row={summary:'一名网友晒出答复。',content:'唐人日报1月2日讯：一名网友晒出答复。\n\n![网图]('+url+')\n\n第二段。\n\n![资料图](https://example.org/a(1).jpg)',cover_image:url};
 const original=structuredClone(row);
 const result=readerDetail(row);
 assert.equal(result.content,'唐人日报1月2日讯：一名网友晒出答复。\n\n第二段。');
 assert.equal(result.summary,'');
 assert.equal(result.cover_image,url);
 assert.deepEqual(result.inline_images,[url,'https://example.org/a(1).jpg']);
 assert.equal(readerArticle(row).content,original.content);
 assert.deepEqual(original,row);
});
test('plain translations keep normal links, distinct summary and hide storage lines',()=>{
 const row={summary:'本案概要',content:'Paragraph\n\n'+url+'\n\nSee [case](https://example.org)'};
 assert.equal(readerDetail(row).content,'Paragraph\n\nSee [case](https://example.org)');
 assert.equal(readerDetail(row).summary,row.summary);
 assert.equal(readerDetail({content:'唐人日報 1月2日訊：新聞。',summary:'新聞。'}).summary,'');
 assert.deepEqual(readerDetail({title:'标题'}),{title:'标题'});
});
