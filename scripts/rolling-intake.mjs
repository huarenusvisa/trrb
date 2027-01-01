import {policy,precedent} from './rolling-followup.mjs';
// No network or model calls here. Publication still requires the independent
// date, evidence, image and editorial checks in rolling-news.
// Quotas are New York calendar-day totals. A post may be discovered across
// midnight inside 24 hours, but an older notice, weekend roundup or closed
// case is not today's story and must not be published to fill a column.
export function sourceWithinRollingWindow(value,now=Date.now()){
 const time=Date.parse(value||'');
 return Number.isFinite(time)&&time<=now&&now-time<86400000;
}
export const biaOfficialPosts=Object.freeze([
 {id:'2134011424720789844',pdf:'https://www.justice.gov/eoir/media/1478466/dl?inline',created_at:'2026-12-18T19:42:26.000Z',text:'BIA Publishes Decision – Matter of S-D-F-, et al., 30 I&N Dec. 353 (BIA 2026)\nhttps://www.justice.gov/eoir/virtual-law-library'},
 {id:'2133288323284348996',pdf:'https://www.justice.gov/eoir/media/1477926/dl?inline',created_at:'2026-12-16T19:49:05.000Z',text:'BIA Publishes Decision – Matter of MBA NSI, 30 I&N Dec. 350 (BIA 2026)\nhttps://www.justice.gov/eoir/virtual-law-library'},
 {id:'2131094874753728598',pdf:'https://www.justice.gov/eoir/media/1476771/dl?inline',created_at:'2026-12-10T18:33:06.000Z',text:'BIA Publishes Decision – Matter of K-A-V-M- & J-J-V-M-, 30 I&N Dec. 296 (BIA 2026)\nhttps://www.justice.gov/eoir/virtual-law-library'},
]);
const biaOfficialIds=new Set(biaOfficialPosts.map(x=>x.id));
export function officialBiaPost(t,now=Date.now()){
 const time=Date.parse(t?.created_at||'');
 if(!Number.isFinite(time)||time>now||now-time>=14*86400000)return false;
 if(t?.official_bia===true&&/BIA Publishes Decision/i.test(String(t?.text||'')))return true;
 return biaOfficialIds.has(String(t?.id||''));
}
// A post from the last 24 hours whose first explicit month-day is today or
// yesterday in Shanghai or New York is a current hot item. Shanghai midnight
// is 11:00 New York, so a China date that is still "yesterday" for readers
// must not fall out an hour later. Older lead dates stay old news.
export function recentChinaDateline(text,now=Date.now()){
 const dates=[...String(text||'').matchAll(/(?:(20\d{2})年)?(\d{1,2})月(\d{1,2})[日号]/g)];
 if(!dates.length)return null;
 const yearGiven=dates[0][1]?Number(dates[0][1]):null;
 const month=Number(dates[0][2]),day=Number(dates[0][3]);
 const part=(ms,timeZone)=>Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(ms).map(x=>[x.type,Number(x.value)]));
 let matched=null;
 for(const zone of ['Asia/Shanghai','America/New_York']){
  const today=part(now,zone),yday=part(now-86400000,zone);
  const year=yearGiven||today.year;
  const isToday=year===today.year&&month===today.month&&day===today.day;
  const isYesterday=(yearGiven||yday.year)===yday.year&&month===yday.month&&day===yday.day&&(!yearGiven||yearGiven===yday.year);
  if(!isToday&&!isYesterday)continue;
  matched={month,day,year:isToday?today.year:yday.year,isToday:Boolean(matched?.isToday||isToday)};
 }
 return matched;
}
export function collectionStart(start,now){
 return Math.max(now-86400000,Math.min(start,now));
}

