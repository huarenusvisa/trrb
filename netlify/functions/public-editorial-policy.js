const standard=require('./_shared/news-writing-standard');

// Read-only deployment probe. Uses the very same gate as the admin publisher
// and automated editors; it cannot generate, save, or publish an article.
exports.handler=async event=>{
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Editorial-Standard':standard.VERSION};
 if(event.httpMethod!=='GET')return {statusCode:405,headers,body:JSON.stringify({error:'Method not allowed'})};
 const title=String(event.queryStringParameters?.title||'').slice(0,256);
 const errors=standard.titleStyleErrors(title);
 return {statusCode:200,headers,body:JSON.stringify({version:standard.VERSION,valid:errors.length===0,errors})};
};
