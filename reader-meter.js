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
  post({path,channel,headline:body?(document.querySelector('#article-root h1,h1')?.textContent||document.title).trim().slice(0,180):null,section:document.querySelector('#article-root .article-header .tag,.article-category')?.textContent.trim()||path.split('/')[1]});
  if(!body)return;
  let seconds=0,finished=false;
  const save=()=>post({progress:true,seconds,finished});
  setInterval(()=>{if(!document.hidden&&seconds<14400){seconds++;const r=body.getBoundingClientRect();if(seconds>=10&&r.height>0&&r.bottom<=innerHeight+r.height*.1)finished=true;if(seconds%60===0)save()}},1000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  addEventListener('pagehide',save);
 }
 start();
})();