const incident=/召回|被查|查处|立案|起诉|宣判|判决|改判|拘留|逮捕|被捕|刑拘|获刑|伤亡|死亡|遇难|失踪|被困|坠楼|坠亡|爆炸|火灾|事故|撤离|疏散|预警|救出|被救|封路|限行|停运|停水|停电|停课|欠薪|讨薪|上访|罢工|维权|投诉|抗议|提现困难|爆雷|裁员|破产|冻结|拖欠|泄露|被罚|罚款|网暴|诈骗|通报|被曝|举报|问责|被控|停产|停工|中断|倒塌|受灾|地震|确诊|伤者|受伤|被害|失联/;
const publicIssue=/养老|医保|养老金|社会保障|低保|补贴|劳动|就业|工资|医疗|看病|教育|中小学|学费|房贷|住房|租金|收费|税费|消费者|交通|高速|铁路|航班|公共安全|公共服务|气象|降雪|暴雨|防汛|灾害|疫情|药品|食品安全|司法|环境污染|数据安全|个人信息|公共卫生|污染|网约车|油价|电价|物价|食安|社保|公积金|托育|生育|迁移|救灾|救援|救助/;
const action=/通过|颁布|施行|执行|生效|落地|投用|开通|启动|新增|下调|上调|调整|暂停|取消|恢复|关闭|修订|立法|审议|公示|征求意见|实施|出台|公布|扩围|提价|降价|调拨|安置|管控|中止|中断|结算|发生|批准|开设|受限|涨价|降雪|迎来.{0,8}(雪|雨)|发布.{0,12}(结果|报告|数据|名单|清单|方案|新规)|(?:调查|研究|调研|监测)(?:发现|显示|指出)|(?:学者|专家).{0,24}(?:指出|发现|共探)|(?:研讨会|听证会).{0,15}(?:举行|召开)/;
const feature=/文旅活动|文旅持续|赛旅融合|灯会亮灯|游客打卡|网红打卡|解锁.{0,10}体验|文旅消费|城市名片|文化中国行|乡村行.{0,5}看振兴|走好.{0,15}发展之路|揽才|创新生态|助力.{0,10}创业|(?:网红|外国|海外|外籍).{0,8}博主|年味|乡愁|幸福图景|兴边富民|(?:展现|彰显).{0,15}风貌|技能竞赛|订单翻番|知识科普|小贴士|专家支招|消防提示|律师解答|如何.{0,12}(?:预防|养生|建立)|你知道吗|[?？]$/;
const foreign=/^(?:又有一名|一名|在|来自|驻)?(?:英国|加拿大|美国|日本|新加坡|新西兰|澳大利亚|匈牙利|德国|法国|印度|韩国|孟加拉|意大利|马来西亚|泰国|越南|菲律宾|俄罗斯|以色列|乌克兰|伊朗|驻日|地中海)/;
const chineseLink=/中国境内|中国大陆|在华|在中国|来华|中国公民|中国游客|中国留学生|中国警方|中国法院|中国市场|中国大使馆|中国驻|北京|上海|广州|深圳|杭州|成都|武汉|南京|天津|重庆/;
const usChange=/\b(?:arrest(?:s|ed)?|detain(?:s|ed)?|custody|deport(?:s|ed|ation)?|remov(?:e[sd]?|al)|raid(?:s|ed)?|indict(?:s|ed|ment)?|sentenced|pleaded|charged|signed|vetoed|passed|blocked|issued|filed|vot(?:es?|ed)|approv(?:es?|ed)|order(?:s|ed)?|rul(?:es?|ed|ing)|terminat(?:ed|es)|suspended|lifted|announced|resigned|nominated|confirmed|appointed|sanction(?:ed|s)|imposed|banned|launched|rescinded|repealed|reversed|halted|released|seized|authorized|withdraws?|overturned|struck down|agreed|pardons?|proposed|introduced)\b/i;
const usSubject=/\b(?:ICE|HSI|ERO|DHS|CBP|immigration|deportation|detainer|border|asylum|alien|migrant|refugees?|visa|congress|president|Trump|White House|senate|house|court|administration|cabinet|governor|secretary|tariff|treasury|lawmakers?|federal|bill|law|DOJ|election|executive order|EOIR|BIA)\b|移民|执法|拘押|遣返|海关|关税|白宫|国会|法案|政府|总统|特朗普|川普|参议院|众议院|法官|联邦|州长|大选|选举|法院|行政令|移民法庭|庇护/i;
const monthIndex={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
// An arrest poster that names only an old calendar day is not tonight's story.
// A newer date in the same post (sentenced today, charged today) keeps it.
export function staleArrestPoster(text,now=Date.now()){
 const raw=String(text||'');
 if(!/\b(?:arrested|detained)\b/i.test(raw))return false;
 const year=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(now));
 const re=/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi;
 let fresh=false,stale=false;
 for(const m of raw.matchAll(re)){
  const month=monthIndex[m[1].slice(0,3).toLowerCase()];
  const day=Number(m[2]);
  if(!month||day<1||day>31)continue;
  const age=now-Date.UTC(year,month-1,day,17,0,0);
  if(age<=36*3600000&&age>=-24*3600000)fresh=true;
  else if(age>36*3600000)stale=true;
 }
 return stale&&!fresh;
}

// 通报 alone is an announcement, not the event. Keep the event words.
function hotPublicEvent(text){
 const notice=String(text||'').replace(/通报/g,'');
 if(incident.test(notice))return true;
 if(publicIssue.test(text)&&action.test(text))return true;
 if(/刑事|刑拘|获刑|公诉|定罪|犯罪|贩毒|命案|杀人|行凶|走私|抓获|侦破|收网|罪名|处罚|拒载/.test(text))return true;
 if(/接受(?:纪律审查和监察调查|审查调查|监察调查)|被开除公职|开除党籍|移送检察机关/.test(text)&&/(?:副厅长|副主任|副行长|副总经理|党组成员|纪委|监委)/.test(text)&&!/主持会议|省委书记/.test(text))return true;
 if(/(?:地铁|公交|票价|停水|停电|学费|房价|租金)/.test(text)&&/(?:上调|下调|调整|上涨|下降|涨价|降价|取消|恢复|停运)/.test(text))return true;
 if(/(?:对华|涉华)/.test(text)&&/(?:法案|签署|管制|制裁|出口|芯片)/.test(text))return true;
 return /\b(?:killed|deaths?|injured|arrested|sentenced|detained|explosion|fire|strike|protest|recall|crash|collapsed|missing)\b/i.test(text);
}

