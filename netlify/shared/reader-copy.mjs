// Reader-facing copy only. Never write this projection back to evidence or CMS records.
const account='(?:小红书|小紅書|RedNote|Xiaohongshu|快手|微信|知乎|豆瓣|哔哩哔哩|Facebook|Instagram|Threads|TikTok|YouTube|Reddit|Telegram|微博|抖音|推特|Twitter|脸书|社交平台|社交媒体|[XＸ]|[XxＸ]|[Tt]witter|推特|社交媒体|社交平台|社交網站|社媒|短视频|抖音|微博|脸书|臉書)(?:上的?|平台)?[ \\t]*(?:个人|认证)?(?:[账帐帳賬][号號]|用户|用戶|博主)';
const byline=new RegExp(account+'[ \\t]*(?:[“「『"‘][^”」』"’<>\\n]{1,55}[”」』"’]|[@＠]?[A-Za-z_][A-Za-z_0-9.\\x27’-]{0,45}(?: [A-Za-z_][A-Za-z_0-9.\\x27’-]{0,30}){0,5}|[\\p{Script=Han}]{2,16}?(?=(?:于|在|此前|当天|今日|近日|曾|贴出|晒出|写道|所附|转发|发布|发文|发帖|表示|说|指出|透露|称|报道|披露|转述|提供|分享|上传|记录|评论|曝光)))','giu');
const handle=/(?<![A-Za-z0-9._+\-])[@＠][A-Za-z0-9_]{1,30}(?![A-Za-z0-9_])/g;
const li=/(?:转发|投稿)?(?:账号|帐号|帳號|用户)?[“「"‘]?(?:李老师不是你老师|李老師不是你老師|whyyoutouzhele)[”」"’]?(?:账号|帐号)?/gi;
const xLink=/(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,30}(?:\/status\/\d+)?(?:\?[-A-Za-z0-9_=&%]+)?/gi;
const caption=/[；;，,]?\s*(?:原帖(?:所附)?配图(?:或视频画面)?[，, ]*)?(?:图片来源|图源|来源|截图来源|配图来源|资料来源|视频来源|转自)[：: \t]*[@＠][a-zA-Z_0-9]{1,30}/g;
const textKeys=['title','en','summary','excerpt','body','content','publication_html','author','seo_title','seo_description','seo_keywords','image_alt','image_caption','cover_caption','caption','description','headline','lead','title_en','summary_en','content_en','text','body_html','tags','keywords'];
function direct(s){return s.replace(/有(?:网友|用户)发帖称/g,'有网友称').replace(/据帖文称/g,'据网友称').replace(/(?:有帖文|推文|网传消息)称/g,'有网友称');}
const sign=/(?:小红书|小紅書|RedNote|Xiaohongshu|快手|微信|知乎|豆瓣|哔哩哔哩|Facebook|Instagram|Threads|TikTok|YouTube|Reddit|Telegram|微博|抖音|推特|Twitter|脸书|社交平台|社交媒体|[XＸ])(?:上的?|平台)?(?:用户|用戶|博主|账号|帐号|发文|发帖|发布|分享|表示|称)|[@＠]|\b(?:twitter|x)\.com\/|李老师不是你老师|李老師不是你老師|whyyoutouzhele|账号|帐号|帳號|賬號|原帖|该帖|据帖|帖文|推特|推文|发帖|[XＸ]平台|[XＸ]用户|社交(?:平台|媒体)|微博用户|抖音用户|发布者称|(?:x|twitter) (?:account|user)|据博主|据用户/i;
function prose(s){
 return s.replace(caption,'').replace(/在(?:小红书|小紅書|RedNote|Xiaohongshu|快手|微信|知乎|豆瓣|哔哩哔哩|Facebook|Instagram|Threads|TikTok|YouTube|Reddit|Telegram|微博|抖音|推特|Twitter|脸书|社交平台|社交媒体|[XＸ])(?:平台)?上?(?=发文|发帖|发布|表示|分享|称)/gi,'').replace(/(?:本次线索|最新线索|讨论原帖|原帖链接|原帖|来源|原文链接)[：: \t]*(?=https?:\/\/(?:www\.)?(?:x|twitter)\.com\/)/gi,'')
  .replace(xLink,'').replace(/(?:通过|在|经由)(?:其|自己的)?(?:官方)?(?:推特|Twitter|X|社交媒体|社交平台)(?:平台)?[账帐帳][号號]上?(?=发布|发文|回顾|宣布|表示|公开|正式|回应|指出|披露|证实|通报|分享|称)/gi,'')
  .replace(/官方(?:推特|Twitter|X|社交媒体|社交平台)(?:平台)?[账帐帳][号號](?=发布|声明|发文|宣布|表示|公开|回应|指出|披露|通报|称|\d)/gi,'官方')
  .replace(/向(?:X|社交平台|社交媒体)账号[“「"‘][^”」"’<>\n]{1,32}[”」"’]投稿/g,'投稿')
  .replace(/图片来自(?:李老师不是你老师|[Xx]账号[“「][^”」\n]{1,32}[”」])转发的声明/g,'图为相关声明')
  .replace(/(?:[XＸ]|推特|微博|Twitter|社交平台|社交媒体)(?:平台)?(?:[账帐帳][号號]|用户)(?=号召|称|发布|转发|透露|表示|披露|声称)/gi,'发布者')
  .replace(/(?:据|根据|来自|由)(?:[账帐帳][号號]|博主|推主|用户)[“「'"][^”」'"\n<>]{1,40}[”」'"](?=的|称|发布|转发|表示|提供|披露|说|透露|发文|分享)/g,part=>part.slice(0,/^(?:根据|来自)/.test(part)?2:1)+'发布者')
  .replace(/(?:[Xx]|[Tt]witter) (?:account|user) (?:[“"][^”"\n]{1,45}[”"]|@?[\w_]{1,30})/g,'a contributor')
  .replace(byline,'网友').replace(li,'发布者')
  .replace(/([（(])\s*[@＠][A-Za-z0-9_]{1,30}\s*[)）]/g,'')
  .replace(/(?:账号|帐号|帳號|推特|X平台|社交平台|用户|网友|博主|推主|发布者)\s*[@＠][\w]{1,30}/g,'发布者')
  .replace(handle,'发布者')
  .replace(/(?:据|根据)(?:该帖|原帖|帖文|推文)(?:介绍|内容|信息|描述|所述|说明|显示)?/g,'据公开材料')
  .replace(/(?:X|推特|社交平台|社交媒体)账号发布者|该账号(?=转发|发布|把|分享|称)|发帖人|发帖者|原帖作者|发布者发布者/g,'发布者')
  .replace(/(?:该帖|原帖)所附/g,'').replace(/原帖配图(?:或视频画面)?/g,'相关影像')
  .replace(/原帖|该帖/g,'相关材料').replace(/(?:详细|更多)?来源[：:]?\s*发布者(?=\s*$)/g,'')
  .replace(/发布者发布了/g,'有人公开了').replace(/发布者发布(?=一|了|相关|视频|现场|的)/g,'发布者公开').replace(/发布者(?=称|表示|说|贴出|晒出|分享|发文|透露|公开|指出|，|的)/g,'网友').replace(/网友发帖称/g,'网友称');
}
export function readerText(value){
 if(typeof value!=='string')return value;
 const opened=direct(value);
 if(!sign.test(opened))return opened;
 // Match only text nodes. Do not edit other links, photo paths, titles inside
 // URLs in HTML attributes, e-mail addresses, or quoted markup with a text regex.
 if(!value.includes('<'))return prose(opened);
 const html=value.replace(/<a\b[^>]*\bhref=["']https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^"']*["'][^>]*>([^<]*)<\/a>/gi,(_,label)=>/^(?:@|https?:|原帖|来源)/.test(label.trim())?'':prose(label));
 return html.split(/(<[^>]*>)/g).map((s,i)=>i%2?s.replace(/(\s(?:alt|title|aria-label)=)(["'])(.*?)\2/gi,(_,key,q,t)=>key+q+prose(t)+q):prose(s)).join('');
}
export function readerArticle(row){
 if(!row||typeof row!=='object'||Array.isArray(row))return row;
 const out={...row};
 for(const k of textKeys){
  if(typeof out[k]==='string')out[k]=readerText(out[k]);
  else if(Array.isArray(out[k]))out[k]=out[k].map(readerText);
 }
 for(const key of Object.keys(out))if(/^(?:source_(?:account|name|url|platform|post_id|created_at|links|level)|source(?:Url|Name|Account|Platform)|supporting_sources|raw_payload|ai_payload|external_id)$/.test(key))delete out[key];
 if(out.metadata&&typeof out.metadata==='object'){
  const m={...out.metadata};
  for(const key of Object.keys(m))if(/source|evidence|input_urls|research|disclosure_account|disclosure_post_id|review_note|backup|original_text|tweet/i.test(key))delete m[key];
  out.metadata=m;
 }
 return out;
}
export function publicCopyViolation(d,t){
 const s=textKeys.flatMap(k=>d?.[k]??[]).join('\n').normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'');
 if(/(?<![a-z0-9._+\-])@[a-z0-9_]+|李老师不是你老师|李老師不是你老師|whyyoutouzhele|(?:twitter|x)\.com\/|(?:推特|Twitter|社交平台|社交媒体|[XＸ])(?:平台)?(?:用户|帳號|帐号|账号)|原帖|据该帖|发帖者|据帖文|推文称|来源\s*[:：]/i.test(s))return true;
 if(/(?:小红书|小紅書|RedNote|Xiaohongshu|快手|微信|知乎|豆瓣|哔哩哔哩|Facebook|Instagram|Threads|TikTok|YouTube|Reddit|Telegram|微博|抖音|推特|Twitter|脸书|社交平台|社交媒体|[XＸ])(?:平台)?(?:用户|博主|账号)(?:[“「][^”」\n]{1,50}[”」]|[@＠]?[A-Za-z0-9_.-]{1,48})(?=称|发文|表示|晒出|贴出|透露|分享)/i.test(s))return true;
 const name=String(t?.user||'').replace(/^@/,'');
 return /^[a-z0-9_]{4,20}$/i.test(name)&&! /^(?:reuters|whitehouse|politico|propublica|newsweek|bloomberg|axios)$/i.test(name)&&new RegExp('(?:^|[^a-z0-9_])'+name+'(?![a-z0-9_])','i').test(s);
}

// Native text views cannot render Markdown. Keep the rich body on the web
// and in storage. Return image addresses separately from the reading text.
export function readerDetail(row){
 const out=readerArticle(row);
 if(!out||typeof out.content!=='string')return out;
 const images=new Set();
 function plain(text){
  return text.replace(/!\[[^\]\r\n]{0,1024}\]\([ \t]*(https?:\/\/(?:[^()\s<>]|\([^()\s<>]*\))+)(?:[ \t]+"[^"\n]*")?[ \t]*\)/gi,
   (_,src)=>{images.add(src);return '';})
   .replace(/^[ \t]*https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/article-images\/[^\s]+[ \t]*$/gim,
   src=>{images.add(src.trim());return '';})
   .replace(/\r?\n(?:[ \t]*\r?\n){2,}/g,'\n\n').trim();
 }
 out.content=plain(out.content);
 if(typeof out.summary==='string'){
  out.summary=plain(out.summary);
  const compact=s=>s.replace(/[\s\u200b\ufeff]+/g,'').replace(/^唐人日[报報](?:\d{4}年)?\d{1,2}月\d{1,2}日[讯訊][：:]/,'');
  const lead=compact(out.summary).replace(/(?:…+|\.{3})$/,'');
  if(lead&&compact(out.content).startsWith(lead))out.summary='';
 }
 if(images.size)out.inline_images=[...images];
 return out;
}
