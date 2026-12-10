(()=>{
 if(!/^(www\.)?trrb\.net$/.test(location.hostname)||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.__readerMeter)return;
 window.__readerMeter=true;
 const id=crypto.randomUUID();let visitor=crypto.randomUUID();
 try{visitor=localStorage.getItem('trrb-reader-v1')||visitor;localStorage.setItem('trrb-reader-v1',visitor)}catch{}
 const post=data=>fetch('/.netlify/functions/reader-report',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id,visitor,...data})}).catch(()=>{});
 let tries=0;
 function start(){
  const body=document.querySelector('.article-body');
  if(document.querySelector('#article-root')&&!body){if(++tries<60)setTimeout(start,500);return}
  if(document.hidden){document.addEventListener('visibilitychange',start,{once:true});return}
  const ref=document.referrer?new URL(document.referrer).hostname:'';
  const channel=ref===location.hostname?'站内':/micromessenger/i.test(navigator.userAgent)?'微信':/(^|\.)google\./.test(ref)?'Google':/(^|\.)bing.com$/.test(ref)?'Bing':/(^|\.)(x.com|twitter.com|t.co)$/.test(ref)?'X':/(^|\.)facebook.com$/.test(ref)?'Facebook':ref?'其他外部':'直接或未知';
  const path=new URL(document.querySelector('link[rel=canonical]')?.href||location.href).pathname;
  const visit={path,channel,headline:body?(document.querySelector('#article-root h1,h1')?.textContent||document.title).trim().slice(0,180):null,section:document.querySelector('#article-root .article-header .tag,.article-category')?.textContent.trim()||path.split('/')[1]};
  post(visit);
  if(!body)return;
  let visibleSince=performance.now(),visibleMs=0,finished=false,lastSent=0;
  function checkpoint(leaving=false){
   const now=performance.now();
   if(visibleSince!==null)visibleMs+=Math.max(0,now-visibleSince);
   visibleSince=leaving||document.hidden?null:now;
   const seconds=Math.min(14400,Math.floor(visibleMs/1000));
   if(seconds>=10&&!finished){
    const rect=body.getBoundingClientRect();
    finished=rect.height>0&&rect.bottom<=innerHeight+rect.height*.1;
   }
   if(!seconds)return;
   if(!leaving&&(seconds===lastSent||lastSent>0&&seconds-lastSent<(lastSent<5?4:lastSent<15?10:30)))return;
   lastSent=seconds;
   const record={...visit,progress:true,seconds,finished};
   if(leaving&&navigator.sendBeacon){
    const payload=new Blob([JSON.stringify({id,visitor,...record})],{type:'application/json'});
    if(navigator.sendBeacon('/.netlify/functions/reader-report',payload))return;
   }
   post(record);
  }
  setInterval(()=>{if(!document.hidden)checkpoint()},1000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint(true);else if(visibleSince===null)visibleSince=performance.now()});
  addEventListener('pagehide',()=>checkpoint(true));
  addEventListener('pageshow',()=>{if(!document.hidden&&visibleSince===null)visibleSince=performance.now()});
 }
 start();
})();
