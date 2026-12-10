import admin from './_shared/supabase-admin.js';
const reply=(b,s=200)=>Response.json(b,{status:s,headers:{'Cache-Control':'private, no-store'}});
export default async function(req,ctx){
 try{
  const url=new URL(req.url);
  if(req.method==='GET'){
   await admin.authenticateStaff({headers:{authorization:req.headers.get('authorization')}},['owner','admin']);
   const d1=url.searchParams.get('from'),d2=url.searchParams.get('to');
   if(![d1,d2].every(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d)))||d1>d2||Date.parse(d2)-Date.parse(d1)>179*86400000)return reply({},400);
   return reply(await admin.rest('rpc/trrb_audience',{method:'POST',body:{d1,d2}}));
  }
  if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site')return reply({},403);
  const ua=req.headers.get('user-agent')||'';
  if(!ua||/bot|crawler|spider|headless|preview/i.test(ua))return reply({},400);
  const raw=await req.text();
  if(raw.length>4000)return reply({},413);
  const x=JSON.parse(raw),geo=ctx.geo||{};
  if(![x.id,x.visitor].every(t=>typeof t==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(t)))return reply({},400);
  const {id,visitor}=x;
  if(!x.progress || x.path !== undefined){
   if(typeof x.path!=='string'||!/^\/(?!\/)/.test(x.path)||/[?#\\]/.test(x.path))return reply({},400);
   const path=x.path.slice(0,500);
   const channel=['微信','Google','Bing','X','Facebook','直接或未知','站内','其他外部'].includes(x.channel)?x.channel:'直接或未知';
   const os=/iPhone|iPad|iPod/i.test(ua)?'iOS':/Android/i.test(ua)?'Android':/Windows/i.test(ua)?'电脑 · Windows':/Macintosh/i.test(ua)?'电脑 · macOS':'其他';
   const country=geo.country?.code||'未知',region=geo.subdivision?.name||geo.subdivision?.code;
   await admin.rest('trrb_reads',{method:'POST',prefer:'resolution=ignore-duplicates',body:{id,visitor,path,headline:admin.safeText(x.headline,180)||null,section:admin.safeText(x.section,50)||'其他',channel,device:os,country,region:region?country+' · '+region:'未知',city:geo.city?[country,region,geo.city].filter(Boolean).join(' · '):'未知'}});
  }
  if(x.progress){
   await admin.rest('trrb_reads',{method:'PATCH',query:{id:'eq.'+id,visitor:'eq.'+visitor,seconds:'lte.'+Math.min(14400,Math.max(0,x.seconds|0))},body:{seconds:Math.min(14400,Math.max(0,x.seconds|0)),...(x.finished===true?{finished:true}:{})}});
  }
  return reply({ok:true});
 }catch(e){return reply({},e.statusCode===401?401:e.statusCode===403?403:e instanceof SyntaxError?400:500)}
}
