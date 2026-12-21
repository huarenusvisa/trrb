// A recent public post can report newly disclosed evidence of an earlier
// incident. It never dates the incident, or establishes who reported it first.
import {sourceWithinRollingWindow,xOriginLead} from './rolling-intake.mjs';

const day=86400000;
const calendar=zone=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const china=calendar('Asia/Shanghai'),ny=calendar('America/New_York');
const incident=/(?<![0-9年])(?:(20\d\d)年)?(\d{1,2})月(\d{1,2})[日号]/gu;
const footage=/拍(?:摄|下|到|视频|照|图)|实拍|(?:现场|当事人|目击者|记录仪).{0,12}(?:视频|画面|照片|图片)|(?:照片|视频|画面)(?:中|显示|记录|拍到)/u;
const rehash=/(?:^|\s)RT\s*@|转发|转帖|转贴|转载|搬运|回顾|回放|旧闻|旧照|旧视频|旧画面|旧事|往年|去年|前年|早前|此前|重发|再传|网传|据传|翻拍|拼接|演绎|模拟画面|预告|将于|即将|计划于|明天|后天|疑似旧|往事|数年前|日前的旧|仅供参考|示意图|资料图|时间不详|时间不明|不知何时|未经证实/u;
const firstClaim=/首曝|首发|独家|第一次(?:公开|披露|发布|曝光)|首次(?:被|向外界|在网上|对外)?(?:公开|披露|发布|曝光|报道|流出|传出)|全网首|\b(?:first (?:published|released|reported|revealed|disclosed)|exclusive)\b/i;
function attachment(value){
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&u.hostname==='pbs.twimg.com'&&!u.username&&!u.password&&!u.port&&
   /^\/(?:media|amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb)\/[\w/-]+\.(?:jpe?g|png|webp)$/i.test(u.pathname);
 }catch{return false;}
}
function eventDay(stamp,month,date,year){
 // Choose only among the publication day and the previous two local
 // calendar days. This rejects invalid dates without inventing a clock.
 for(let n=0;n<=2;n++){
  const iso=new Date(Date.parse(stamp)-n*day).toISOString().slice(0,10);
  const [y,m,d]=iso.split('-');
  if((!year||year===y)&&+month===+m&&+date===+d)return iso;
 }
 return null;
}
export function disclosureLead(t,now=Date.now()){
 if(t?.topic!==6||!xOriginLead(t)||!['x-account','x-keyword'].includes(t.discovery)||
    !Array.isArray(t.references)||t.references.length||t.referenced_tweets?.length||
    !Array.isArray(t.img)||!t.img.some(attachment))return null;
 if(typeof t.id!=='string'||!/^\d{17,20}$/.test(t.id)||!/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(t.created_at)||
    !sourceWithinRollingWindow(t.created_at,now))return null;
 const at=Date.parse(t.created_at);
 // X timestamps may be truncated to whole seconds by the API. Do not
 // let a rewritten created_at or a later collection time refresh an old post.
 const posted=Number((BigInt(t.id)>>22n)+1288834974657n);
 if(Math.floor(posted/1000)!==Math.floor(at/1000))return null;
 const quote=t.text.trim();
 if(quote.length<30||rehash.test(quote)||firstClaim.test(quote)||/https?:\/\/(?:www\.)?(?:twitter|x)\.com\/\w+\/status\//i.test(quote))return null;
 const dates=[...quote.matchAll(incident)];
 if(!dates.length||dates[0].index>15||/(?:19\d\d|20\d\d)[-/.]\d{1,2}[-/.]\d{1,2}|19\d\d年|\d+年前|上个月|上月/.test(quote))return null;
 const chinaDate=china.format(at),nyDate=ny.format(at);
 const days=dates.map(([,y,m,d])=>eventDay(chinaDate,m,d,y));
 if(!days[0]||days.some(d=>d!==days[0])||days[0]===chinaDate)return null;
 // The date must be attached to a concrete record, not a posting byline.
 const claim=quote.slice(dates[0].index+dates[0][0].length).split(/[。！？\n]/)[0];
 if(!footage.test(claim)||/(?:发布|转述|披露|曝光|发帖|发文|分享|上传|报道|获悉|通报|称)[^。]{0,24}(?:视频|照片|画面)/.test(claim))return null;
 return {eventDate:days[0],publicationTime:t.created_at,nyDate,chinaDate,source:t.url,quote,user:t.user};
}

// Extract only an explicitly quoted unit price, range or two labeled
// orders. Itemized components (base fee, tips, etc.) are not more orders.
function unitPrices(text){
 const raw=text.normalize('NFKC').replace(/\s/g,'')
  .replace(/\([^()]*?(?:含|其中|红包|基础费|小费|补贴|奖励)[^()]*?\)/g,'')
  .replace(/(?:,|、)?(?:其中(?![一1](?:单|笔))|包含|包括|含有|含基础)[^。；;！？]*?(?=(?:第[二2]|另[一1])(?:单|笔)|[。；;！？]|$)/g,'');
 const first=raw.match(/(?:第[一1]|其中[一1]|首|[一1])(?:单|笔(?:订单)?)[^。；;！？\d]{0,14}(\d+(?:\.\d+)?)元/);
 const second=raw.match(/(?:第[二2]|另[一1])(?:单|笔(?:订单)?)[^。；;！？\d]{0,14}(\d+(?:\.\d+)?)元/);
 if(first&&second)return {type:'pair',values:[+first[1],+second[1]]};
 const two='(?:两|2)(?:个订单|笔(?:订单)?|单)';
 const unit='(?:每一?(?:单|笔(?:订单)?)|单笔(?:订单)?|单价|一单|一笔订单)';
 const left='[^。；;！？\\d]{0,16}';
 const prefix='('+unit+'|'+two+')('+left+')';
 const match=raw.match(new RegExp(prefix+'(\\d+(?:\\.\\d+)?)元?(左右|上下)?(至|到|[-~—–]|和|与|、|,|及)(?:约为?|大约)?(\\d+(?:\\.\\d+)?)元'));
 if(match&&!/合计|总计|共计|一共|总共/.test(match[2])){
  const range=/至|到|[-~—–]/.test(match[5]);
  if(range||/分别|各为|各是/.test(match[2]))return {type:range?'range':'pair',values:[+match[3],+match[6]]};
 }
 const each=raw.match(new RegExp('(?:'+unit+'|'+two+'(?:各自?|均))'+left+'(\\d+(?:\\.\\d+)?)元'));
 return each?{type:'single',values:[+each[1]]}:null;
}
function orderPrices(t){
 if(!/骑手|外卖员|配送员/.test(t.text))return null;
 return unitPrices(t.text);
}
function priceDescription(prices){
 const [a,b]=prices.values;
 if(prices.type==='pair')return '两笔订单分别为'+a+'元和'+b+'元';
 if(prices.type==='range')return '每单约'+a+'元至'+b+'元';
 return '每单约'+a+'元';
}
function priceError(t,d,prose){
 const prices=orderPrices(t);
 if(!prices)return '';
 const draft=unitPrices(d.body);
 const aggregate=/(?:两|2)(?:个订单|笔(?:订单)?|单)(?:收入|报酬|价格|配送费)?(?:共|只|才|仅|为|约|赚|得|到手|收入|\d+(?:\.\d+)?元)(?!分别|各|均|每单)|(?:合计|共计|总计|一共|加起来|合起来|总共|合共|累计|总收入|总价|净收入)[^。！？\n]{0,10}\d+(?:\.\d+)?元|\b(?:combined|total(?:led|ed)?|altogether)\b/i;
 // Two quoted endpoints for exactly two orders can also be written
 // separately. A general range across a larger sample cannot.
 const twoShown=prices.type==='range'&&draft?.type==='pair'&&/(?:两|2)(?:个订单|笔订单|单)/.test(t.text);
 if(!draft||(!twoShown&&draft.type!==prices.type)||prices.values.some((n,i)=>draft.values[i]!==n)||aggregate.test(prose)||aggregate.test(prose.replace(/[ \t]/g,'')))
  return '请按原帖写明'+priceDescription(prices)+'，不能将每单价格写成两单合计或净收入';
 return '';
}
const zh=iso=>{const [y,m,d]=iso.split('-');return y+'年'+Number(m)+'月'+Number(d)+'日';};
export function disclosureInstructions(t,now=Date.now()){
 const info=disclosureLead(t,now);
 if(!info)return '';
 const prices=orderPrices(t);
 return '这条线索可按近期公开的现场影像审核。只在影像确有新信息且未见同一素材重复报道时，才把此次公开作为新闻进展。禁止声称首发、首曝、独家，禁止推断拍摄者身份或补写未见画面。'+
  '导语交代当地'+zh(info.eventDate)+'发生或拍摄的事实，并明确影像于美东时间'+zh(info.nyDate)+'公开（相当于北京时间'+zh(info.chinaDate)+'，换算可省略）。按视频、画面或截图说明归因，不得把公开日当作事发日。'+
  '公开稿件的中英文标题、摘要、正文、图说和标签均不得出现账号、用户名、别名、@、社交平台名、帖文或链接。只有后台审计字段保留来源。'+
  (prices?'正文保留原帖定价口径“'+priceDescription(prices)+'”。基础费、红包等是价格组成，不能拆成额外订单。勿写合计、净收入或推广到全行业。':'')+
  '以下字段仅供内部审核，不得写入公开内容。独立审核确认新披露且导语符合以上条件时，event_kind 填 disclosure，new_development 填 true，freshness_event_date 填本次公开时间 '+info.publicationTime+'，freshness_source_url 填 '+info.source+'，freshness_quote 逐字引用包含事发日期和拍摄事实的完整原句，至少16字。仅为转述、旧影像、观点或无新事实的，不得按披露通过。';
}
function datePattern(iso){
 const [y,m,d]=iso.split('-');
 return '(?<![0-9年])(?:'+y+'年)?0?'+Number(m)+'月0?'+Number(d)+'[日号]';
}
export function disclosureError(t,d,now=Date.now()){
 const info=disclosureLead(t,now);
 if(!info)return '缺少原帖对应的近期跨日影像证据';
 if(typeof d?.body!=='string'||!d.body.trim())return '缺少可核对的新闻正文';
 // Inspect only public copy. Never erase the original identity, URL or
 // timestamps from the input and internal evidence used by the reviewer.
 const prose=[d.title,d.en,d.lead,d.summary,d.body,d.caption,d.image_alt,d.image_caption,d.cover_caption,Array.isArray(d.cover)?d.cover[1]:null,d.tags,d.seo_title,d.seo_description,d.seo_keywords,d.keywords].flat()
  .join('\n').normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'');
 const account=new RegExp('(?:^|[^a-z0-9_])'+info.user+'(?![a-z0-9_])','i');
 const attribution=/@|李老师不是你老师|[账帐]号|用户名|推文|推特|博主|帖文|帖子|原帖|该帖|此帖|据帖|发帖|贴文|原贴|该贴|发贴|网帖|据网友|发文者|发文称|发推|推文称|社交(?:媒体|网站|平台)|微博|公众号|微信|抖音|脸书|油管|小红书|短视频平台|https?:\/\/|\b(?:x|twitter|tiktok|facebook|youtube|instagram|tweet(?:ed)?|social media|social network|original post)\b/i;
 if(account.test(prose)||attribution.test(prose)||attribution.test(prose.replace(/[ \t]+/g,'')))
  return '公开稿件不得展示社交账号、平台或帖文信息，请改用视频、画面或截图说明归因';
 if(firstClaim.test(prose))return '不能据发帖时间断言首次披露或独家报道';
 const lead=String(d?.body||'').trim().split(/\n/)[0].normalize('NFKC').replace(/\s/g,'');
 const eastern='(?:美东|纽约|美国东部)(?:当地)?时间';
 const nyDay=datePattern(info.nyDate),cnDay=datePattern(info.chinaDate),event=datePattern(info.eventDate);
 const postTime=new RegExp(eastern+'[:，,]?'+nyDay+'|'+nyDay+'[(]?'+eastern);
 const publish=/(?:发布|公开|披露|公布|流出|传出|曝光)/;
 const sentences=lead.split(/[。！？]/);
 const posted=sentences.find(s=>postTime.test(s)&&publish.test(s)&&/视频|画面|影像|图片|照片|截图/.test(s));
 if(!posted)return '导语须准确写明现场影像的美东公开日期';
 const beijing=new RegExp('北京时间[:，,]?'+cnDay+'|'+cnDay+'[(]?北京时间');
 const localEvent=new RegExp('(?:当地时间|北京时间|中国时间)[:，,]?'+event+'|'+event+'[(]?(?:当地时间|北京时间|中国时间)');
 const shot=sentences.find(s=>new RegExp(event).test(s)&&footage.test(s)&&(!postTime.test(s)||s.match(incident)?.length>=2));
 if(!shot)return '导语须另写当地事发或拍摄日期及现场事实';
 if(/北京时间/.test(posted)&&!beijing.test(posted)&&!localEvent.test(posted))return '北京时间换算与影像公开日期不符';
 return priceError(t,d,prose);
}
export function disclosureAudit(audit,t,d,now=Date.now()){
 if(audit?.pass!==true||audit.duplicate!==false||audit.inScope!==true||audit.new_development!==true||
    audit.event_kind!=='disclosure'||audit.freshness_event_date!==t?.created_at||audit.freshness_source_url!==t?.url||
    typeof audit.freshness_quote!=='string'||disclosureError(t,d,now))return null;
 const info=disclosureLead(t,now),quote=audit.freshness_quote.trim();
 if(quote.length<16||!info.quote.includes(quote)||!new RegExp(datePattern(info.eventDate)).test(quote)||!footage.test(quote))return null;
 return {...audit,incident_date:info.eventDate,disclosed_at:info.publicationTime,disclosure_account:info.user,disclosure_post_id:t.id,freshness_quote:quote};
}
