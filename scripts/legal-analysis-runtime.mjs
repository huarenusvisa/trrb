import {createHash} from 'node:crypto';
export const LEGAL_MODEL=process.env.OPENAI_LEGAL_MODEL||'gpt-6-luna';
export const normalizedText=value=>String(value||'').normalize('NFKC').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\s+/g,' ').trim();
export function responseOptions(model=LEGAL_MODEL){return /^gpt-[56]/.test(model)?{reasoning:{effort:'none'}}:{}}
export function verifyEvidence(analysis,source){
 const quotes=analysis.evidenceQuotes;
 if(!Array.isArray(quotes)||quotes.length<2)throw Error('Two official-text evidence excerpts are required');
 const text=normalizedText(source);
 for(const quote of quotes)if(normalizedText(quote).length<20||!text.includes(normalizedText(quote)))throw Error('Evidence excerpt is absent from the bound official text');
 for(const field of ['chineseTitle','summary','legalIssue','holdingOrRule','impact','sourceGrounding'])if(!String(analysis[field]||'').trim())throw Error(`Missing legal analysis field: ${field}`);
 return {sourceTextSha256:createHash('sha256').update(source).digest('hex'),sourceChars:source.length};
}
export async function boundedMap(items,limit,worker){
 let next=0;await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{for(;;){const index=next++;if(index>=items.length)return;await worker(items[index],index)}}));
}