// Public-interest accountability leads may be first-person reports of a
// formal complaint to a named government regulator. Admission is NOT a
// finding that allegations are true or that an agency has opened a case.
export function publicAccountabilityLead(t){
 const text=String(t?.text||'').normalize('NFKC').replace(/https?:\/\/\S+/g,' ');
 return text.length>=55&&/(?:我(?:已|已经|刚刚)|本人(?:已|已经)|我们(?:已|已经)|当事人(?:称|表示).{0,25}(?:已|已经))/.test(text)&&
 /(?:举报|投诉|提交.{0,12}(?:举报|投诉|申诉)|申报)/.test(text)&&
 /(?:总检察长|州检察长|州总检察长|司法部|联邦贸易委员会|政府监管机构|州监管部门|纽约州慈善局|Attorney General|FTC|SEC)/i.test(text)&&
 /(?:善款|捐款|募捐|慈善|消费者|公共资金|政府拨款|公共利益|劳动权益|工资|公益)/.test(text)&&
 !/我准备|我要去举报|呼吁大家举报而非|纯属猜测/.test(text);
}
// An official account's current, attributable release/statement is a news
// event in itself. The posting time never establishes when underlying
// enforcement, injuries or other events took place.
export function stateAttorneyStatement(t){
 return /^(?:Okla_OAG|AGRobBonta|NewYorkStateAG|MassAGO|WAStateAG|OregonAG|AGEllison|NJDeptofLaw|AZAGMayes)$/i.test(t?.user||'')&&
  /\b(?:federal|Department of Justice|DOJ|U\.S\. Attorney General|administration|Congress|Transparency Act|White House)\b/i.test(t.text)&&
  /\b(?:I|we|our office)\b.{0,130}\b(?:sued|filed|announced|challenged|won|bring an action|obtained|joined|secured|are suing|am suing)\b/is.test(t.text);
}
export function cabinetBrief(t){
 const text=String(t?.text||'').trim();
 return /^StateDept$/i.test(t?.user||'')&&text.length>=125&&
  /^SECRETARY [A-Z-]+ (?:on|regarding) [^:\n]{3,75}:/i.test(text)&&
  /\b(?:U\.S\.|United States|President|administration|American)\b/i.test(text)&&
  /\b(?:restored|announced|negotiated|reached|signed|secured|implemented|released|completed|agreed|imposed|lifted)\b/i.test(text)&&
  !/\b(?:last (?:month|year)|throwback|anniversary|years ago|on this day)\b/i.test(text);
}
export function officialStatementLead(t){
 if(cabinetBrief(t))return true;
 if(stateAttorneyStatement(t))return String(t.text).length>=100&&!/\b(?:throwback|years? ago|yesterday|last (?:year|week|month)|months ago|on this day|looking back|retrospective)\b/i.test(t.text);
 if(!/^(?:ICEgov|ICEgovERO|ICEHouston|HSI_HQ|HSINewYork|DHSgov|CBP|DOJgov|WhiteHouse|StateDept|USTreasury|USDOL|USDOT|EPA|HHSGov|USDA)$/i.test(t?.user||''))return false;
 const text=String(t.text||'');
 return text.length>=100&&!/\b(?:throwback|year in review|last year|years ago|on this day|retrospective|two years|months ago)\b/i.test(text)&&
 /\b(?:announc(?:e[sd]?|ing|ement)|issued|released|signed|filed|charged|arrested|detained|reported|ordered|published|statement|press release|today)\b/i.test(text);
}
export function intakeReason(lane,t,now=Date.now()){
 if(lane==='regular')return ''; // The official-case classifier owns this lane.
 const raw=String(t?.text||'').normalize('NFKC').replace(/https?:\/\/\S+/g,' ').trim();
 if(/^(?:早间简报|全球热点早间简报|新闻汇总|每日要闻汇总|股神情报站|财经早报|早间场|午间新闻汇总|今日要闻速览)/.test(raw.replace(/^[^\p{L}\d]+/u,'')))return 'roundup';
 // Reject a labelled general roundup, never a dated report of a single event.
 const heading=raw.replace(/^[^\p{L}\d]+/u,'').split('\n',1)[0].slice(0,90);
 if(/^(?:20\d{2}年)?\d{1,2}月\d{1,2}[日号]\s*(?:\((?:星期|周)[一二三四五六日天]\)\s*)?(?:新聞情報簡報|新闻情报简报|红叶简讯|紅葉簡訊|每日要闻汇总|今日要闻速览)(?:$|[\s|丨:·])/u.test(heading))return 'roundup';
 if(!raw)return 'empty';
 const text=raw.replace(/\s+/g,' ').slice(0,1300);
 const title=(t.headline||raw.split('\n')[0]).trim().slice(0,95);
 if(/广告合作|付费推广|赞助内容|促销链接|扫码下单|立即购买|点击购买|领券下单|#(?:ad|sponsored)\b|paid partnership|shop now/i.test(text)&&
    !/涉嫌|投诉|诈骗|被罚|查处|举报|曝光|investigation|charged with/i.test(title))return 'promotion';
 if(lane==='us'){
  if(publicAccountabilityLead(t)||cabinetBrief(t)||stateAttorneyStatement(t)&&officialStatementLead(t))return '';
  if(t?.discovery==='x-public-accountability')return 'not_public_accountability';
  if(/^(?:\d+ days of |year in review|closing out a record|throwback|on this day in )/i.test(text))return 'retrospective';
  if(process.env.NEWS_ROLLING_CLOCK==='1'&&(policy(text)||precedent(text)))return '';
  if(Number(process.env.NEWS_SUPPLEMENT_BIA)>0&&/\bBIA\b|Board of Immigration Appeals|Matter of [A-Z]/i.test(text)&&/\b(?:precedent|asylum|withholding|decision|ruled|ruling|holding|designated|designates)\b|先例|裁决|裁定/i.test(text))return '';
  const attributableUpdate=/\b(?:thune|schumer|johnson|jeffries|trump|white house|senate|congress|senator|representative|house speaker|majority leader|justice department)\b/i.test(text)&&/\b(?:responds?|responded|fires? back|hit(?:s)? back|calls?|criticiz(?:es|ed)|rejects?)\b/i.test(text);
  if(!attributableUpdate&&!usChange.test(text)&&!incident.test(text)&&!action.test(text)&&
     !/拘押|递解|驱逐|扣押|抓捕|遣返|获释|否决|签署|提名|裁定|裁决|罢免|表决|投票|撤销|辞职|宣布|同意|制裁|提案|当选|败选|会晤|会谈|\b(?:overrode|overrides|demands|announces|passes|approves|introduces|rules|blocks|orders|wins?|loses?|meets?|met|negotiates?|vetoes|proposes|signs|resigns|appeals?|sues?|settles?|rejects?|takes effect|ceasefire|sale|sold|selling|acquisition|reunited|protesters?)\b/i.test(text))return 'no_action';
  if(!usSubject.test(text)&&!/^WhiteHouse$/i.test(t.user||'')&&!/^(?:ICEgov|DHSgov|CBP|ICEgovERO|ICEHouston)$/i.test(t.user||''))return 'off_desk';
  if(staleArrestPoster(text,now))return 'stale_arrest';
  return '';
 }
 const start=title.replace(/^(?:\d{4}年)?\d{1,2}月\d{1,2}日(?:上午|下午|晚)?[ ,，]*/,'').replace(/^[【「“]/,'');
 if(foreign.test(start)&&!chineseLink.test(text)&&!/(?:在|赴|抵达|来到)[\u4e00-\u9fff]{2,6}(?:省|市|县|区)|中美|中方|中企|对华|中国(?:政府|外交部|海关|商务部|企业|留学|学生)|在华|来华/.test(text))return 'off_desk';
 if(/^(?:韩国|马来西亚|日本|印度|新加坡|越南|泰国|菲律宾|德国|法国|英国|加拿大|澳大利亚|俄罗斯)/.test(start)&&!/中国|美国|华人|在华|对华|中方/.test(text))return 'off_desk';
 if(/券商|投资策略|A股|购买力|股价|集采报价|同比增/.test(text)&&!/被查|立案|事故|死亡|欠薪|罢工|通报/.test(text))return 'not_news';
 if(/(?:晒出|晒了|回忆|一名[^，。]{0,12}称)/.test(start)&&!incident.test(text)&&!/警方|法院|通报|官方/.test(text))return 'not_news';
 if(/(?:网友发帖提问|网友分享.{0,60}弹幕|评论区.{0,20}(?:刷屏|围观)|发布AI短片|多年前的.{0,8}旧照|\d+年前.{0,15}标语)/.test(text)&&
    !/立案|受伤|获救|通报|被查|判决|举报|投诉|被捕|当事人回应|官方回应|欠薪|罢工现场|集体罢工/.test(text))return 'commentary';
 if(lane==='hot')return hotPublicEvent(text)?'':'off_scope';
 if(incident.test(title))return '';
 if(feature.test(title)&&!incident.test(text))return 'feature';
 if(/(?:事件一览|历年盘点|年度回顾|往事回顾|评论区.{0,15}刷屏|网友发帖提问|博主发文讽刺|话题被屏蔽|发帖质疑|谣言合集)/.test(title)&&!incident.test(text))return 'commentary';
 // Syndicated feeds mix reporting with tourism, human-interest and how-to copy.
 // A concrete incident or a public-service change is required for these feeds.
 if(t.web && !incident.test(text)&&!(publicIssue.test(text)&&action.test(text))&&
    !/\b(?:China|Chinese|Beijing|Shanghai)\b/i.test(text)&&
    !/判处|整改|被迫|诉讼|监管部门|安全隐患|停业|解雇|退费|退款|强拆|暴力|封禁|调查结果|食品中毒|大规模|征地|拆迁|警情|新规|新政|封闭|下架|禁令/.test(text))return 'no_public_event';
 return '';
}

