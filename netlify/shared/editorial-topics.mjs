import {officialCase} from './official-case.mjs';
import {chinaPersonNames,findChinaPeople} from './china-person-registry.mjs';
// Topic membership never changes the article's primary category or canonical URL.
export const POLITICS_TERMS = ['习近平','習近平','李强','李強','赵乐际','趙樂際','王沪宁','王滬寧','蔡奇','丁薛祥','李希','张又侠','張又俠','薄熙来','薄熙來','王岐山','胡春华','胡春華','中央政治局','政治局常委','中央军委','中央軍委','中央纪委','中央紀委','国家监委','國家監委','中共中央','国务院','國務院','全国人大','全國人大','全国政协','全國政協','省委书记','省委書記','市委书记','市委書記','党委书记','黨委書記','官员','官員','省长','省長','市长','市長','部长','部長','军委','軍委','军队','軍隊','解放军','解放軍','上将','上將','中将','中將','统战部','統戰部','组织部','組織部','政法委','中共'];
export const POLITICAL_EVENTS = ['任命','任免','免职','免職','调任','調任','调离','調離','履新','接任','撤职','撤職','卸任','提名','当选','當選','被查','调查','調查','审查','審查','双开','雙開','落马','落馬','开除','開除','受贿','受賄','判刑','宣判','政变','政變','兵变','兵變','夺权','奪權','权力','權力','失势','失勢','清洗','整肃','整肅','派系','政坛','政壇','内斗','內鬥','政治斗争','政治鬥爭','传闻','傳聞','传言','傳言','辟谣','闢謠','否认','否認','拘押','软禁','軟禁','去世','逝世','病危','健康','死亡','会见','會見','访问','訪問','访美','訪美','出席','讲话','講話','会议','會議','全会','全會','缺席','露面','公开活动','公開活動','改革','机构','機構','批评','批評','表态','表態','指控','公开信','公開信','声明','聲明','共识','共識'];
const POLITICAL_NOISE = ['招募','欢迎活动','歡迎活動','欢迎队伍','歡迎隊伍','接机','接機','观光','觀光','抽奖','抽獎','购物','購物','美食','演唱会','演唱會','餐馆','餐館','餐厅','餐廳','超市','欠薪','校园','校園','毕业生补贴','畢業生補貼'];
// Watch names are subjects, not an assertion about their current office or faction.
export const CHINA_LEADERS = chinaPersonNames();
const SENIOR_ROLES = /(?:中央)?政治局(?:常委|委员|委員)|中央(?:书记处书记|書記處書記|军委(?:副?主席|委员)|軍委(?:副?主席|委員)|办公厅主任|辦公廳主任)|省委(?:原)?(?:书记|書記|常委(?!会|會))|(?<!副)省[长長]|省政[协協](?:原)?副?主席|自治[区區](?:党委书记|黨委書記|政府)?(?:原)?副?主席|自治[区區](?:党委书记|黨委書記)|(?:北京|上海|天津|重庆|重慶)市委(?:原)?(?:书记|書記|常委(?!会|會))|(?:北京|上海|天津|重庆|重慶)市[长長]|正部[级級]官[员員]/;
const MINISTRY_HEAD = /(?:外交部|国防部|國防部|教育部|财政部|財政部|公安部|国家安全部|國家安全部|司法部|商务部|商務部|应急管理部|應急管理部|交通运输部|交通運輸部|农业农村部|農業農村部|民政部|工业和信息化部|工業和信息化部|自然资源部|自然資源部|生态环境部|生態環境部|住房和城乡建设部|住房和城鄉建設部|人力资源和社会保障部|人力資源和社會保障部|水利部|文化和旅游部|文化和旅遊部|退役军人事务部|退役軍人事務部|科学技术部|科學技術部)(?:原|前|现任|現任)?(?:党委书记、|黨委書記、|党组书记、|黨組書記、)?(?:部长|部長|(?:中共)?党组书记)|(?:国家发展改革委|國家發展改革委|国家卫健委|國家衛健委|国家民族事务委员会|國家民族事務委員會)(?:原|前|现任|現任)?主任|中国人民银行行长|中國人民銀行行長|中国(?:证券监督管理委员会|证监会)(?:原)?主席|中國(?:證券監督管理委員會|證監會)(?:原)?主席/;
export function hasChinaSeniorSubject(text) {
 return findChinaPeople(text).length > 0 || SENIOR_ROLES.test(text) || MINISTRY_HEAD.test(text) || /(?:中国|中國)(?:原|前任|现任|現任)?(?:国防|國防|外交|公安|财政|財政)?(?:部长|部長)/.test(text);
}
// Only a political subject and a political action in the headline can add a
// second section. Names embedded in addresses and background are not subjects.
export function domesticLocalStory(title) {
  return /安置房|房屋面积|城中村改造|购物商圈|二手房网签|消费品零售额|城市活力|城市持续活力|城市建设|文旅推介|旅游推介|灯饰|冰雪旅游|雨雪冰冻|雪地胎/.test(title)
    && !/中央政治局|中共中央|国务院|国家主席|习近平|全国人大|省委书记|部长|任免|落马|被查|被免职|受贿|出台新政/.test(title);
}
const OFFICIAL_ACTION = /监誓|監誓|会[谈晤见]|會[談晤見]|晤谈|通电话|通話|通话|举行会|舉行會|出席|主持|发表|發表|致电|致電|致辞|致辭|致信|签署|簽署|访问|訪問|出访|出訪|[访訪][美英法俄日德韩韓]|抵达|抵達|启程|离京|返京|考察|调研|調研|视察|視察|作出(?:重要)?指示|下令|宣布|表态|表態|公开活动|公開活動|交谈|呼吁|履新|任免|任命|当选|當選|调任|調任|出任|接任|辞职|辭職|卸任|免职|免職|撤职|撤職|罢免|罷免|被查|接受.{0,8}[审審調调]查|立案审查|立案調查|落[马馬]|双开|雙開|开除|開除|被起诉|被判|获刑|判刑|宣判|受[贿賄]案.{0,5}(?:开庭|受审|一审)|去世|逝世/;
export function isChinaPolitical(row) {
  const title = String(row?.title || '').trim().slice(0,160);
  if (!title || POLITICAL_NOISE.some(term=>title.includes(term)) || domesticLocalStory(title)) return false;
  if (/传闻|傳聞|传言|傳言|网传|未[经經][证證][实實]|谣言|传达学习|学习贯彻|讲话摘录|读后感|纪念文集|宣传片|大秘|前秘书|回忆录|引发热烈反响|学习.{0,12}重要指示|金色相框|学习笔记/.test(title)) return false;
  if(/(?:县委|镇长|乡长|派驻纪检组组长|副厅长|街道办主任|村主任|公司经理|民警)李强/.test(title)&&!/国务院总理李强/.test(title))return false;
  if(officialCase(title))return true;
  if (/中央纪委|中共中央纪委|国家监委|國家監委/.test(title) && /处分|處分|警告|问责|問責|双开|雙開|开除|開除|被查|落马|落馬|审查起诉|審查起訴/.test(title)) return true;
  const brief = `${title} ${String(row?.summary || '').slice(0, 240)}`;
  if (/副部级|副部級|副省长|副省長|自治区党委副书记|自治區黨委副書記|省委副书记|省委副書記|中管干部|中管幹部/.test(brief) && /处分|處分|警告|被查|落马|落馬|双开|雙開|开除|開除|审查起诉|審查起訴|取消待遇|取消享受|移送检察|移送檢察/.test(title)) return true;
  if (/纪委|紀委|监委|監委/.test(brief) && /处分|處分|警告|被查|落马|落馬|双开|雙開|开除|開除|审查起诉|審查起訴|取消待遇|取消享受|移送检察|移送檢察|问责|問責/.test(title) && !/公司|股份|实际控制人|實際控制人|内幕交易|內幕交易/.test(title)) return true;
  const names=findChinaPeople(title).flatMap(p=>p.aliases).filter(n=>title.includes(n));
  const targets=names.map(name=>[title.indexOf(name),name.length]);
  // Foreign ministers and organizations alone cannot identify a Chinese official.
  const role=title.match(SENIOR_ROLES);
  if(role)targets.push([role.index,role[0].length]);
  if(!/美国|美國|英国|英國|日本|韩国|韓國|印度|台湾|台灣|臺灣|加拿大|澳大利亚|法国|德国|俄罗斯|以色列|特朗普|川普/.test(title)||/中国|中國|中共/.test(title)){
    const minister=title.match(MINISTRY_HEAD)||title.match(/中[国國](?:原|前任|现任|現任)?(?:国防|國防|外交|公安|财政|財政)?部[长長]/);
    if(minister)targets.push([minister.index,minister[0].length]);
  }
  return targets.some(([index,len])=>{
    const before=title.slice(0,index), after=title.slice(index+len).split(/[。！？；，,：:\n]/,1)[0];
    if(/(?:批评|批評|质疑|回顾|评价|谈论|赞扬|反对|解读|学习|纪念|呼吁|要求|敦促|邀请|希望|期待|模仿|抗议)(?:中国国家主席)?$/.test(before) ||
       /^(?:的(?:家人|妻子|女儿|儿子|亲属|秘书|讲话|政策)|时代|思想|语录|政策|曾经|曾在)/.test(after))return false;
    return OFFICIAL_ACTION.test(after.slice(0,34)) || /(?:当选|當選)(?:为|為)?(?:中共)?[\u4e00-\u9fff]{0,4}$|(?:兼任|接任|出任|获任|任命|罢免|免去|开除|起诉|撤销)(?:.{0,8})$|[^主副现时责前]任$/.test(before);
  });
}
export function seniorLead(value) {
  const lead=String(value||'').trim().slice(0,160);
  if (/\bChina (?:has )?(?:replaced|appointed|dismissed)\b.{0,85}\b(?:provincial governor|party (?:secretary|chief)|top official in (?:Beijing|Shanghai|Tianjin|Chongqing))\b/i.test(lead) && !/rumou?r|unconfirmed/i.test(lead)) return true;
  return isChinaPolitical({title:lead}) || (/\b(?:Xi Jinping|Li Qiang|Wang Yi|Zhao Leji|Wang Huning|Cai Qi|Ding Xuexiang|Zhang Youxia)\b.{0,65}\b(?:meets?|met|arrives?|visits?|visited|attends?|attended|chairs?|announces?|appoints?|spoke|held talks|signs?|dismissed|sentenced)\b/i.test(lead) && !/rumou?r|unconfirmed|urges?|calls on|critici[sz]/i.test(lead));
}
export const XI_TERMS = ['习近平','習近平'];
export const POLITICS_VIEWS = {
  leadership: {label:'领导人动态', terms:['习近平','習近平','李强','李強','赵乐际','趙樂際','王沪宁','王滬寧','蔡奇','丁薛祥','李希','张又侠','張又俠','总书记','常委','总理','主席']},
  appointments: {label:'人事任免', terms:['任命','免职','任免','履新','接任','撤职','辞职','卸任','提名','当选','被查','调查','双开','落马']},
  analysis: {label:'政治观察', terms:['分析','评论','观察','解读']}
};
export function termFilter(terms) { return `(${terms.flatMap(term => [`title.ilike.*${term}*`,`summary.ilike.*${term}*`]).join(',')})`; }
export const POLITICS_FILTER = `(category_name.eq.中国政治,metadata->>china_politics_eligible.eq.true,and(or(${[...new Set([...POLITICS_TERMS,'中央办公厅','中央辦公廳','正部级','正部級'])].map(term => `title.ilike.*${term}*`).join(',')}),${POLITICAL_NOISE.map(term => `title.not.ilike.*${term}*`).join(',')}))`;
export const XI_FILTER = termFilter(XI_TERMS);
export const ICE_FILTER = '(topic_key.eq.ice,category_name.eq.ICE,category_name.eq.ICE执法动态,category_name.eq.ICE执法,category_name.eq.ICE执法追踪,category_name.eq.ICE新闻,category_name.eq.驱逐快报)';
export const CRIME_FILTER = '(category_name.eq.美国警情,and(category_name.in.(ICE执法与警情,美国执法与警情,ICE与警情),or(primary_section.eq.us-crime,primary_section.eq.crime),or(topic_key.is.null,topic_key.neq.ice)))';
export const ENFORCEMENT_FILTER = `(${ICE_FILTER.slice(1, -1)},category_name.eq.美国警情,category_name.eq.美国执法与警情,category_name.eq.ICE与警情,category_name.eq.ICE执法与警情)`;
export function editorialTopics(row) {
  const text = `${row?.title || ''} ${row?.summary || row?.excerpt || ''}`;
  const topics = [];
  if (isChinaPolitical(row)) topics.push('china-politics');
  if (XI_TERMS.some(term => text.includes(term))) topics.push('xi');
  return topics;
}
export function politicalSections(row) {
  const topics = editorialTopics(row);
  return ['中国热门头条', ...(topics.includes('china-politics') ? ['中国政治'] : []), ...(topics.includes('xi') ? ['习近平专题'] : [])];
}

// Midterm hub is a collection; source categories and article URLs stay intact.
export const ELECTION_TERMS = ['中期选举','中期選舉','初选','选战','参院战','选情','控制权争夺','关键战场','选区重划','邮寄选票','选民登记'];
export const ELECTION_FILTER = `(topic_key.eq.election,and(or(category_name.eq.美国时政,topic_key.eq.trump,topic_key.eq.ice),or${termFilter(ELECTION_TERMS)}))`;
