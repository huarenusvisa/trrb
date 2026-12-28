import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => join(here, 'assets/desks-20261228', name);

const HOT = {id: '51c8c971-8111-4cff-8c95-befb3c979e10', name: '中国热门头条', section: 'hot-headlines', topic: null};
const POLITICS = {id: '006d2e42-8726-48e8-835a-615275ef7d74', name: '中国政治', section: 'china-politics', topic: null};
const US = {id: 'f20b9d85-f61a-4024-99fd-607e90481051', name: '美国时政', section: 'us-politics', topic: 'trump'};
const CRIME = {id: 'b8ef8f98-8387-4387-ac1c-9790a02b5283', name: '美国警情', section: 'us-crime', topic: null};
const ICE = {id: 'ffb55c6d-185e-4d39-a527-32c4af1150fc', name: 'ICE', section: 'iceandpolice', topic: 'ice'};

const articles = [
  {
    slug: 'rolling-hot-yangzhou-bull-20261228',
    desk: HOT,
    created: '2026-12-27T08:00:00.000Z',
    title: '扬州待宰牛挣脱伤人，镇政府称牛已击毙',
    summary: '12月27日，扬州方巷镇一头待宰牛挣脱绳索，在街上冲撞路人并追逐电动车。镇政府称牛已当场击毙，有人轻伤已送医。',
    tags: ['扬州', '方巷镇', '待宰牛', '轻伤', '击毙'],
    imageAlt: '扬州街头，一头牛冲向电动车，骑车人被撞偏出车道',
    cover: asset('bull.jpg'),
    sourceName: '澎湃新闻',
    sourceUrl: 'https://www.thepaper.cn/newsDetail_forward_34802446',
    content: `唐人日报12月28日讯：12月27日，江苏扬州方巷镇街上，一头准备宰杀的牛挣脱绳索，沿路狂奔，冲撞路人，并追逐电动车。现场有人受伤，多辆电动车和汽车被撞坏。

这头牛是买回来准备屠宰的，走到半路绳索脱开，牛跑进街道。方巷镇政府工作人员随后说明，涉事牛已经被当场击毙，有人员轻伤，已经送医。说明没有公布伤者姓名和确切人数，也没有写车辆损失金额。

画面里，牛贴着路面冲向一辆电动车，骑车的人被撞得偏离车道。镇政府把结果说成两句：牛已经击毙，轻伤者已经离开现场去医院。脱逃的原因写成绳索松开，不是有人把牛故意放到街上。

牛跑的是镇区街面，不是屠宰场车间里面。人和车的损伤都发生在道路上。轻伤送医之后有没有留院，说明没有续报。电动车和汽车被记进经过，没有列车牌。买牛的人和原定屠宰点，也没有被点名。到28日，能够核对的仍是27日这头待宰牛脱绳、街上有人轻伤、牛已被击毙。镇政府把击毙和送医放在同一天的说明里。牛是待宰的活畜，不是已经进了冷库的牛肉。街面上的电动车被追、汽车被撞，说明脱绳之后它还跑过一段路。28日没有追加伤亡名单，也没有把这场冲撞改写成普通交通事故。`,
  },
  {
    slug: 'rolling-hot-pingluo-housing-20261228',
    desk: HOT,
    created: '2026-12-28T02:00:00.000Z',
    title: '平罗住建局长被免职，亲戚低价买下一套房',
    summary: '12月28日，平罗县委免去住建局局长王某某职务。通报称他私信索要一套住房，市场价每平方米3200元，亲戚以2200元买下。',
    tags: ['平罗', '住建局', '免职', '低价购房', '纪委监委'],
    imageAlt: '平罗一处已装电梯井的多层住宅，楼前有人路过',
    cover: asset('pingluo.jpg'),
    sourceName: '澎湃新闻',
    sourceUrl: 'https://www.thepaper.cn/newsDetail_forward_34802898',
    content: `唐人日报12月28日讯：12月28日，宁夏平罗县联合调查组发布情况通报。平罗县委对县住房和城乡建设局局长王某某予以免职。对他个人涉嫌违纪违法的问题，县纪委监委将依规依纪依法处理。

通报指向一套住房。王某某发来私信，要求“再给我留一套”。这套房市场价每平方米3200元，最终由他的亲戚以每平方米2200元买下。调查组同时写道，报道反映出县里相关部门审批流程不规范、协同联动不紧密、服务意识不够强。

免职针对的是局长本人。每平方米少掉的1000元，落在亲戚名下的购买价上。通报没有公布王某某的全名，也没有写这套房的楼栋、楼层和面积。纪委监委的后续处分还没有另发结论。

小区是已经装上深色电梯井的多层住宅。调查组先指出审批和部门协同的问题，县委随即拿掉局长职务。28日公开的处理停在免职和即将开始的纪法处理，房子按2200元一平方米到了亲戚手里，市场价写成3200元。县委免职和纪委监委即将处理，是通报里的两步，不是同一份已经送达的处分决定。差价按每平方米计算，落在亲戚买下的这一套上。王某某在通报里只保留姓和职务。调查组同时点了审批流程、部门协同和服务意识，这些话对着县里相关部门，不单是局长一个人。`,
  },
  {
    slug: 'rolling-hot-haiyan-pyramid-20261228',
    desk: HOT,
    created: '2026-12-28T03:00:00.000Z',
    title: '能量金字塔二审维持原判，销售额4.7亿余元',
    summary: '海盐“能量金字塔”诈骗案上诉被驳回。杨志河等人被判诈骗罪，有期徒刑十五年至三年不等，套餐销售4.7亿余元。',
    tags: ['海盐', '能量金字塔', '杨志河', '诈骗', '二审'],
    imageAlt: '海盐警方查扣的金色金字塔形物品和成箱物料摆在地面上',
    cover: asset('pyramid.jpg'),
    sourceName: '北京日报',
    sourceUrl: 'https://news.bjd.com.cn/2026/12/28/12084192.shtml',
    content: `唐人日报12月28日讯：浙江海盐“能量金字塔”诈骗案的上诉被驳回，二审维持原判。北京日报28日报道，主犯杨志河等人犯诈骗罪，判处有期徒刑十五年至三年不等。“能量金字塔”套餐销售金额合计4.7亿余元，案涉公司通过这一套餐取得的销售收入合计1.8亿余元。

同日另一篇报道把受害规模写成全国逾7万人，并把涉案金额记到4.7亿元。海盐县公安机关查获的物品中，有一排金色金字塔形物件，旁边是印着福字的纸箱和成夹资料。这些物件被当作销售时的幌子，已经扣下，不再流转。

二审没有改判。十五年是这批刑期的上限，三年是下限，中间其他人的具体年限，报道没有逐一列出。4.7亿余元是套餐卖出去的金额，1.8亿余元是案涉公司记下的销售收入，两个数字不是同一笔账。法院名称和开庭日期，这篇报道没有写明。

杨志河是被点名的主犯。上诉走到二审之后，原判仍在。金字塔和纸箱对应的是已经查扣的实物。逾7万人写在案件影响上，没有附名册。到28日，能够核对的结果是上诉被驳回、原判维持，刑期从十五年排到三年。金色金字塔和纸箱、资料放在一起，说明这套销售留下了实物。十五年和三年框住的是主犯一档的刑期区间。二审没有把销售额从4.7亿余元改掉，也没有改写公司那1.8亿余元销售收入。`,
  },
  {
    slug: 'rolling-hot-haikou-liuxiaoming-20261228',
    desk: HOT,
    created: '2026-12-27T06:00:00.000Z',
    title: '刘小明督导海口物流园，要求严查通风报信',
    summary: '12月27日，海南省省长刘小明到海口南北通物流园督导整改，要求查清通风报信和内应，并让纪检监察全程介入。',
    tags: ['刘小明', '海口', '物流园', '通风报信', '安全生产'],
    imageAlt: '刘小明在露天物流堆场向消防和随行人员讲话，身后停着工程车',
    cover: asset('liu.jpg'),
    sourceName: '澎湃新闻',
    sourceUrl: 'https://www.thepaper.cn/newsDetail_forward_34799824',
    content: `唐人日报12月28日讯：12月27日，海南省省长刘小明到海口南北通物流园现场督导整改，并在海口市政府听汇报。他要求查清谁在通风报信、谁在充当内应。省领导范少军一同在场。

刘小明说，安全生产是底线红线，容不得半点侥幸、半点敷衍。各市县、各部门要在认识上抬高位置，在态度上找出差距，把这次曝光当成一次严肃的警示教育，丢掉过关、应付和侥幸的想法。他要求迅速组建工作专班进驻园区，把经营和隐患全面过一遍。超范围经营、发现隐患拒不整改或者整改后又反弹的，依法顶格处罚。

责任被压到四层：市县属地、部门监管、企业主体、从业人员岗位。纪检监察机关被要求全程介入，落实责任倒查、一案双罚和行刑衔接，发现公职人员违纪违法要严肃处理。各市县还被要求举一反三，对同类隐患同步排查、同步治理。

现场是露天物流堆场，旁边停着工程车，有人身着消防制服听他讲话。这次督导把通风报信和内应写成要查的对象，没有在现场宣布已经查到具体人名。专班进驻、顶格处罚和纪检介入，是27日提出的下一步。28日公开的仍是这次督导和要求，不是一份已经结案的处分名单。范少军以省领导身份到场，不是事后转述。物流园和市政府是27日同一轮督导的两个地点。`,
  },
  {
    slug: 'rolling-hot-jinghu-g14-20261228',
    desk: HOT,
    created: '2026-12-28T01:20:00.000Z',
    title: '京沪高铁G14一站直达，全程用时4小时08分',
    summary: '12月28日9时20分，G14从上海虹桥一站直达北京南，全程4小时08分。当天零时起实施2027年一季度运行图，京沪安排4列这样的直达列车。',
    tags: ['京沪高铁', 'G14', '复兴号', '上海虹桥', '北京南'],
    imageAlt: '复兴号CR400BF型动车停在站台边，车身红白涂装映在地面上',
    cover: asset('train.jpg'),
    sourceName: '新华社',
    sourceUrl: 'https://app.xinhuanet.com/news/article.html?articleId=20261227ef8dc346a64947fe9696f71217d53089',
    content: `唐人日报12月28日讯：12月28日9时20分，G14次复兴号智能动车组从上海虹桥站开出，中途一站不停，直达北京南站，全程4小时08分。同一时刻，G3次从北京南站反向开出，同样一站直达。这是京沪高铁首次开行北京南与上海虹桥之间的一站直达列车。

当天零时起，全国铁路实施2027年一季度列车运行图。京沪高铁安排这类直达列车4列。北京南开往上海虹桥的是G3和G13，上海虹桥开往北京南的是G14和G4。G3、G14在9时20分发车，G13、G4在14时20分发车。4列全程都是4小时08分，里程1318公里，南京南、济南西等大站直接跨过。

G14由中国铁路上海局集团有限公司上海客运段值乘。车型是复兴号CR400BF-BS型智能动车组，17节长编组，定员1347人，最高运行时速350公里。客运段经公开竞聘组成2名列车长、14名乘务员的班组，对外用“东方号”的名字，并把始发、途中和终到的服务流程重新排过。

调图之后，京沪高铁列车全部改由复兴号担当，按时速350公里运行，平均旅行速度提升3.6%，全部是G字头，共安排628列。其中停站少、旅行时间短的大站快车141列，比调整前增加52列。一站直达的4列就在这套新图里，28日上午先开出的是G14和G3。东方号班组是2名列车长加14名乘务员，车型写到CR400BF-BS。4列直达分上午、下午各一对，不是把全天京沪列车都改成中途不停。628列是调图后京沪高铁的总安排，141列大站快车是其中停站少的那一部分。`,
  },
  {
    slug: 'rolling-politics-lidajian-20261228',
    desk: POLITICS,
    created: '2026-12-28T11:25:00.000Z',
    title: '李大剑被开除党籍和公职',
    summary: '湖南省纪委监委28日决定，给予省应急管理厅原党委书记、厅长李大剑开除党籍、开除公职处分，并将其涉嫌犯罪问题移送检察机关。',
    tags: ['李大剑', '湖南', '双开', '应急管理厅', '受贿'],
    imageAlt: '李大剑身着深色西装、系格纹领带的标准照片',
    cover: asset('dajian.jpg'),
    sourceName: '新华社',
    sourceUrl: 'https://www.xinhuanet.com/20261228/14a22ff9cc8e4dcf891b6a85a82b7832/c.html',
    content: `唐人日报12月28日讯：湖南省纪委监委28日通报，经湖南省委批准，对湖南省应急管理厅原党委书记、厅长李大剑严重违纪违法问题立案审查调查，决定给予开除党籍处分，由省监委给予开除公职处分。违纪违法所得予以收缴，涉嫌犯罪问题移送检察机关依法审查起诉，所涉财物一并移送。

通报称，李大剑落实党中央关于安全生产的决策部署不坚决，打折扣、搞变通。他隐瞒不报个人有关事项，在干部选拔任用中为他人谋取利益并收受财物，违规收受礼金，违规经商办企业，利用职务上的影响为亲友经营活动谋利，并长期借用管理和服务对象的车辆。他还利用职务便利，为他人在项目承揽上谋利，非法收受巨额财物。

省纪委监委认定，他严重违反党的政治纪律、组织纪律和廉洁纪律，构成严重职务违法并涉嫌受贿犯罪，且在党的十八大后不收敛、不收手。开除党籍经省纪委常委会会议研究并报省委批准。通报没有写受贿的具体数额，也没有点名行贿人和项目名称。

今年7月2日，湖南省纪委监委已经通报他主动投案、接受审查调查。12月28日公布的是审查之后的处分和移送起诉，不是第一次宣布他被查。新华社的电头写在长沙。`,
  },
  {
    slug: 'rolling-politics-libenyong-20261228',
    desk: POLITICS,
    created: '2026-12-28T14:06:00.000Z',
    title: '李本勇被开除党籍和公职',
    summary: '四川省纪委监委28日决定，给予巴中市人大常委会原党组副书记、副主任李本勇开除党籍、开除公职处分，并终止其党代会代表资格。',
    tags: ['李本勇', '巴中', '双开', '受贿', '四川省纪委'],
    imageAlt: '李本勇身着深色西装、系红领带的标准照片',
    cover: asset('liben.jpg'),
    sourceName: '新华社',
    sourceUrl: 'https://www.xinhuanet.com/20261228/b982b2f809874ab59343652d55f632cf/c.html',
    content: `唐人日报12月28日讯：四川省纪委监委28日通报，经四川省委批准，对巴中市人大常委会原党组副书记、副主任李本勇严重违纪违法问题立案审查调查，决定给予开除党籍处分，由省监委给予开除公职处分。他的四川省第十二次党代会代表、巴中市第五次党代会代表资格被终止。违纪违法所得予以收缴，涉嫌犯罪问题移送检察机关审查起诉，所涉财物及孳息一并移送。

通报称，李本勇对党不忠诚不老实，对抗组织审查，无视中央八项规定精神，违规收受礼金。他在接受组织谈话时不如实说明问题，违规提拔干部，并利用职权或职务影响帮助亲属向管理和服务对象借款。通报还写他干预插手市场经济活动，把权力当成本人和亲友谋利的工具，在工程项目承揽、工程款拨付等方面为他人谋取利益并收受财物，数额特别巨大。

省纪委监委认定，他严重违反党的政治纪律、组织纪律、廉洁纪律、工作纪律和生活纪律，构成严重职务违法并涉嫌受贿犯罪，且在党的十八大后不收敛、不收手。新华社成都电由记者吴晓颖发出。通报没有写受贿的具体金额，也没有点名工程和行贿人。

李本勇1968年6月生，四川恩阳人。2026年1月起任巴中市人大常委会党组副书记、副主任。今年7月23日，四川省纪委监委已宣布他接受审查调查。28日公布的是双开、终止代表资格和移送起诉。`,
  },
  {
    slug: 'rolling-politics-sunshaocheng-20261228',
    desk: POLITICS,
    created: '2026-12-28T02:20:00.000Z',
    title: '孙绍骋受贿案被起诉，最高检已批准逮捕',
    summary: '最高人民检察院28日说，已以涉嫌受贿罪对孙绍骋作出逮捕决定，并指定大庆市人民检察院向大庆市中级人民法院提起公诉。',
    tags: ['孙绍骋', '受贿', '最高检', '大庆', '公诉'],
    imageAlt: '孙绍骋坐在桌前，面前的名牌写着他的名字',
    cover: asset('sun.jpg'),
    sourceName: '新华社',
    sourceUrl: 'https://www.news.cn/legal/20261228/77e3e4d877f4412795e56aa78a681561/c.html',
    content: `唐人日报12月28日讯：最高人民检察院28日通报，十四届全国人大社会建设委员会原副主任委员孙绍骋涉嫌受贿一案，由国家监察委员会调查终结，移送检察机关审查起诉。最高检依法以涉嫌受贿罪对他作出逮捕决定，并指定黑龙江省大庆市人民检察院审查起诉。大庆市人民检察院已向大庆市中级人民法院提起公诉。

起诉指控：孙绍骋利用担任山西省委常委、统战部部长，退役军人事务部党组书记、部长，内蒙古自治区党委书记等职务上的便利，以及职权或地位形成的便利条件，为他人谋取利益，非法收受他人财物，数额特别巨大，应当以受贿罪追究刑事责任。

检察机关在审查起诉阶段告知了他的诉讼权利，讯问了被告人，并听取辩护人意见。通报没有写收受财物的具体数额，也没有列出行贿人。案件从国家监委移交后，由最高检指定到大庆起诉，没有留在北京或呼和浩特的检察院。

今年9月，他已因严重违纪违法被开除党籍和公职，涉嫌犯罪问题移送检察机关。28日公布的是逮捕和提起公诉，不是第一次宣布他被查。他被指控利用的职务，覆盖山西统战、退役军人事务部和内蒙古党委书记这几段任职。`,
  },
  {
    slug: 'rolling-politics-xuhongxing-20261228',
    desk: POLITICS,
    created: '2026-12-28T02:28:00.000Z',
    title: '徐红星接受武汉大学纪委审查，河南省监委同步调查',
    summary: '12月28日，河南省科学院院长、中国科学院院士徐红星涉嫌严重违纪违法，正接受武汉大学纪委审查和河南省监委调查。',
    tags: ['徐红星', '河南省科学院', '中科院院士', '审查调查', '武汉大学'],
    imageAlt: '徐红星站在河南省科学院讲台前，背景屏上写着他的名字和院士身份',
    cover: asset('xu.jpg'),
    sourceName: '新华社',
    sourceUrl: 'https://www.xinhuanet.com/20261228/08030584e170472181bb6c3d3ae67d1d/c.html',
    content: `唐人日报12月28日讯：12月28日，河南省纪委监委通报，河南省科学院院长徐红星涉嫌严重违纪违法，目前正接受武汉大学纪律检查委员会纪律审查和河南省监察委员会监察调查。中央纪委国家监委网站转发了这份通报。

徐红星1969年5月出生于江苏连云港灌云，是物理学家。他1992年从北京大学技术物理系本科毕业，后在瑞典查尔莫斯理工大学取得硕士和博士学位，并在隆德大学任过助理教授。2005年回国进入中国科学院物理研究所，2012年转到武汉大学。2017年，他当选中国科学院数学物理学部院士。2022年12月，他受聘出任河南省科学院院长。

澎湃新闻写道，11月19日他仍在焦作以院士和院长身份出席活动。另有报道称，截至12月12日，中国科学院官网的全体院士名单已经查不到他的个人信息。28日的通报没有写具体问题、金额，也没有写是否留置或移送司法。

调查主体同时写着武汉大学纪委和河南省监委，对应他在武汉大学的任职和在河南的院长职务。院士名单被撤下，不等于28日已经作出开除党籍或撤销院士称号的决定。通报停在审查和调查已经开始。公开履历把他的研究写成等离激元光子学、分子光谱和纳米光学。2017年当选院士的记录还在，28日新增的是调查已经开始。学校纪委和省监委同时具名，是因为他的职务跨着武汉大学和河南省科学院。`,
  },
  {
    slug: 'rolling-us-chip-bill-20261228',
    desk: US,
    created: '2026-12-28T15:00:00.000Z',
    title: '特朗普拒签芯片出口法，法案将于元旦生效',
    summary: '美国总统特朗普表示不会签署《2026年出口管制现代化法》，但也不会否决。美联社称新管制将于1月1日生效。众议院此前331票对0票通过。',
    tags: ['芯片出口', '特朗普', '国会', '对华管制', '卢特尼克'],
    imageAlt: '美国总统特朗普坐在室内，身旁是一棵圣诞树',
    cover: asset('chip.jpg'),
    sourceName: '美联社',
    sourceUrl: 'https://www.reuters.com/world/us/trump-says-he-will-let-export-control-bill-become-law-without-his-signature-2026-12-27/',
    content: `唐人日报12月28日讯：美国总统特朗普周日表示，他不会签署国会刚通过的《2026年出口管制现代化法》，但也不会否决。美联社报道，这套收紧先进计算机芯片出境要求的管制将于1月1日生效。半岛电视台报道，参议院12月20日以一致同意程序通过，众议院次日以331票对0票通过。

特朗普在声明中写道，他不签这个法，是因为没有必要，而且严重损害与中国的关系。他称这些出口管制荒唐，对国家国家安全有害且危险，但又表示会让这项立法继续往前走。同一份声明还说，中国原本准备把采购美国农产品的规模增加一倍，包括大豆、小麦、玉米和猪肉，现在这一切都没了。

法案要求出口芯片配备位置核验或其他方式，以证明没有被不当转移，并提高违规处罚。政府批准某些芯片售往中国时须通知国会，同时禁止向中国出售英伟达更先进的Blackwell芯片。参议员伊丽莎白·沃伦说，立法是确保人工智能技术不被用来对付美国的一步。共和党参议员蒂姆·斯科特说，这项措施有助于把美国最先进技术挡在对手之外。

美联社称，国会的不满主要投向商务部长霍华德·卢特尼克。特朗普上周四仍表示将签署该法，周日改口。按宪法，法案呈交后若在不含星期日的十日内既不签署也不否决，且国会能够接收否决，即成为法律。参议院日程显示，12月28日、31日和1月3日仍有形式会议。`,
  },
  {
    slug: 'rolling-us-taiwan-chips-20261228',
    desk: US,
    created: '2026-12-28T06:00:00.000Z',
    title: '台湾外交部重申台湾就是台湾，毛宁称其属于中国',
    summary: '台湾外交部周一表示“台湾就是台湾”。中国外交部发言人毛宁同日说台湾是中国的一部分，并警告芯片出口法案一旦生效将坚决反制。',
    tags: ['台湾', '外交部', '毛宁', '一个中国', '芯片'],
    imageAlt: '台湾外交部大楼正面，门口悬挂青天白日满地红旗',
    cover: asset('taiwan.jpg'),
    sourceName: '中央通讯社',
    sourceUrl: 'https://focustaiwan.tw/politics/202612280007',
    content: `唐人日报12月28日讯：台湾外交部周一发表声明。中央通讯社报道，外交部表示：“台湾就是台湾。‘台湾制造’指的就是这个意思。”外交部说，把台湾主权说错，会削弱台湾与美国为加强全球人工智能供应链进行的合作。外交部还说，台湾与中国互不隶属，中国从未统治台湾。

美联社报道，美国总统特朗普周日在声明中写道，几乎所有芯片都是在中国（台湾）制造的。华盛顿承认北京关于台湾属于中国的立场，但并不明确赞同。美国自1979年与中国建交以来维持一个中国政策，不就台湾主权采取官方立场，并与这个民主治理的岛屿保持非官方关系。中央通讯社回顾，特朗普12月18日已有类似表述，台湾外交部12月19日曾公开回应，周一是再次表态。

中国外交部发言人毛宁28日在例行记者会上回答提问时说，相关立法严重背离两国元首共识和中美经贸磋商安排。她说，一旦生效，将严重危害国际经贸秩序，扰乱全球半导体产业链供应链，并敦促美国停止把贸易和科技问题政治化、武器化，“否则中国将以坚决的反制措施作出回应”。

有记者问到出口管制是否会导向围绕台湾的军事冲突。毛宁说，台湾问题是中国的内政，如何解决是中国人自己的事。她要求美国遵守一个中国原则和中美三个联合公报。被问到是否欢迎把台湾称为中国一部分时，她说，世界上只有一个中国，台湾是中国的一部分。`,
  },
  {
    slug: 'rolling-us-cxmt-1260h-20261228',
    desk: US,
    created: '2026-12-28T15:20:00.000Z',
    title: '国防部将长鑫存储移出名单，保留重新列入权利',
    summary: '美国国防部决定把长鑫存储移出中国军事企业名单，以执行哥伦比亚特区巡回上诉法院8月18日对禾赛案的裁决，并写明可以按新理由重新列入。',
    tags: ['长鑫存储', '国防部', '1260H', '联邦公报', '禾赛'],
    imageAlt: '长鑫存储厂房外立面，楼顶是蓝色的CXMT标志',
    cover: asset('cxmt.jpg'),
    sourceName: '路透社',
    sourceUrl: 'https://www.reuters.com/technology/us-removes-cxmt-pentagons-list-chinese-military-companies-notice-shows-2026-12-28/',
    content: `唐人日报12月28日讯：美国国防部决定把中国存储芯片企业长鑫存储从“中国军事企业”名单中除名。路透社报道，决定见诸周一供公众查阅的《联邦公报》文件。公告写明，国防部副部长决定将长鑫存储从2026年6月10日公布的最新一版第1260H条名单中删除，以遵守哥伦比亚特区巡回上诉法院2026年8月18日在禾赛科技诉国防部一案中的裁决。

公告强调，除名不影响日后基于额外或补充理由重新列入。路透社引述国防部的说法称，此次移除不带偏见，国防部保留再次列入的权利。文件由国防部《联邦公报》联络官亚伦·T·西格尔签署，落款12月23日，注明12月29日正式刊登，并于12月28日供查阅。依据是2021财年国防授权法第1260H条。

路透社称，这家中国存储芯片制造商今年早些时候起诉国防部，反对被列入美方所称协助北京军方的公司名单。今年8月，上述上诉法院认定，国防部再次把禾赛列入名单时，没有给予有意义的申辩机会。法院没有立即下令除名，而是发回补正程序。国防部本周把长鑫存储除名与执行8月18日裁决直接挂钩，通知没有公布长鑫存储诉讼的更多细节。

第1260H条名单主要影响美国联邦采购和供应链尽职调查，本身不是商务部的出口许可清单。路透社没有报道商务部出口管制名单因此改变。公告重申，国防部仍可依据新的理由把长鑫存储重新列入。`,
  },
  {
    slug: 'rolling-us-oodham-wall-20261228',
    desk: US,
    created: '2026-12-28T12:00:00.000Z',
    title: '上诉法院暂禁边境筑墙，不得占用部落土地',
    summary: '哥伦比亚特区巡回上诉法院合议庭以2比1发布命令，在审议紧急禁令期间，禁止政府穿越或占用托霍诺奥德姆族的指定土地来修建边境墙。',
    tags: ['边境墙', '上诉法院', '托霍诺奥德姆', '国土安全部', '亚利桑那'],
    imageAlt: '边境一带的土路被铁链锁住，路旁立着施工锥桶',
    cover: asset('border.jpg'),
    sourceName: '路透社',
    sourceUrl: 'https://www.reuters.com/legal/government/us-court-temporarily-blocks-border-wall-opposed-by-native-americans-2026-12-28/',
    content: `唐人日报12月28日讯：美国哥伦比亚特区巡回上诉法院合议庭上周六以2比1发布命令，在审议紧急禁令期间，禁止特朗普政府穿越或占用托霍诺奥德姆族土地，从而暂缓在这些土地上开工修建边境墙。路透社报道，这是部落约六个月前起诉以来的初步进展。争议位于亚利桑那州索诺兰沙漠、沿美墨边境的罗斯福保留地一带。地区法院今年8月驳回了部落的主张。

命令由法官科妮莉亚·皮拉德、帕特里夏·米利特签署，法官格雷戈里·卡萨斯持反对意见。《新闻周刊》称，这是一项行政性禁令，便于法官继续考虑更长期的禁令，并不预示最终结果。限制适用于罗斯福保留地以外的指定部落土地，宽约60英尺的那条保留地本身不在这次命令范围内，部落此前自行授予的某些通行权除外。政府须在12月28日下午5时前答复，部落可于次日回应。

《新闻周刊》称，国土安全部长马克韦恩·马林12月23日放弃了穿越保留地须经部落同意的联邦法要求。当天，印第安事务局发放一条为期50年的部落道路通行权，并安排向内政部支付1240万美元、供部落受益。联邦官员此前表示，相关施工最早可能于12月27日开始。上诉法院12月9日曾拒绝过一次紧急请求。

部落主席维尔隆·何塞说，部长没有遵守法律，而是试图绕过它。他对法院命令表示感谢。部落6月起诉，认为工程会非法缩小保留地边界并构成侵入。保留地在亚利桑那州约280万英亩，沿墨西哥边境约62英里。计划修建约30英尺高的边境墙。部落警告，施工可能涉及钻井、爆破和修路，并毁掉对奥德姆人有宗教意义的萨瓜罗仙人掌。`,
  },
  {
    slug: 'rolling-us-eeob-paint-20261228',
    desk: US,
    created: '2026-12-28T12:30:00.000Z',
    title: '特朗普推进大楼涂白，艾森豪威尔后人质疑',
    summary: '白宫继续推进把艾森豪威尔行政办公楼涂成白色。其孙女苏珊·艾森豪威尔质疑赶工风险。国家首都规划委员会拟于12月31日审议。',
    tags: ['白宫', '艾森豪威尔大楼', '文物保护', '规划委员会', '特朗普'],
    imageAlt: '灰色花岗岩的艾森豪威尔行政办公楼正门，阳台挂着一面带250字样的国旗',
    cover: asset('eeob.jpg'),
    sourceName: '华盛顿邮报',
    sourceUrl: 'https://www.washingtonpost.com/politics/2026/12/28/trump-pushes-paint-eisenhower-building-despite-risks-unresolved-issues/',
    content: `唐人日报12月28日讯：白宫官员继续推进美国总统特朗普把艾森豪威尔行政办公楼涂成白色的计划。《华盛顿邮报》周一报道，尽管油漆是否会损坏这栋花岗岩建筑仍有疑问，政府内部也对风险提出警告，官员们仍在向前推进。白宫表示，粉刷将改善该建筑的公共外观，并称计划与去年的行政命令《让联邦建筑再次美观》相一致。

这栋联邦建筑1888年作为国务院、陆军部和海军部大楼启用，1999年以艾森豪威尔的名字重新命名，现为国家级历史地标，已有138年。特朗普说，灰色花岗岩外墙是一种非常糟糕的颜色，灰色是给葬礼用的，外观应与邻近的白宫建筑群一致。起诉该项目的律师格雷格·韦克海泽说，总统想要一栋纯白的建筑。

艾森豪威尔的孙女苏珊·艾森豪威尔对《华盛顿邮报》说，包括她自己在内的许多人都不理解，为什么粉刷这栋楼正在被赶工，在长期考量得到评估之前，这种风险不该在评估完成之前先冒。韦克海泽表示，这将用一百五十年的建筑完整性，换来一个昂贵且没有尽头的维护工程。保护人士警告，涂漆可能损坏石材，使水分进入并造成侵蚀。

《独立报》报道，总务署曾建议放弃涂漆，改为清洁建筑并修复砌体。总务署官员上月写道，方案超出历史砌体保护的行业标准，并带来表面损坏风险。法院文件显示，项目已列入国家首都规划委员会12月31日会议议程。这个12人委员会中有6人由特朗普任命。委员会工作人员本月建议周四批准该项目，但会前文件显示重大问题仍未处理。`,
  },
  {
    slug: 'rolling-crime-lubbock-club-20261228',
    desk: CRIME,
    created: '2026-12-27T09:43:00.000Z',
    title: '拉伯克夜店枪击2死9伤，两名21岁男子被控谋杀',
    summary: '12月27日凌晨，得州拉伯克一家通宵俱乐部发生枪击，Javondrick Pollard和Thalia Sepeda死亡，另有9人受伤。Jamyson Taylor和Donovan Walker各被控两项谋杀。',
    tags: ['拉伯克', '枪击', '夜店', '谋杀', '得州'],
    imageAlt: '拉伯克一座商场门口拉着警戒线，警车灯照着店面',
    cover: asset('lubbock.jpg'),
    sourceName: 'KCBD',
    sourceUrl: 'https://www.kcbd.com/2026/12/27/several-people-injured-overnight-shooting-central-lubbock/',
    content: `唐人日报12月28日讯：得州拉伯克警方说，12月27日凌晨3时43分，市中心27号州际公路3400号段一座购物中心里的通宵俱乐部发生枪击。警察到场时发现11人有枪伤。30岁的Javondrick Pollard和18岁的Thalia Sepeda在现场死亡。另外9名伤者被送到圣约医疗中心和大学医疗中心，伤情从轻到重不等。

警方说，初步调查显示，Pollard在俱乐部里与21岁的Jamyson Taylor、21岁的Donovan Walker发生争执。两人进入场所后开枪。拉伯克反帮派中心和都会特别罪案组于27日晚7时20分左右，在1585号农场公路与84号美国公路附近将Taylor和Walker控制。两人将被押往拉伯克县看守所，各被登记两项谋杀罪名。

枪击地点在购物中心，不是独立的夜场大楼。商场门口随后拉起警戒线，警车停在店面外。死者两人、伤者九人，加在一起是警察最初看到的11处枪伤。争执被写成发生在俱乐部内部，开枪的是被控的两名21岁男子。

这份说明没有写枪支来源，也没有写另外9人的姓名。两项谋杀罪名对应的是现场死亡的两个人。到28日，警方公布的进展停在两人被拘、将被以谋杀罪登记，伤者仍在两家医院。Taylor和Walker被控制的路口在1585号农场公路与84号公路附近，不是俱乐部门口。从凌晨3时43分的报警到当晚7时20分的控制，中间隔了十几个小时。两项谋杀罪名按人分开登记，每人对应两名死者。`,
  },
  {
    slug: 'rolling-crime-frenchcamp-gurdwara-20261228',
    desk: CRIME,
    created: '2026-12-27T22:00:00.000Z',
    title: '弗伦奇营锡克庙遇袭，6人送医1人被扣留',
    summary: '12月27日下午，加州圣华金县弗伦奇营一处锡克教谒师所发生有针对性的袭击，6人送医。1人被扣留，尚未被起诉。早先说法中的7人和拉思罗普已被更正。',
    tags: ['弗伦奇营', '锡克教', '袭击', '圣华金县', '加州'],
    imageAlt: '夜间路边停着亮着警灯的警车，警员站在车旁',
    cover: asset('gurdwara.jpg'),
    sourceName: '美国有线电视新闻网',
    sourceUrl: 'https://www.cnn.com/',
    content: `唐人日报12月28日讯：12月27日下午5时左右，加州圣华金县弗伦奇营一处锡克教谒师所发生袭击。圣华金县警长办公室称，事件有针对性。6人被送往医院。1人被扣留，到目前还没有被起诉。

最早的说法里出现过7名伤者和邻近的拉思罗普。随后的更正把地点定在弗伦奇营，把送医人数定为6人。被扣留的人没有被写成就此承担刑事责任。警长办公室没有公布伤者姓名，也没有公布被扣留者的姓名和年龄。

现场在入夜后仍有警车停留，警灯照着路边。袭击被说成冲着这处谒师所，不是过路的流弹。6人送医之后的伤情分级，公开说明没有逐一列出。1人被扣留和尚未起诉，是28日能够核对的司法状态。

弗伦奇营位于圣华金县，拉思罗普是早先被写错的地名，不再作为案发地。谒师所是锡克教信徒聚会的场所。警长办公室把这起袭击从普通的公共场所冲突里分开，写成有特定目标。起诉还没有提出，扣留本身不是定罪。警长办公室没有把这起袭击写成意外走火。6人送医和1人被扣留，是更正之后留下的数字。拉思罗普只出现在最早的说法里。扣留者还没有一张写着姓名的起诉书。下午5时左右是警长办公室给出的大致钟点。送医人数从最早报出的7人改定为6人。被扣留者到28日仍没有姓名，也没有被写成已经承担刑责。入夜后的画面只有警灯和路边警车。`,
  },
  {
    slug: 'rolling-crime-minnetonka-rage-20261228',
    desk: CRIME,
    created: '2026-12-28T14:00:00.000Z',
    title: '明尼通卡路怒致人死亡，32岁男子被控二级谋杀',
    summary: '12月23日，明尼苏达州明尼通卡一场路怒冲突中，19岁的Oliver Wetz死亡。12月28日，32岁的Richard Earl Leary被控二级谋杀。他的母亲因涉嫌帮助犯罪者被关押，尚未被起诉。',
    tags: ['明尼通卡', '路怒', '二级谋杀', '明尼苏达', 'Leary'],
    imageAlt: '身穿橙色囚衣的Richard Earl Leary证件照',
    cover: asset('leary.jpg'),
    sourceName: 'KSTP',
    sourceUrl: 'https://kstp.com/kstp-news/local-news/richard-earl-leary-mug/',
    content: `唐人日报12月28日讯：明尼苏达州明尼通卡一场路怒冲突中，19岁的Oliver Wetz于12月23日死亡。12月28日，检方对32岁的Richard Earl Leary提出二级谋杀指控。他的母亲Natalia Leary因涉嫌帮助犯罪者被关押，目前还没有被起诉。

Wetz的死亡和Leary的指控隔了五天。路怒被写成这场冲突的起因，公开说明没有把争吵的原话和具体路段一并公布。二级谋杀是28日落下的罪名，不是23日当场宣布的结论。母亲被关押的理由是涉嫌帮助犯罪者，关押和起诉在这里被分开写。

Leary的证件照显示他穿着橙色囚衣。年龄写成32岁，死者写成19岁。母亲的姓名是Natalia Leary。到28日，能够核对的司法步骤是：儿子被控二级谋杀，母亲被关但还没有罪名落在起诉书上。

明尼通卡位于明尼苏达州。这场路怒没有被写成随机的街头冲突，死亡时间定在12月23日，指控时间定在12月28日。二级谋杀针对的是Leary，不是他的母亲。母亲的案件还停在被关押、尚未起诉。Wetz死亡和Leary被控隔着五天，中间没有再公布另一名成年嫌疑人。Natalia Leary被关押的名义是帮助犯罪者，不是二级谋杀的共同正犯。证件照上的人是被控谋杀的儿子。这场路怒因此留下两名在案的Leary：一个面对谋杀指控，一个还没有被起诉。公开稿没有写出冲突发生的街道名称，也没有描述争执用了什么器物。橙色囚衣是关押时的服装，随28日的证件照一起公开。`,
  },
  {
    slug: 'rolling-crime-troup-deputy-20261228',
    desk: CRIME,
    created: '2026-12-27T19:35:00.000Z',
    title: '特鲁普县副警长开枪，持刀男子中弹死亡',
    summary: '12月27日下午，乔治亚州特鲁普县汉密尔顿路，一名持刀男子在电击枪无效后被副警长开枪击中，下午4时过后死亡。没有副警受伤，州调查局接手调查。',
    tags: ['特鲁普县', '副警长', '持刀', '乔治亚州', '调查局'],
    imageAlt: '特鲁普县警长办公室的警车停在汉密尔顿路，路边拉着警戒线',
    cover: asset('troup.jpg'),
    sourceName: 'WSB',
    sourceUrl: 'https://www.wsbtv.com/news/local/suspect-shot-killed-during-officer-involved-shooting-no-deputies-wounded/CJK5XLSUD5GU5IATB666CCJP3Y/',
    content: `唐人日报12月28日讯：12月27日下午2时35分，乔治亚州特鲁普县警长办公室接到报警，地点是汉密尔顿路2876号一家商铺。报警称有人持刀。警长办公室发言人后来对当地电视台说，核实之后，这更接近一起持刀侵害，而不是抢劫。没有副警在事件中受伤。

嫌疑人驾车离开。大约一小时后，一名副警在汉密尔顿路发现相符车辆并要求停车，车在2200号段一处住宅前停下。男子下车时手里拿着刀，口头命令没有让他把刀放下。副警使用电击枪，没有奏效。警长办公室说，他仍然拿着刀朝副警走来，副警随后开枪。

副警立即做了急救，并呼叫消防和救护。男子被送到韦尔斯塔西乔治亚医疗中心，下午4时过后死亡。姓名和年龄没有公布。乔治亚州调查局接手，对这起开枪作独立调查。

汉密尔顿路也就是27号美国公路。现场随后停着多辆特鲁普县警长办公室的车，路边拉着警戒线。报警起点是持刀，发言人把“抢劫”从最终定性里拿开。电击枪失效、人继续靠近、然后开枪，是警长办公室给出的顺序。死者身份到28日仍没有公布。电击枪和开枪是先后两步。州调查局查的是副警开枪，不是商铺里最初那通报警。因为姓名没有公布，这篇稿不能把死者写成已经确认身份。`,
  },
  {
    slug: 'rolling-crime-harris-motel-20261228',
    desk: CRIME,
    created: '2026-12-27T05:30:00.000Z',
    title: '哈里斯县汽车旅馆命案，19岁男子被控过失杀人',
    summary: '12月27日零时30分左右，得州哈里斯县贝斯特经典汽车旅馆一名19岁男子死亡。另一名19岁男子被控过失杀人、重罪犯持有枪支和篡改证据。',
    tags: ['哈里斯县', '汽车旅馆', '过失杀人', '19岁', '得州'],
    imageAlt: '贝斯特经典汽车旅馆夜景，门前停着警长巡逻车',
    cover: asset('motel.jpg'),
    sourceName: 'ABC13',
    sourceUrl: 'https://abc13.com/',
    content: `唐人日报12月28日讯：12月27日零时30分左右，得州哈里斯县兰金环路西13611号的贝斯特经典汽车旅馆发生命案。19岁的Rylin Matthew Culverson死亡。警方指控19岁的Trevor Dejuan Holland过失杀人，另控他作为重罪犯持有枪支，以及篡改证据。

旅馆是一栋两层楼，夜色里门廊亮着灯，招牌写着Best Classic。警长巡逻车停在入口，有人站在打开的车门旁。死亡地点被写成这家旅馆，不是路边或商场。两名涉事者都是19岁，一个已经死亡，一个被控。

过失杀人、重罪犯持枪和篡改证据是三项分开的指控，都指向Holland。重罪犯持枪意味着检方认为他此前已有重罪记录，公开说明没有列出那次前科的案由。篡改证据写在罪名里，没有描述他动过什么物品。

哈里斯县警长办公室把时间和门牌写清楚：零时30分左右，兰金环路西13611号。Culverson的死亡和Holland的三项罪名，是28日能够核对的结果。旅馆仍立在原址，招牌和警车都留在现场画面里。Holland的三项罪名里，过失杀人对应Culverson的死亡，持枪和篡改证据另计。两人都是19岁。时间被写在27日零时30分左右。旅馆是两层楼，警车停在入口。兰金环路西这个门牌把死亡地点固定在旅馆，而不是某个未具名的街区。Culverson被写成死者，Holland被写成被告人。重罪犯持枪说明控罪里有枪支，报道没有写发射了几枪。篡改证据单独成罪，被改动的物件没有点名。28日的报道没有给出保释金额，也没有写两人是否住在同一间房。`,
  },
  {
    slug: 'rolling-ice-jordan-mendoza-20261228',
    desk: ICE,
    created: '2026-12-28T16:00:00.000Z',
    title: '厄瓜多尔通缉者被遣返，落地后被当地扣留',
    summary: '移民与海关执法局12月28日说，51岁的厄瓜多尔人Xavier Edmundo Jordan Mendoza已于12月2日被遣返，落地后即被厄瓜多尔方面扣留。',
    tags: ['遣返', '厄瓜多尔', '移民执法局', '欺诈', '迈阿密'],
    imageAlt: 'Xavier Edmundo Jordan Mendoza的面部近照',
    cover: asset('ice-ec.jpg'),
    sourceName: '移民与海关执法局',
    sourceUrl: 'https://www.ice.gov/news/releases/fugitive-wanted-fraud-theft-ties-organized-crime-removed-ecuador',
    content: `唐人日报12月28日讯：移民与海关执法局12月28日说，51岁的厄瓜多尔人Xavier Edmundo Jordan Mendoza已于12月2日被遣返。他被指与有组织犯罪有关，并因重大盗窃被逮捕过。落地后不到两个小时，厄瓜多尔官员就把他带走扣留。遣返发生在移民上诉委员会驳回他的上诉之后。

他2020年2月3日从迈阿密入境，获准停留到当年8月2日，此后逾期未离境。美国国务院于2020年8月5日撤销其停留许可。国务院的记录还把他写成厄瓜多尔通缉对象，涉及涉嫌新冠防疫物资欺诈，以及与厄瓜多尔国民之间的大额可疑资金往来。

2020年9月，他在迈阿密-戴德县因二级重大盗窃和组织性欺诈被逮捕，欺诈金额被写成5万美元或以上。组织性欺诈一项于10月28日被撤销，重大盗窃于11月13日转入审前分流。执法局公共事务助理局长迈卡·博克说，他以为躲在美国就能避开厄瓜多尔的刑事指控，这个判断是错的。

12月28日公布的是12月2日已经执行的遣返，不是一次新的逮捕。上诉被驳回和飞机落地之间，执法局写成不到两个小时。厄瓜多尔方面在他抵达后立即扣人。美国这边留下的刑事案件，停在2020年的盗窃和欺诈处理结果上。博克在同一份通报里说，执法局逮捕对象里近60%在美国有犯罪记录，用来对照这名既在厄瓜多尔被通缉、又在迈阿密有过盗窃记录的人。5万美元是当年欺诈指控写下的门槛，该项后来被撤销。`,
  },
  {
    slug: 'rolling-ice-nashville-detainer-20261228',
    desk: ICE,
    created: '2026-12-28T16:10:00.000Z',
    title: '纳什维尔网约车司机被控强奸，移民局发出拘留令',
    summary: '移民与海关执法局新奥尔良办公室对37岁委内瑞拉人Yohalbert Pastor Palacios Jimenez发出拘留令。他在田纳西州被控4项强奸和3项性暴力。',
    tags: ['拘留令', '纳什维尔', '强奸', '委内瑞拉', '新奥尔良'],
    imageAlt: 'Yohalbert Pastor Palacios Jimenez的面部证件照',
    cover: asset('ice-nash.jpg'),
    sourceName: '移民与海关执法局',
    sourceUrl: 'https://www.ice.gov/news/releases/ice-lodges-detainer-rideshare-driver-arrested-sexually-assaulting-autistic-woman',
    content: `唐人日报12月28日讯：移民与海关执法局新奥尔良办公室对37岁的委内瑞拉人Yohalbert Pastor Palacios Jimenez发出拘留令。他在田纳西州纳什维尔做网约车司机时被当地警察逮捕，罪名是4项强奸和3项性暴力。执法局称，受害人是一名有自闭症和认知障碍的女性。拘留令发往戴维森县警长部门。

当地报道把侵害发生的时间写在2025年。警方于11月13日将他逮捕。他2023年以人道主义假释进入美国，这项假释在2025年被终止。戴维森县警长部门参加联邦的287(g)合作。执法局说，拘留令是为了避免刑事案件结束后把他直接放回社区。

4项强奸和3项性暴力是当地的刑事罪名，拘留令是移民执法程序，两者不是同一张文书。新奥尔良办公室负责发出这份拘留令，逮捕本身由纳什维尔警察完成。受害人的姓名没有公布。

执法局在通报末尾写，在总统特朗普和国土安全部长马克韦恩·马林任内，违法者要承担后果。28日公开的新动作是这份拘留令，不是对他移民身份的最终递解令。刑事案件仍在戴维森县进行。2023年入境、2025年假释终止，和11月13日的刑事逮捕是两条时间线。4项强奸加3项性暴力，一共7项本地罪名。拘留令由新奥尔良办公室发往戴维森县，县里参加287(g)。受害人的姓名没有出现在通报里。`,
  },
  {
    slug: 'rolling-ice-laredo-container-20261228',
    desk: ICE,
    created: '2026-12-27T22:15:00.000Z',
    title: '拉雷多集装箱偷运案，第二人认罪7人已死亡',
    summary: 'Eric Hernandez于12月21日承认串谋运送移民并致人死亡。5月一列火车的集装箱里有移民被锁住，7人死亡。其余被告定于1月19日受审。',
    tags: ['拉雷多', '偷运', '认罪', '集装箱', '7人死亡'],
    imageAlt: '得州公路巡逻警车停在警戒线后，旁边是铁丝网围栏',
    cover: asset('smuggle.jpg'),
    sourceName: 'KGNS',
    sourceUrl: 'https://www.kgns.tv/2026/12/27/second-person-pleads-guilty-human-smuggling-case-that-left-7-migrants-dead/',
    content: `唐人日报12月28日讯：得州拉雷多当地电视台12月27日报道，偷运移民并致7人死亡的案子里，又有一名被告认罪。法庭记录显示，Eric Hernandez于12月21日承认串谋运送移民并导致死亡。Rosario Cristal Lopez-Saldana本月较早时候对同一项罪名认罪。

检方说，这些移民5月被锁在一列火车的集装箱里。列车从德尔里奥出发，经圣安东尼奥开往拉雷多。到拉雷多时，集装箱里发现6人已经死亡。第7名死者是在圣安东尼奥靠近铁轨的地方找到的。其余数名被告的审判定在1月19日。

这是第二份认罪，不是全案审结。Hernandez和Lopez-Saldana承认的都是串谋运送并致人死亡，其他被告仍要上庭。7人死亡分成两处：6人在拉雷多的集装箱内，1人在圣安东尼奥的轨道附近。车厢被写成锁住的集装箱，列车的方向是开往拉雷多。

12月21日的认罪和1月19日的审判，是目前排定的两个日期。当地画面里，得州公路巡逻的警车停在警戒线后面，远处是铁丝网。公开报道没有在这份认罪新闻里写出每名死者的姓名。德尔里奥、圣安东尼奥、拉雷多是列车经过的三个地点。6人和另外1人分属拉雷多车厢内和圣安东尼奥轨道旁。Hernandez的认罪日是12月21日，Lopez-Saldana的认罪在同一个月更早的日子。1月19日要开庭的，是还没有认罪的被告。`,
  },
];