export function screeningReason(lane,t,now=Date.now()){
 if(!sourceWithinRollingWindow(t?.created_at,now))return 'outside_24h';
 return intakeReason(lane,t);
}

export function collectionDue(readyCount,minutes){
 return minutes>=(readyCount<6?15:27);
}
export function supplementNeeded(newCount,readyCount,minutes,target=12){
 const total=newCount+readyCount;
 return minutes>=(total===0?15:27)&&total<target;
}
// Prefer groups that have not been attempted recently, rather than repeatedly
// buying the same newest page from one crowded query.
export function leastRecentQueries(queries,attempted={},maximum=2){
 return [...new Set(queries)].sort((a,b)=>(Number(attempted[a])||0)-(Number(attempted[b])||0)).slice(0,maximum);
}

// Keep dates, numbers and case stages intact. A related update is a new lead.
export function copyKey(text){
 const clean=String(text||'').normalize('NFKC').replace(/https?:\/\/\S+/g,'').replace(/\s/g,'');
 return clean.length>=30?clean:'';
}


// Only X status URLs with matching post identity enter production.
export function xOriginLead(t){
 if(!t||t.web===true||typeof t.text!=='string'||!t.text.trim()||!/^\d+$/.test(String(t.id||''))||!/^\w{1,15}$/.test(t.user||''))return false;
 try{
  const u=new URL(t.url);
  const p=u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?$/);
  return u.protocol==='https:'&&u.hostname==='x.com'&&!u.port&&!u.username&&!u.password&&!!p&&p[1].toLowerCase()===t.user.toLowerCase()&&p[2]===String(t.id);
 }catch{return false}
}

