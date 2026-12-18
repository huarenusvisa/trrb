export function retainCourtOpinions(recent,previous){
 const seen=new Set();return [...recent.slice(0,50),...previous].filter(d=>{if(!d.url||seen.has(d.url))return false;seen.add(d.url);return true});
}

export function ca8OpinionUrls(text){
 const decoded=String(text||'').replace(/&amp;/gi,'&').replace(/\\\//g,'/');
 return [...decoded.matchAll(/(?:https?:\/\/ecf\.ca8\.uscourts\.gov)?\/opndir\/\d{2}\/\d{2}\/\d{6,7}[PUN]\.pdf/gi)].map(m=>({url:new URL(m[0],'https://ecf.ca8.uscourts.gov').toString(),text:m[0].split('/').pop()}));
}
