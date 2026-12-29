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
export function domesticLocalStory(title) {
  return /安置房|房屋面积|城中村改造|购物商圈|二手房网签|消费品零售额|城市活力|城市持续活力|城市建设|文旅推介|旅游推介|灯饰|冰雪旅游|雨雪冰冻|雪地胎/.test(title)
    && !/中央政治局|中共中央|国务院|国家主席|习近平|全国人大|省委书记|部长|任免|落马|被查|被免职|受贿|出台新政/.test(title);
}
const FALL_ACTION = /接受(?:中央纪委国家监委|中央紀委國家監委|国家监委|國家監委|中央纪委|中央紀委)?(?:纪律审查和监察调查|紀律審查和監察調查|审查调查|審查調查|监察调查|監察調查|纪律审查|紀律審查)|被查(?!处|獲|获|封|扣|出|验|驗|询|詢|实|實|阅|閱)|落[马馬]|双开|雙開|双规|雙規|留置|开除党籍|開除黨籍|开除公职|開除公職|移送检察|移送檢察|审查起诉|審查起訴|取消待遇|取消享受|判处|判處|获刑|獲刑|宣判|无期徒刑|無期徒刑/;
const SENIOR_RANK = /副部[级級]|正部[级級]|中管[干幹]部|政治局(?:常委|委员|委員)|中央书记处|中央書記處|国务委员|國務委員|副总理|副總理|副省[长長]|(?:省委|自治[区區]党委|自治區黨委|(?:北京|上海|天津|重庆|重慶)市委)(?:原|前|现任|現任)?(?:副书记|副書記|书记|書記|常委)|(?<!副)(?:北京|上海|天津|重庆|重慶)市(?:原|前)?市[长長]|省[长長]|自治[区區](?:政府)?(?:原|前)?(?:副主席|主席)|(?:省委|政协|政協)(?:原|前)?副主席|(?:副部长|副部長|部长|部長)|国家[^，。；]{2,14}局(?:原|前)?(?:党组成员、|黨組成員、)?副局长|國家[^，。；]{2,14}局(?:原|前)?(?:黨組成員、)?副局長/;
const US_OFFICE = /特朗普|川普|美国总统|美國總統|副总统|副總統|万斯|萬斯|国务卿|國務卿|鲁比奥|魯比奧|州长|州長/;
export const US_LEADERSHIP_TERMS = ['特朗普','川普','美国总统','美國總統','副总统','副總統','万斯','萬斯','国务卿','國務卿','鲁比奥','魯比奧','最高法院','最高法','大法官','州长','州長','幕僚长','幕僚長','米勒','司法部长','司法部長','总检察长','總檢察長','财政部长','財政部長','国防部长','國防部長','战争部长','戰爭部長','内政部长','內政部長','农业部长','農業部長','商务部长','商務部長','劳工部长','勞工部長','卫生部长','衛生部長','住房部长','交通部长','能源部长','教育部长','退伍军人','退伍軍人','国土安全','國土安全','内阁'];
export const US_LEADERSHIP_FILTER = `(${US_LEADERSHIP_TERMS.map(term => `title.ilike.*${term}*`).join(',')})`;
function isUsCourtTitle(title) {
  if (/大法官|联邦最高法院|聯邦最高法院|美国最高法院|美國最高法院/.test(title)) return true;
  if (/最高法/.test(title) && !/[州省]最高法/.test(title)) return true;
  return /最高法院/.test(title) && !/[州省]最高法院/.test(title);
}
// 自动选稿沿用职级限制，编辑指定的中国政治案件可单独收录。
export function isChinaPolitical(row) {
  const title = String(row?.title || '').trim().slice(0, 160);
  if (/王华杰/.test(title) && /副市长/.test(title) && /跳楼/.test(title)) return true;
  if (!title || POLITICAL_NOISE.some(term => title.includes(term)) || domesticLocalStory(title)) return false;
  if (/传闻|傳聞|传言|傳言|网传|網傳|突传|突傳|未[经經][证證][实實]|谣言|謠言|传达学习|学习贯彻|讲话摘录|读后感|纪念文集|宣传片|大秘|前秘书|回忆录|引发热烈反响|学习.{0,12}重要指示|金色相框|学习笔记/.test(title)) return false;
  if (row?.category_name === "中国政治" && row?.topic_key === "china-politics-editor" && FALL_ACTION.test(title)) return true;
  if (/(?:县委|縣委|镇长|鎮長|乡长|鄉長|副厅|副廳|厅长|廳長|处级|處級|街道办|村主任|副行长|副行長|人大(?:常委会)?(?:原|前)?(?:党组成员、)?副主任)/.test(title)) return false;
  if (/(?:市|县|區|区)委(?:常委、|常委，)?(?:组织|組織|宣传|宣傳|统战|統戰)部/.test(title) && !/省委|政治局|中央纪委|中央紀委/.test(title)) return false;
  if (/(?:公司|股份|实际控制人|實際控制人|内幕交易|內幕交易|董事长|董事長|总经理|總經理)/.test(title) && !/省委|部长|部長|政治局|副部|中管|中央纪委|中央紀委/.test(title)) return false;
  if (/(?:美国|美國|英国|英國|日本|韩国|韓國|印度|台湾|台灣|臺灣|加拿大|澳大利亚|澳大利亞|法国|法國|德国|德國|俄罗斯|俄羅斯|尼日利亚|尼日利亞)/.test(title) && !/中国|中國|中共|中央纪委|中央紀委/.test(title)) return false;
  const brief = `${title} ${String(row?.summary || '').slice(0, 240)} ${String(row?.content || '').slice(0, 500)}`;
  const warned = /中央纪委|中央紀委|国家监委|國家監委/.test(title) && /警告|处分|處分|问责|問責/.test(title) && /副部|省委副书|省委副書|自治区党委副书|自治區黨委副書|中管/.test(brief);
  if (officialCase(title) || warned) return true;
  if (!FALL_ACTION.test(title)) return false;
  return SENIOR_RANK.test(brief);
}
// 美国时政收总统、副总统、国务卿、最高法院、州长、白宫幕僚长、司法部长和内阁各部部长。州最高法院不算联邦最高法。众议院领袖和不点名部长的部门动态不收。中国职务不得借同名部长混入。
const US_CABINET_CLEAR = /白宫幕僚长|白宮幕僚長|幕僚长米勒|幕僚長米勒|(?:斯蒂芬|史蒂芬)·?米勒|(?:国土安全|國土安全)(?:部)?部长|(?:国土安全|國土安全)(?:部)?部長|(?:退伍军人|退伍軍人)(?:事务|事務)?(?:部)?部长|(?:退伍军人|退伍軍人)(?:事务|事務)?(?:部)?部長|战争部长|戰爭部長|总检察长|總檢察長/;
const US_CABINET_SHARED = /(?:财政|財政|国防|國防|司法|内政|內政|农业|農業|商务|商務|劳工|勞工|卫生|衛生|住房|交通|运输|運輸|能源|教育)(?:部)?部长|(?:财政|財政|国防|國防|司法|内政|內政|农业|農業|商务|商務|劳工|勞工|卫生|衛生|住房|交通|运输|運輸|能源|教育)(?:部)?部長|内阁部长|內閣部長/;
function usCabinetTitle(title){
  if(/中国|中國|中共|中央纪委|中央紀委|省委|国务院|國務院|省长|省長|市委|审查调查|審查調查|被查|答记者问|答記者問/.test(title)&&!/美国|美國|白宫|白宮|特朗普|川普/.test(title))return false;
  if(US_CABINET_CLEAR.test(title))return true;
  return US_CABINET_SHARED.test(title)&&/美国|美國|白宫|白宮|特朗普|川普|部长|部長/.test(title);
}
export function isUsLeadership(row) {
  const title = String(row?.title || '').trim().slice(0, 180);
  if (!title || /网传|網傳|传闻|傳聞|传言|傳言|未经证实|未經證實/.test(title)) return false;
  if (/尼日利亚|尼日利亞|法国总统|法國總統|英国首相|日本首相|韩国总统|韓國總統|印度总理|俄罗斯总统|俄羅斯總統|乌克兰总统|以色列总理|伊朗总统|巴西总统|墨西哥总统|加拿大总理/.test(title) && !US_OFFICE.test(title) && !isUsCourtTitle(title) && !usCabinetTitle(title)) return false;
  return US_OFFICE.test(title) || isUsCourtTitle(title) || usCabinetTitle(title);
}
export function seniorLead(value) {
  const lead=String(value||'').trim().slice(0,160);
  if (/\bChina (?:has )?(?:replaced|appointed|dismissed)\b.{0,85}\b(?:provincial governor|party (?:secretary|chief)|top official in (?:Beijing|Shanghai|Tianjin|Chongqing))\b/i.test(lead) && !/rumou?r|unconfirmed/i.test(lead)) return true;
  return isChinaPolitical({title:lead}) || (/\b(?:Xi Jinping|Li Qiang|Wang Yi|Zhao Leji|Wang Huning|Cai Qi|Ding Xuexiang|Zhang Youxia)\b.{0,65}\b(?:meets?|met|arrives?|visits?|visited|attends?|attended|chairs?|announces?|appoints?|spoke|held talks|signs?|dismissed|sentenced)\b/i.test(lead) && !/rumou?r|unconfirmed|urges?|calls on|critici[sz]/i.test(lead));
}
export const XI_TERMS = ['习近平','習近平'];
export const POLITICS_VIEWS = {
  investigation: {label:'审查落马', terms:['被查','审查调查','落马','留置','双规']},
  discipline: {label:'双开处分', terms:['双开','开除党籍','开除公职','警告','处分']},
  prosecution: {label:'移送判决', terms:['审查起诉','移送','判刑','获刑','宣判','取消待遇']}
};
export function termFilter(terms) { return `(${terms.flatMap(term => [`title.ilike.*${term}*`,`summary.ilike.*${term}*`]).join(',')})`; }
const CHINA_FALL_TERMS = ['落马','落馬','被查','审查调查','審查調查','双开','雙開','双规','雙規','留置','开除党籍','開除黨籍','开除公职','開除公職','审查起诉','審查起訴','取消待遇','党内警告','黨內警告','无期徒刑','無期徒刑','宣判','获刑','獲刑'];
const CHINA_RANK_TERMS = ['省委书记','省委副书记','省委常委','省委原','省长','副省长','部长','副部长','中央纪委','国家监委','副部','政治局','政协副主席','政协原副主席','副主席','副局长','纪检组','中管','自治区','市委原常委','重庆市委'];
export const POLITICS_FILTER = `(category_name.eq.中国政治,metadata->>china_politics_eligible.eq.true,and(or(${CHINA_FALL_TERMS.map(term => `title.ilike.*${term}*`).join(',')}),or(${CHINA_RANK_TERMS.map(term => `title.ilike.*${term}*`).join(',')})))`;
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