// Sole collection channel: X recent search.
export const xDeskQueries=Object.freeze({
 hotPublicNotices:'(通报 OR 通報 OR 立案 OR 处罚 OR 判决 OR 公告 OR 起诉 OR 调查结果 OR 判处 OR 逮捕) (公安局 OR 检察院 OR 中级人民法院 OR 市场监管局 OR 应急管理局 OR 卫健委 OR 教育局) has:links -from:whyyoutouzhele',
 hotLabor:'(中国 OR 中國 OR 广东 OR 河南 OR 山东 OR 河北 OR 浙江 OR 四川 OR 江苏 OR 湖南 OR 北京 OR 上海) (集体讨薪 OR 停工 OR 欠薪 OR 罢工 OR 维权 OR 拆迁 OR 业主抗议 OR 集体维权 OR 强拆) (现场 OR 发布 OR 回应 OR 通报 OR 发生 OR 昨天 OR 今日 OR 今天 OR 日) -from:whyyoutouzhele',
 hotWire:'(from:SCMPNews OR from:ReutersWorld OR from:AFP OR from:BBCWorld OR from:CNN OR from:business OR from:AJEnglish OR from:NikkeiAsia OR from:guardian OR from:AP) (China OR Chinese OR Shanghai OR Beijing OR Guangdong) (police OR hospital OR workers OR safety OR court OR arrested OR disaster OR pollution OR shortage OR deaths OR strike OR investigation OR restrictions OR sentenced) has:links',
 hotCity:'(from:ShanghaiDaily OR from:SixthTone OR from:globaltimesnews OR from:XHNews OR from:ChinaDaily OR from:CGTNOfficial OR from:PDChina) (transport OR schools OR hospitals OR fire OR rescue OR safety OR flights OR patients OR workers OR court OR train OR investigation OR sentenced OR passengers OR snow OR warning) has:links',
 hotReports:'(from:BBCChinese OR from:dw_chinese OR from:RFA_Chinese OR from:RFI_Cn OR from:VOAChinese OR from:zaobaosg OR from:FTChinese OR from:caixin OR from:chinanews OR from:nytchinese OR from:theinitium) (判决 OR 判決 OR 家属 OR 家屬 OR 事故 OR 政策 OR 罢工 OR 停运 OR 维权 OR 維權 OR 安全 OR 调查 OR 調查 OR 通報 OR 通报 OR 官方 OR 警方 OR 制造 OR 监管) has:links',
 usFederalCases:'(from:Okla_OAG OR from:AGRobBonta OR from:NewYorkStateAG OR from:MassAGO OR from:WAStateAG OR from:OregonAG OR from:AGEllison OR from:NJDeptofLaw OR from:AZAGMayes) (federal OR administration OR Congress OR DOJ OR WhiteHouse OR transparency) (filed OR lawsuit OR suing OR action OR sued OR court OR injunction OR won)',
 usLegislative:'(from:thehill OR from:RollCall OR from:politico OR from:Axios OR from:AP_Politics OR from:SenateGOP OR from:SenateDems) (Senate OR Congress OR Trump OR lawmakers OR bill OR White House OR speaker) (approves OR passes OR passed OR responds OR rejects OR criticizes OR veto OR signed OR announces OR calls OR agreement OR proposes OR introduces) has:links',
 usDecisions:'(from:Reuters OR from:AP OR from:ABCPolitics OR from:NBCPolitics OR from:CBSNews OR from:FoxNews OR from:CNNPolitics OR from:thehill) (judge OR administration OR Trump OR federal OR Senate OR Congress) (blocks OR rules OR signs OR appeals OR ordered OR order OR sues OR lawsuit OR court OR ruled OR ruling OR injunction) has:links',
 iceLocalNews:'(from:AP OR from:Reuters OR from:nytimes OR from:latimes OR from:NBCNews OR from:CBSNews OR from:ABC OR from:ACLU OR from:TexasTribune OR from:ProPublica) (ICE OR immigration OR deportation) (agents OR arrest OR detention OR detained OR arrests OR deported OR raids OR court OR ruling) has:links',
 immigrationCourt:'(from:AP OR from:Reuters OR from:CBSNews OR from:NBCNews OR from:ABC OR from:politico) ("immigration judge" OR "immigration court" OR EOIR OR "Board of Immigration Appeals") (ruled OR ruling OR decision OR ordered OR granted OR denied OR asylum OR deported) has:links',
 hotChinaLocal:'(from:zaobaosg OR from:caixin OR from:SixthTone OR from:SCMPNews OR from:FTChinese OR from:theinitium OR from:DW_Chinese OR from:BBCChinese OR from:RFI_Cn OR from:cnni) (上海 OR 北京 OR 广东 OR 深圳 OR 福建 OR 河南 OR 杭州 OR 江苏 OR 浙江 OR 四川 OR 辽宁 OR 山东 OR 重庆 OR 武汉 OR 陕西 OR 河北 OR 哈尔滨 OR 云南 OR 上海市 OR 上海站) has:links',
 hotPublicSafety:'(from:whyyoutouzhele OR from:China_Dissent OR from:ChinaLaborWatch OR from:ChinaAid OR from:CDTChinese OR from:CHRDnet OR from:RFA_Chinese OR from:VOAChinese OR from:InMediaHK) (罢工 OR 欠薪 OR 讨薪 OR 拆迁 OR 维权 OR 学校 OR 警方 OR 被捕 OR 判刑 OR 劳工 OR 医院 OR 裁员 OR 业主 OR 逮捕 OR 通报 OR 调查 OR 法院 OR 救援 OR 事故 OR 工人 OR 抗议)',
 hotCourts:'(公安通报 OR 警情通报 OR 警方通报 OR 纪委通报 OR 判处有期徒刑 OR 一审宣判 OR 二审宣判 OR 罚款 OR 责令整改 OR 已立案 OR 行政拘留 OR 刑事拘留) (中国 OR 市 OR 县 OR 区 OR 人民法院 OR 公安局 OR 检察院 OR 市场监管局) lang:zh -from:whyyoutouzhele',
 hotHealth:'(医疗保障局 OR 卫生健康委 OR 药监局 OR 疾控中心 OR 卫健委 OR 市教育局 OR 交通运输局 OR 铁路局 OR 市应急管理局) (通报 OR 警示 OR 预警 OR 停课 OR 召回 OR 恢复 OR 停运 OR 事故 OR 发布 OR 调整 OR 最新) lang:zh -from:whyyoutouzhele',
 hotWorker:'(from:ChinaLaborWatch OR from:China_Dissent OR from:CHRDnet OR from:hrw_chinese OR from:CECCgov OR from:SixthTone OR from:SCMPNews OR from:ReutersChina OR from:AP OR from:AFP) (workers OR detained OR sentenced OR strike OR wages OR school OR layoffs OR fire OR hospitals OR housing OR fraud OR unemployment) (China OR Chinese OR Beijing OR Shanghai OR Guangdong OR Sichuan)',
 biaPrecedent:'(BIA OR "Board of Immigration Appeals" OR "Matter of") (precedent OR asylum OR withholding OR decision OR ruled OR ruling OR designated OR "immigration judge")',
 usPolicy:'(from:AP OR from:thehill OR from:CBSNews OR from:NPR OR from:axios OR from:politico OR from:politicoCongress OR from:ABCPolitics OR from:RollCall OR from:Reuters) (Trump OR House OR Senate OR Congress OR president) (veto OR override OR appoints OR responds OR demands OR vote OR funding OR deal OR bill OR announces OR blocks OR legislation) has:links',
 usStatements:'(from:FLOTUS OR from:VP OR from:SpeakerJohnson OR from:SenSchumer OR from:SenJohnThune OR from:RepJeffries OR from:RepThomasMassie OR from:JudiciaryGOP OR from:SenateJudiciary OR from:WhiteHouse) (statement OR announced OR passed OR veto OR signed OR vote OR released OR enacted OR issued OR legislation OR responds OR bill)',
 iceFederal:'(from:WhiteHouse OR from:StateDept OR from:SecMullinDHS OR from:SecRubio OR from:USCIS OR from:ICEgov OR from:DHSgov OR from:CBP OR from:HomelandGOP) (deport OR removal OR arrest OR detained OR detainer OR deported OR TPS OR refugees OR enforcement OR immigration OR aliens OR ICE OR asylum)',
 icePress:'(from:CBSNews OR from:USATODAY OR from:Reuters OR from:AP OR from:NBCNews OR from:ABC OR from:NPR OR from:PBS OR from:FoxNews OR from:ProPublica OR from:nytimes OR from:thehill) (ICE OR immigration OR migrants OR refugees OR asylum) (arrest OR arrests OR court OR directive OR deportation OR deportations OR detained OR removal OR crackdown OR lawsuit OR operations)',
 hotPrimary:'from:whyyoutouzhele',
 hotExtra:'(from:caixin OR from:SixthTone OR from:PDChinese OR from:zaobaosg OR from:bbcchinese OR from:VOAChinese OR from:RFA_Chinese OR from:Reuters OR from:AP) (中国 OR 大陆 OR 北京 OR 上海 OR 广东 OR 深圳 OR 广州 OR 哈尔滨 OR 香港 OR China OR Chinese OR 召回 OR 欠薪 OR 医保 OR 维权) -from:whyyoutouzhele',
 hotRegional:'(from:hkfp OR from:Focus_Taiwan OR from:zaobaosg OR from:bbcchinese OR from:VOAChinese OR from:RFA_Chinese) (中国 OR 中國 OR 大陆 OR 大陸 OR 北京 OR 上海 OR 广东 OR China OR Chinese) (警方 OR 通報 OR 通报 OR 調查 OR 调查 OR 欠薪 OR 罷工 OR 政策 OR arrested OR investigation OR recalled OR workers OR court)',
 hotPublicService:'(from:caixin OR from:SixthTone OR from:PDChinese OR from:Reuters OR from:AP) (中国 OR 中國 OR China OR Chinese OR Beijing OR Shanghai) (医疗 OR 醫療 OR 教育 OR 就业 OR 就業 OR 召回 OR 交通 OR 住房 OR 事故 OR labor OR healthcare OR recall OR transport OR economy OR flooding)',
 hotOfficial:'(from:SCMPNews OR from:ChinaDaily OR from:XHNews OR from:PDChina OR from:CGTNOfficial OR from:ShanghaiDaily) (China OR Chinese OR 中国 OR Beijing OR Shanghai OR province) (recall OR accident OR court OR rescue OR flood OR fire OR hospital OR regulation OR housing OR rail OR safety OR workers OR healthcare OR education)',
 hotChineseMedia:'(from:dw_chinese OR from:nytchinese OR from:FTChinese OR from:rfi_cn OR from:theinitium OR from:chinanews OR from:caixin) (中国 OR 中國 OR 大陆 OR 大陸 OR 北京 OR 上海 OR 广东 OR 河南 OR 社保 OR 劳工 OR 維權 OR 食品 OR 教育 OR 醫療 OR 医疗 OR 法院 OR 通报 OR 通報)',
 hotSafety:'(北京 OR 上海 OR 广东 OR 深圳 OR 广州 OR 河南 OR 浙江 OR 江苏 OR 山东 OR 四川 OR 重庆 OR 武汉 OR 辽宁 OR 福建 OR 广西 OR 云南 OR 安徽 OR 湖南 OR 湖北 OR 江西 OR 山西 OR 陕西 OR 河北 OR 吉林 OR 黑龙江 OR 甘肃) (警方通报 OR 警方通報 OR 消防救援 OR 市场监管 OR 市場監管 OR 交通事故 OR 食品安全 OR 召回 OR 刑事拘留 OR 应急管理) -from:whyyoutouzhele',
 hotLivelihood:'(中国 OR 中國 OR 大陆 OR 大陸 OR 北京 OR 上海 OR 广东 OR 四川 OR 浙江 OR 江苏 OR 河南 OR 山东 OR 湖北 OR 福建 OR 安徽 OR 湖南 OR 河北) (欠薪 OR 罢工 OR 罷工 OR 维权 OR 維權 OR 停工 OR 裁员 OR 裁員 OR 医保 OR 醫保 OR 养老金 OR 拆迁 OR 拆遷 OR 退费 OR 退款) -from:whyyoutouzhele',
 hotTopics:'(中国 OR 中國 OR 大陆 OR 大陸 OR 北京 OR 上海 OR 广东 OR 深圳 OR 广州 OR 成都 OR 武汉 OR 河南 OR 江苏) (欠薪 OR 罢工 OR 罷工 OR 维权 OR 維權 OR 召回 OR 停运 OR 事故 OR 火灾 OR 通报 OR 通報 OR 医保 OR 警方 OR 调查 OR 破产 OR 裁员) lang:zh -from:whyyoutouzhele',
 hotViral:'(浙江 OR 江苏 OR 广东 OR 山东 OR 河南 OR 四川 OR 湖北 OR 湖南 OR 安徽 OR 福建 OR 北京 OR 上海 OR 重庆 OR 天津) (商场 OR 广场 OR 小区 OR 医院 OR 学校 OR 路口 OR 煤气) (起火 OR 爆燃 OR 爆炸 OR 引爆 OR 身亡 OR 持刀 OR 砍人 OR 跳楼) lang:zh -from:whyyoutouzhele',
 hotDiscipline:'(接受审查调查 OR 接受纪律审查 OR 被开除公职 OR 开除党籍) (副厅长 OR 副主任 OR 副行长 OR 副总经理 OR 党组成员) lang:zh -is:reply',
 regular:'(正部级 OR 正省级 OR 省委书记 OR 省长 OR 政治局 OR 部长 OR 习近平 OR 中纪委 OR 中央纪委 OR 中央委员) (被查 OR 审查调查 OR 纪律审查 OR 监察调查 OR 留置 OR 被捕 OR 被拘留 OR 逮捕 OR 被抓 OR 落马 OR 双开 OR 双规 OR 开除党籍 OR 网传 OR 传言 OR 据传) -from:whyyoutouzhele',
 iceExtra:'(from:AP OR from:Reuters OR from:ACLU OR from:ICEgov OR from:DHSgov OR from:CBP) (ICE OR immigration OR deportation OR detention OR asylum OR HSI) (arrested OR detained OR deported OR ruling OR ordered OR released OR enforcement)',
 usChinesePublic:'(from:ProjectHekaton OR "纽约州总检察长" OR "州总检察长" OR "美国司法部" OR "联邦贸易委员会") (善款 OR 捐款 OR 募捐 OR 慈善 OR 消费者 OR 政府拨款 OR 公共资金 OR 举报 OR 投诉) -is:retweet',
 usCongress:'(from:politico OR from:axios OR from:RollCall OR from:ABCPolitics OR from:CNNPolitics OR from:FoxNews OR from:Reuters OR from:AP) (Congress OR Senate OR House OR Trump OR president OR administration) (passed OR voted OR announced OR ordered OR introduced OR confirmed OR signed OR vetoed OR blocked OR responds OR appointed)',
 usAgency:'(from:WhiteHouse OR from:DOJgov OR from:StateDept OR from:Interior OR from:HHSGov OR from:USDA OR from:USDOT OR from:USTreasury OR from:EPA OR from:SecDuffy) (announced OR issued OR signed OR approved OR released OR rule OR order OR enforcement OR action OR agreement)',
 iceRegional:'(from:ICEgov OR from:ICEgovERO OR from:ICEHouston OR from:HSI_HQ OR from:HSINewYork OR from:CBP OR from:DHSgov OR from:AP OR from:Reuters OR from:ACLU OR from:ABC) (ICE OR HSI OR immigration OR deportation OR migrant OR detention) (arrested OR detained OR released OR deported OR order OR raids OR enforcement OR custody)',
 usWireToday:'(from:AP OR from:Reuters OR from:NBCNews OR from:ICEgov OR from:CBSNews OR from:thehill) (ICE OR immigration OR tariff) (judge OR release OR announced OR detained OR deported OR ordered)',
 usWireLead:'(from:Reuters OR from:AP OR from:ABC) (Trump OR administration OR ICE OR immigration OR Congress OR tariff) (agreed OR agrees OR sale OR sell OR announced OR tariff OR reunited OR protest OR attorney OR detained OR questioned) has:links',
 usExtra:'(from:AP OR from:Reuters OR from:AP_Politics OR from:NBCPolitics OR from:thehill) (Trump OR Congress OR Senate OR "White House" OR federal OR president OR Thune OR Schumer) (signed OR passed OR voted OR announced OR ruling OR appointed OR issued OR blocked OR introduced OR confirmed OR responds OR "fires back" OR "hit back")'
});