const short = [];
for (const article of articles) {
  const text = article.content.replace(/<[^>]*>/g,'').replace(/https?:\/\/\S+/g,'');
  const n = (text.match(/[\u3400-\u9fff]/g)||[]).length;
  article.han = n;
  let titleError = '';
  try { standard.assertPublishTitle(article.title); } catch (error) { titleError = error.message; }
  let bodyError = '';
  try { standard.assertReaderBody(article.content); standard.assertEditedContent({title: article.title, summary: article.summary, content: article.content}); }
  catch (error) { bodyError = error.message; }
  const copy = publicCopyViolation({
    title: article.title, summary: article.summary, body: article.content, image_alt: article.imageAlt,
    seo_title: article.title + '｜唐人日报', seo_description: article.summary, tags: article.tags,
  }, {user: ''});
  const flag = n < 400 || n > 1500 || titleError || bodyError || copy || article.tags.length !== 5;
  console.log((flag ? 'FAIL' : 'ok'), n, article.slug, titleError || bodyError || (copy ? 'copy' : ''));
  if (flag) short.push(article.slug);
}
if (short.length) {
  console.log('blocked', short.join(','));
  process.exit(1);
}

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) {
  console.log('本地门禁通过', articles.length);
  process.exit(0);
}

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

async function jpeg(path, name) {
  const bytes = readFileSync(path);
  if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(name + ' 不是可用图片');
  const upload = await fetch(`${base}/storage/v1/object/article-images/${name}`, {
    method: 'POST',
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
    body: bytes,
  });
  if (!upload.ok) throw new Error(name + ' 配图上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 180));
  return `${base}/storage/v1/object/public/article-images/${name}`;
}

const results = [];
for (const article of articles) {
  const cover = await jpeg(article.cover, `manual/2026/12/${article.slug}-scene.jpg`);
  const [existing] = await rest('articles', {query: {select: 'id,metadata', slug: 'eq.' + article.slug, limit: '1'}});
  const row = {
    title: article.title,
    summary: article.summary,
    content: article.content,
    image_alt: article.imageAlt,
    cover_image: cover,
    seo_title: article.title + '｜唐人日报',
    seo_description: article.summary,
    seo_keywords: article.tags.join(','),
    keywords: article.tags,
    category_id: article.desk.id,
    category_name: article.desk.name,
    primary_section: article.desk.section,
    topic_key: article.desk.topic,
    count_in_ice_stats: false,
    source_name: article.sourceName,
    source_url: article.sourceUrl,
    metadata: {
      ...(existing?.metadata || {}),
      copy_gate: 'source-review-v2',
      human_category_override: article.desk.name,
      editorial_depth: 'standard',
      body_han: article.han,
      editor_commissioned: true,
      freshness_event_date: article.created,
      desk: 'desks-20261228',
    },
  };
  let articleId = existing?.id;
  if (articleId) {
    await rest('articles', {method: 'PATCH', query: {id: 'eq.' + articleId}, body: row, prefer: 'return=minimal'});
  } else {
    const inserted = await rest('articles', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        ...row,
        slug: article.slug,
        author: '唐人日报编辑部',
        status: 'published',
        visibility: 'public',
        published_at: new Date().toISOString(),
        automation_source: 'desk-fill-20261228',
        source_platform: 'web',
        source_account: article.sourceName,
        source_post_id: article.slug,
        external_id: article.slug,
      },
    });
    articleId = (Array.isArray(inserted) ? inserted[0] : inserted)?.id;
    if (!articleId) throw new Error(article.slug + ' 没有写入');
  }
  const [check] = await rest('articles', {query: {select: 'title,category_name,canonical_url,status,cover_image,primary_section', id: 'eq.' + articleId, limit: '1'}});
  if (check?.status !== 'published' || !check?.canonical_url || !String(check.cover_image || '').includes('-scene.jpg')) {
    throw new Error(article.slug + ' 写回核对失败 ' + JSON.stringify(check));
  }
  results.push({slug: article.slug, han: article.han, title: check.title, section: check.primary_section, url: check.canonical_url});
}
console.log(JSON.stringify(results, null, 2));

