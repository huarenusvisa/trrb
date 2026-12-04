import admin from './_shared/supabase-admin.js';
import {BIA_FILTER,BIA_FIELDS,readBiaPage,publicBiaArticle} from '../shared/bia-collection.mjs';
export async function handler(event) {
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'};
  const reply=(statusCode,body)=>({statusCode,headers,body:JSON.stringify(body)});
  if(event.httpMethod!=='GET' && event.httpMethod!=='HEAD')return reply(405,{error:'method_not_allowed'});
  const params=event.queryStringParameters||{};
  const page=Number(params.page||1),limit=Number(params.limit||20);
  if(!Number.isInteger(page)||page<1||page>500||!Number.isInteger(limit)||limit<1||limit>50)return reply(400,{error:'invalid_pagination'});
  try {
    const result=await readBiaPage(({offset,limit})=>admin.rest('articles',{query:{select:BIA_FIELDS,status:'eq.published',visibility:'eq.public',or:BIA_FILTER,order:'published_at.desc.nullslast,created_at.desc,id.desc',offset:String(offset),limit:String(limit)}}),{page,limit});
    return reply(200,{articles:result.rows.map(publicBiaArticle),page,limit,has_more:result.has_more});
  } catch(error) {
    console.error('BIA collection read failed',error.message);
    return reply(503,{error:'BIA判例暂时无法读取，请稍后重试'});
  }
}