// Unrestricted keyword hits have much noisier content than the selected accounts.
// Require a concrete news event and an explicit date or attributable announcement
// before paying for research; this never removes primary-account leads.
export function xKeywordReason(t,now=Date.now()){
 if(t?.discovery!=='x-keyword')return '';
 const text=String(t.text||'').replace(/https?:\/\/\S+/g,' ').trim();
 if(!/\p{Script=Han}{2}/u.test(text))return 'keyword_not_chinese';
 if(/评论员|个人频道|直播预告|宣传片|奖池|抽奖|锐评|岁月回顾|我原以为|我对你下一步的建议|很多人以为|帖子发布|条清单|负向排除|\bUSDT\b/.test(text))return 'keyword_commentary';
 const discipline=/接受(?:纪律审查和监察调查|审查调查|监察调查)|被开除公职/.test(text)&&/(?:副厅长|副主任|副行长|副总经理|纪委|监委)/.test(text);
 if(!discipline&&!incident.test(text)&&!(publicIssue.test(text)&&action.test(text)))return 'keyword_no_event';
 const years=[...text.matchAll(/\b(19\d{2}|20\d{2})年\d{1,2}月\d{1,2}日/g)].map(m=>Number(m[1]));
 if(years.length&&years.every(y=>y<new Date(now-86400000).getUTCFullYear()))return 'keyword_old_date';
 const explicit=/今天|今日|当日|今晨|昨天|昨日/.test(text)||!!recentChinaDateline(text,now);
 const attributed=/(?:警方|公安|消防|市场监管|应急管理|卫健委|人社|法院|检察院|教育局|政府|官方|纪委|监委).{0,12}(?:通报|发布|公布|宣布|证实|回应|立案|裁定|判处)/;
 if(!explicit&&!attributed.test(text))return 'keyword_no_dated_evidence';
 return '';
}


