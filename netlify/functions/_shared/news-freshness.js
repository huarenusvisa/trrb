// A current repost and a boolean verdict are not evidence of a new event.
const WINDOW_MS = 24 * 3600000;
const FRESHNESS_SCHEMA = {
  freshness_event_date: {type:'string'},
  freshness_source_url: {type:'string'},
  freshness_quote: {type:'string'}
};
const FRESHNESS_INSTRUCTIONS = '时效硬要求：只报道最近24小时发生的事件或实质新进展。栏目条数不够时不得改用更早通报、周末旧案或已结束的事件凑数。freshness_event_date填写原材料明确支持的事件/实质进展ISO时间（含时区），仅知日期可写YYYY-MM-DD但不得补造时刻。报道今天已发布的公告、决定或回应时，以该公告、决定或回应的真实发布日期为新闻进展日期，另列其中未来活动的计划日期，不得把尚未举行的听证、活动或生效日当作已经发生的新闻日期。freshness_source_url必须是输入原帖或检索引文URL；freshness_quote选择最短且完整、逐字摘录的支持新事实及日期的片段，不得改写、换日期、增删词语或编造。没有可核对日期填空并判时效不通过。新帖、转述、评论、上传时间不刷新旧事件；旧案仅报道这24小时内有证据的新裁决/获释等实质变化。';
const normalized = value => String(value || '').normalize('NFKC').replace(/\s+/g,' ').trim();
function freshEventTime(value, now=Date.now()) {
  if(!/^\d{4}-\d{2}-\d{2}(?:$|T.*(?:Z|[+-]\d{2}:\d{2})$)/.test(String(value || '')))return false;
  const calendar=Date.parse(String(value).slice(0,10)+'T00:00:00Z');
  if(!Number.isFinite(calendar) || new Date(calendar).toISOString().slice(0,10)!==String(value).slice(0,10))return false;
  const at=Date.parse(value);
  return Number.isFinite(at) && at<=now && now-at<=WINDOW_MS;
}
function sourceKey(value){try{const u=new URL(value);if(u.protocol!=='https:')return null;const id=/^(?:www\.)?(?:x\.com|twitter\.com)$/.test(u.hostname)&&u.pathname.match(/\/status\/(\d+)$/)?.[1];return id?`x:${id}`:u.href;}catch{return null;}}
function reviewFreshness(review, {research, sources=[], now=Date.now()}={}) {
  if(!freshEventTime(review?.freshness_event_date,now))return false;
  const url=review.freshness_source_url,quote=normalized(review.freshness_quote);
  if(quote.length<16 || !sourceKey(url))return false;
  const originals=sources.filter(s=>sourceKey(s.x_url||s.url)===sourceKey(url));
  const cited=research?.web_search_completed===true && research.sources?.some(s=>s.url===url && s.tool_cited===true && s.kind==='web_evidence');
  if(!originals.length && !cited)return false;
  const inOriginal=originals.some(s=>normalized(s.source_text||s.text).includes(quote));
  if(!inOriginal && !(cited && normalized(research.text).includes(quote)))return false;
  // A date embedded in a primary URL is a useful contradiction signal. Older
  // background pages cannot alone prove a new event; use the new order/source.
  let decoded;try{decoded=decodeURIComponent(url);}catch{return false;}
  const pathDate=decoded.match(/(?:\/|_)(20\d{2})[\/-](\d{2})[\/-](\d{2})(?:\/|_|\b)/);
  if(pathDate && `${pathDate[1]}-${pathDate[2]}-${pathDate[3]}`!==String(review.freshness_event_date).slice(0,10) && !freshEventTime(`${pathDate[1]}-${pathDate[2]}-${pathDate[3]}`,now))return false;
  const day=String(review.freshness_event_date).slice(0,10),[year,month,date]=day.split('-');
  const english=new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
  const usByline=new RegExp('(?:^|[^\\d])0?'+Number(month)+'/0?'+Number(date)+'/(?:'+year+'|'+year.slice(2)+')\\s+\\d{1,2}:\\d{2}\\s*(?:AM|PM)\\s+(?:ET|EST|EDT)\\b','i').test(quote);
  const dated=quote.includes(day)||quote.includes(`${year}年${Number(month)}月${Number(date)}日`)||quote.includes(english)||usByline;
  const shortEnglish=new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  // Chinese eyewitness posts commonly give month/day only. Resolve the year
  // only against a recent original post; a new repost never supplies its date.
  const withoutFullDates=quote.replace(/20\d{2}年\d{1,2}月\d{1,2}日/g,'');
  const shortChinese=inOriginal && originals.some(s=>freshEventTime(s.source_created_at||s.date,now))
    && new RegExp(`(?:^|[^\\d])${Number(month)}月${Number(date)}日`).test(withoutFullDates);
  const relative=inOriginal && /\btoday\b|今天|今日/i.test(quote) && originals.some(s=>freshEventTime(s.source_created_at||s.date,now) && String(s.source_created_at||s.date).slice(0,10)===day);
  return dated || quote.includes(shortEnglish) || shortChinese || relative;
}
module.exports={WINDOW_MS,FRESHNESS_SCHEMA,FRESHNESS_INSTRUCTIONS,freshEventTime,reviewFreshness};
