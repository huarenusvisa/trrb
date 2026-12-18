import {createHash} from 'node:crypto';
export const LEGAL_MODEL=process.env.OPENAI_LEGAL_MODEL||'gpt-6.2-sol';
export const normalizedText=value=>String(value||'').normalize('NFKC').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\s+/g,' ').trim();
export function responseOptions(model=LEGAL_MODEL){return /^gpt-[56]/.test(model)?{reasoning:{effort:/^gpt-6\.[23]-/.test(model)?'low':'none'}}:{}}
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

export function sourceSegments(source){
 const words=String(source).split(/\s+/).filter(Boolean),segments=[];let current='';
 for(const word of words){if(current.length+word.length>160&&current){segments.push(current);current=''}current+=(current?' ':'')+word}if(current){if(current.length<20&&segments.length)segments[segments.length-1]+=' '+current;else segments.push(current)}return segments;
}
export function bindEvidence(analysis,source){
 const segments=sourceSegments(source),ids=analysis.evidenceIds;
 if(!Array.isArray(ids)||new Set(ids).size<2||ids.some(i=>!Number.isInteger(i)||i<0||i>=segments.length))throw Error('Evidence segment IDs must identify two real official-text segments');
 const bound={...analysis,evidenceQuotes:ids.map(i=>segments[i])};verifyEvidence(bound,source);return bound;
}

export function officialGrounding(){return '依据本页所列法院或政府官方原文进行中文整理。裁判结果、程序范围及先例性质以该官方原文为准。'}