// Capture only links actually present in the X post (not links discovered by crawling).
// The evidence reader separately enforces its public publisher allowlist.
export function xPostEvidenceLinks(post){
 const entities=[...(post?.note_tweet?.entities?.urls||[]),...(post?.entities?.urls||[])];
 const urls=[];
 for(const entry of entities){
  try{
   const u=new URL(entry.unwound_url||entry.expanded_url);
   if(u.protocol!=='https:'||u.username||u.password||u.port||/^(?:t\.co|(?:www\.)?(?:x|twitter)\.com)$/i.test(u.hostname))continue;
   u.hash='';
   urls.push(u.href);
  }catch{}
 }
 return [...new Set(urls)].slice(0,3);
}

// Distinct topical and publisher groups maintain supply without repeatedly buying one crowded query.
export const hotSupplementGroups=Object.freeze([xDeskQueries.hotPublicSafety,xDeskQueries.hotChinaLocal,xDeskQueries.hotWorker,xDeskQueries.hotCourts,xDeskQueries.hotHealth,xDeskQueries.hotPublicNotices,xDeskQueries.hotReports,xDeskQueries.hotWire,xDeskQueries.hotCity,xDeskQueries.hotLabor,xDeskQueries.hotExtra,xDeskQueries.hotRegional,xDeskQueries.hotPublicService,xDeskQueries.hotOfficial,xDeskQueries.hotChineseMedia,xDeskQueries.hotSafety,xDeskQueries.hotLivelihood,xDeskQueries.hotTopics,xDeskQueries.hotViral,xDeskQueries.hotDiscipline]);
export const keywordGroups=new Set([xDeskQueries.hotCourts,xDeskQueries.hotHealth,xDeskQueries.hotPublicNotices,xDeskQueries.hotLabor,xDeskQueries.hotTopics,xDeskQueries.hotSafety,xDeskQueries.hotLivelihood,xDeskQueries.hotViral,xDeskQueries.hotDiscipline]);
export function freshQueryRotation(groups,attempted,now,maximum,refill=false){
 return leastRecentQueries(groups,attempted,groups.length).filter(q=>!refill||now-(Number(attempted[q])||0)>=30*60000).slice(0,maximum);
}

