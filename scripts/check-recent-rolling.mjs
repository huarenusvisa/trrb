import {inspectArticlePage} from './rolling-seo.mjs';
const url=new URL('/rest/v1/articles',process.env.SUPABASE_URL);
url.search=new URLSearchParams({select:'publication_path,title,content,published_at',status:'eq.published',visibility:'eq.public',hidden_at:'is.null',publication_path:'like.*/rolling-*',published_at:'lte.'+new Date().toISOString(),order:'published_at.desc',limit:'6'});
if(process.env.CHECK_CHINA_HEADLINES==='1'){
 url.searchParams.set('category_name','eq.中国热门头条');
 url.searchParams.set('limit','10');
 url.searchParams.set('archived_at','is.null');
}
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:'Bearer '+key}});
if(!response.ok)throw Error('Public article query failed '+response.status);
const rows=await response.json();
if(!rows.length)throw Error('No public rolling articles');
for(const row of rows){
 const page='https://trrb.net'+row.publication_path;
 const check=await inspectArticlePage(page,row.title,fetch,row.content,row.published_at);
 console.log('rolling-public-check',page,JSON.stringify(check));
 if(!check.live)process.exitCode=1;
}