// A corroboration search must be about an already-collected X post. Search
// terms are literal fragments chosen from that post, not arbitrary syntax.
export function corroborationQuery(t,terms){
 if(!xOriginLead(t)||!Array.isArray(terms))return null;
 const source=t.text.normalize('NFKC').toLowerCase();
 const selected=[...new Set(terms.filter(x=>typeof x==='string').map(x=>x.normalize('NFKC').trim()).filter(x=>x.length>=2&&x.length<=30&&/^[\p{L}\p{N}\s.-]+$/u.test(x)&&source.includes(x.toLowerCase())))].slice(0,3);
 if(selected.length<2||selected.every(x=>x.length<4))return null;
 return selected.map(x=>'"'+x+'"').join(' ')+' -from:'+t.user+' -is:retweet -is:reply';
}

// Quoted X originals are background evidence. Do not accept unrelated
// expansion records, or relabel the quoted post as the current event.
export function quotedEvidenceRows(t,p){
 if(!xOriginLead(t)||String(p?.data?.id)!==String(t.id))return [];
 const author=p.includes?.users?.find(a=>a.id===p.data.author_id)?.username;
 if(String(author||'').toLowerCase()!==t.user.toLowerCase())return [];
 const quoted=new Set((p.data.referenced_tweets||[]).filter(x=>x.type==='quoted').map(x=>String(x.id)));
 return (p.includes?.tweets||[]).flatMap(x=>{
  const user=p.includes?.users?.find(a=>a.id===x.author_id)?.username;
  const lead={id:String(x.id),user,url:'https://x.com/'+user+'/status/'+x.id,text:x.note_tweet?.text||x.text,created_at:x.created_at};
  return quoted.has(lead.id)&&xOriginLead(lead)?[{url:lead.url,text:lead.text.slice(0,4000),x_source_created_at:lead.created_at,context_only:true}]:[];
 }).slice(0,2);
}
