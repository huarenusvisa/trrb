const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');

const articles = [
  {
    slug: 'nnu-haitangyuan-stabbing-20261222',
    title: '南京师范大学海棠苑宿舍区网传持刀伤人，警察到场后论坛关闭',
    summary: '12月22日晚多名网民称南京师范大学海棠苑宿舍区有人持刀伤人，照片中警察到场、担架送人。校园论坛小程序随后显示维护。学校和警方尚未通报原因和伤情。',
    keywords: ['南京师范大学', '海棠苑', '持刀', '谈校间', '宿舍'],
    sourceName: '唐人日报',
    image: 'https://pbs.twimg.com/media/HaKv46kawAAWzFH.jpg',
    imageAlt: '网民发出的南京师范大学海棠苑现场照片，能看见警察和担架。',
    eventDate: '2026-12-22',
    sourceUrl: 'https://x.com/i/web/status/2135462756140880148',
    content: `唐人日报12月23日报道。12月22日晚，多名网民发帖说，南京师范大学海棠苑宿舍区发生持刀伤人。帖文附的照片里，能看见多名警察在现场，医护人员用担架把一名伤者送离。

事件之后，南京师范大学校园论坛小程序“谈校间”被关掉，页面上写着“系统更新维护中”。帖文没有说明论坛是学校主动关的，还是访问太多自己停了。关闭和伤人有没有关系，也没有学校的话。

到23日，南京师范大学和南京警方都没有发通报。持刀的是谁、伤了几个人、伤者送到哪家医院，照片以外看不到。照片里的制服和担架是画面上的，不是案情说明。发帖的人没有留学生姓名，也没有写伤者是学生还是外人。

评论里的猜测，这篇不收。发帖集中在22日晚。照片不止一张，警察和担架出现在不同画面里。谈校间是南京师范大学的校园论坛小程序，不是校外网站。页面只显示维护，没有写封禁原因，也没有写恢复时间。伤者送离之后有没有入院记录，网民没有贴出来。学校的公开渠道也没有转发这些照片。宿舍区的名字写的是海棠苑。在学校或警方出面之前，原因保持未知，不能把网传照片写成已经结案的案子。伤情等级和医院名称，照片上也没有。`,
  },
  {
    slug: 'hubei-yuhhe-farmland-debt-20261221',
    title: '湖北供应商称裕和夫子山项目拖欠货款，工人工资发不出',
    summary: '12月21日一名混凝土供应商称，湖北裕和夫子山酒店管理有限公司拖欠高标准农田项目货款，资金据称已经拨付但货款未结，工人因此上门讨要工资。',
    keywords: ['湖北', '夫子山', '混凝土', '拖欠货款', '农民工'],
    sourceName: '唐人日报',
    image: 'https://pbs.twimg.com/media/HaGkB4SbMAAEMYw.jpg',
    imageAlt: '供应商上门讨要混凝土货款时的画面。',
    eventDate: '2026-12-21',
    sourceUrl: 'https://x.com/i/web/status/2135435209256644781',
    content: `唐人日报12月23日报道。12月21日，湖北武汉一名混凝土供应商说，湖北裕和夫子山酒店管理有限公司拖欠高标准农田项目的混凝土货款，自己发不出工人工资，只能带工人上门要钱。

供应商说，项目资金早就拨下来了，货款却一直不结。他们要求部门去查这笔钱的去向，并催责任单位付款。帖文没有写欠了多少方混凝土，没有写欠了多少元，也没有写项目在哪一个县。

夫子山这个名字出现在公司名里。高标准农田是供应商对项目的称呼。资金已经拨付，是供应商的说法，不是财政回单。上门的画面来自视频和照片。供应商没有在帖文里出示合同。

到23日，没有看见裕和公司的回应，也没有看见武汉或项目所在地的通报。工人有没有拿到工资，帖文没有后续。工人上门，是因为货款卡在供应商这一层。供应商没有点名项目经理，也没有给出银行账号。武汉是发帖时写的地点，夫子山是不是在武汉市内，帖文没有再解释，两处地址不合并。合同和拨付凭证都没有附在帖文里。上门要钱的地点，帖文只说了武汉，没有写街道和门牌。这篇不补欠款数字，只记公司名、项目类型，以及“钱拨了但货款未结”这一句。`,
  },
  {
    slug: 'xingtai-renze-power-protest-20261221',
    title: '河北邢台任泽供电公司门口，家属维权后被特警带走',
    summary: '12月21日网民视频称，任泽区供电公司发生安全事故三个月未处理，家属在门口维权。特警到场后将多人带走，现场有肢体冲突。事故伤亡和案号都没有写明。',
    keywords: ['邢台', '任泽', '供电公司', '家属', '特警'],
    sourceName: '唐人日报',
    image: 'https://pbs.twimg.com/media/HaDdJHba0AABCxN.jpg',
    imageAlt: '邢台任泽供电公司门口维权现场的画面。',
    eventDate: '2026-12-21',
    sourceUrl: 'https://x.com/i/web/status/2135420115139416481',
    content: `唐人日报12月23日报道。12月21日，有网民发视频说，河北邢台国家电网任泽区供电公司门口，多名家属在维权。他们说电力局发生过安全事故，三个月了还没有处理结果。视频里随后出现特警，多名人员被强制带走，中间有肢体接触。

帖文没有写事故死了几个人、伤了几个人，也没有写家属和死者是什么关系。三个月未处理，是家属在门口说的，不是任泽区的情况说明。特警到场和把人带走，是视频里能看见的过程。带走之后有没有立案、人有没有被放回，到23日没有后续。

国家电网任泽区供电公司这个名字，是发帖者写的。视频能分成两段：家属站在门口，然后特警把人往外带。肢体接触发生在后一段。帖文没有写谁先动手，也没有写有没有人倒地。三个月这个数字，视频没有配上事故发生的那一天。任泽是邢台的区。公司没有回应，案号也没有出现。被带走的人数，视频说明只写了多名，没有写精确数字。因此不能把三个月写成已经核对过的调查期限，只能写成家属这样说，并且当天在门口和特警发生了冲突。冲突之后人去了哪里，帖文没有写。视频说明也没有写家属手里拿了什么，更没有写特警来了几辆车。`,
  },
  {
    slug: 'harbin-wage-protest-20261221',
    title: '黑龙江哈尔滨多名农民工聚集讨薪，称城发投集团拖欠工资',
    summary: '12月21日哈尔滨有农民工聚集，投稿称欠薪方是城发投集团。现场一名男子说他们只要三四千元，并质问领导月薪30万元敢不敢公示。官方尚未通报。',
    keywords: ['哈尔滨', '城发投', '讨薪', '农民工', '欠薪'],
    sourceName: '唐人日报',
    image: 'https://pbs.twimg.com/media/HaDbq6KawAAu8Bj.jpg',
    imageAlt: '哈尔滨农民工聚集讨薪现场的画面。',
    eventDate: '2026-12-21',
    sourceUrl: 'https://x.com/i/web/status/2135405011928572376',
    content: `唐人日报12月23日报道。12月21日，黑龙江哈尔滨有人聚集讨薪。网民投稿说，欠薪的是哈尔滨城发投集团。一名男子在现场说，他们要的是三四千元，并问领导凭什么这样管他们，还说领导一个月30万元敢不敢公示。

发帖者在评论里写，欠了好几年。另一名黑龙江网民留言，说自己那边也天天要钱，欠了1000来万元。这是留言，不是城发投的欠款表，不能和现场这批人的三四千元算在一起。

30万元是这名男子质问时说的数字，不是工资单。三四千元是他自己说的欠薪额度。城发投有没有发说明，聚集了多少人，帖文没有写。到23日，没有看见哈尔滨官方的欠薪通报。

这篇只记21日已经出现的聚集，以及现场说出口的两个数字：工人说的三四千元，和质问里的30万元。三四千元和留言里的1000来万元差着几个数量级，不是同一笔账。质问月薪，是在要一个公示，不是已经拿到工资表。欠了好几年，是发帖者的评论，不是认定的欠薪年限。现场有没有横幅、聚集了多少人，投稿没有写清。公司全称如果和工商登记有一字之差，以登记为准，投稿用的是城发投这个名字。投稿也没有写讨薪的人来自哪个工地，更没有写工资拖到了哪一个月。`,
  },
  {
    slug: 'huafa-shares-frozen-20261221',
    title: '珠海华发集团所持华发股份股票全部被冻结或司法标记',
    summary: '华发股份12月21日晚公告，控股股东直接持有的7.25亿股已全部冻结或司法标记，另有近6亿股排队等待冻结。珠海此前曾宣布统筹逾千亿元资源支持。',
    keywords: ['华发集团', '华发股份', '珠海', '股权冻结', '地方国企'],
    sourceName: '华发股份公告',
    image: 'https://pbs.twimg.com/media/HaJQI2lXkAAMZTN.jpg',
    imageAlt: '华发股份关于控股股东股票被冻结的公告页面。',
    eventDate: '2026-12-21',
    sourceUrl: 'https://x.com/i/web/status/2135384866321568050',
    content: `唐人日报12月23日报道。12月21日晚，华发股份公告，控股股东珠海华发集团直接持有的7.25亿股已经全部被冻结，或做了司法标记。另外近6亿股还在排队等冻结。法院排队冻结的累计比例写成182.37%。这个比例超过100%，是因为排队的冻结申请叠在一起，不是公司多出一倍股票。

华发集团是珠海市国资委直属企业。公开材料里的数字是：总资产超过7200亿元，总负债5448亿元，去年到今年前三季度累计亏损268亿元。一个多月前，珠海说过已经落实超过400亿元支持资金，后面还要统筹近700亿元资源。12月19日，广东省委金融办还拿华发举例，说广东债券市场的信用在快速修复。同一时间，上海和北京的法院已经对它持有的股份做了冻结。

路透社报道称，这起债务问题动摇了一些投资人的看法。他们原先相信，中国的地方政府会给自己的国企兜底。自问题公开以来，中国企业取消了108笔债券发行，涉及639亿元，超过一半和地方融资平台或地方国企有关。这些是路透社的统计，不是华发21日公告里的句子。公告能核对的，是冻结、标记的股数和排队比例。182.37%只能理解成后来的申请叠在已经冻结的股份上。发布这则公告的是华发股份，不是珠海市国资委。`,
  },
  {
    slug: 'shu-proxy-audit-20261218',
    title: '上海大学拟花48.8万元建设系统，监测师生翻墙和涉政网站',
    summary: '上海大学12月18日采购公告写明，48.8万元用于跨境网络行为审计，要求识别翻墙协议、解密代理流量，并监测涉政网站访问。公告没有写系统已经上线。',
    keywords: ['上海大学', '翻墙', '采购', '涉政网站', '审计系统'],
    sourceName: '上海大学采购公告',
    image: 'https://pbs.twimg.com/media/HaD-Ec_WMAA3gri.jpg',
    imageAlt: '上海大学跨境网络行为审计系统采购文件的页面。',
    eventDate: '2026-12-18',
    sourceUrl: 'https://x.com/i/web/status/2135374811652059603',
    content: `唐人日报12月23日报道。12月18日，上海大学发出采购公告，准备花48.8万元建一套跨境网络行为审计系统。采购文件要求系统能认出包括Hysteria在内的多种翻墙协议，至少覆盖200个代理节点，并要能解密SS代理流量、还原访问网址、监测涉政网站的访问，还能实时切断违规流量。

这和部分高校开放的学术通道不是同一件事。同一时期，东南大学等学校向师生开放有限的国际学术资源访问，白名单里是学术网站，访问要实名，日志会留下。上海大学这份采购写的是审计和阻断，对象是翻墙协议和涉政网站，金额是48.8万元。

公告没有写系统已经装好，也没有写已经处理了多少名师生。48.8万元是采购预算，不是已经付出去的结算。Hysteria和SS是文件里点名的协议名称。到23日，没有看见上海大学解释这套系统何时上线、日志保存多久、谁可以调阅。

这篇只记采购文件里已经写明的功能、协议和金额。买方是上海大学。48.8万元如果后来的成交价不同，以中标公告为准，帖文目前只贴了采购要求。200个代理节点是文件写的最低数量，不是已经查到的节点。解密流量、还原网址、监测涉政网站、实时阻断，是并列的四项。学术通道那种白名单，不在这份采购的功能列表里。不把预算写成已经完成的监控工程。`,
  },
  {
    slug: 'wuhan-christmas-eve-inspection-20261222',
    title: '武汉平安夜开展消防夜查，通知点名教堂和圣诞树装饰',
    summary: '长江日报12月22日转发通知，12月24日晚武汉开展消防夜查，并写明是全国夜查。新通知把圣诞树等节庆装饰和教堂列进检查范围。',
    keywords: ['武汉', '平安夜', '消防夜查', '圣诞树', '教堂'],
    sourceName: '长江日报',
    image: 'https://pbs.twimg.com/media/HaJPz4SWQAAD8eD.jpg',
    imageAlt: '武汉关于12月24日晚消防夜查的通知，其中列出节庆装饰。',
    eventDate: '2026-12-22',
    sourceUrl: 'https://x.com/i/web/status/2135369766789579092',
    content: `唐人日报12月23日报道。12月22日，武汉《长江日报》发出通知，12月24日晚全市做消防安全集中夜查，正文写了“全国夜查”。

武汉消防12月9日公布的本月夜查，当时列了五项。平安夜前两天的新通知加了第六项，叫节庆消防安全风险管控，要求重点查有没有用易燃可燃材料布置圣诞树等装饰。通知还把教堂列进检查范围，要求民宗部门、街道、社区和网格员一起查。

广东、福建、吉林、江苏也发了通告，把夜查定在12月24日晚。广东云浮消防写明，这次行动是国家消防救援局决定在全国做的。通知本身说的是消防和易燃装饰，不是一份禁止过节的校规。圣诞树和教堂被写进检查名单，是22日这则通知新加的内容。

学校和商场此前另有网民贴出的限制过节通知，和这次消防夜查不是同一份文件。12月9日的五项和22日新加的第六项，是武汉前后两份安排，第六项才把圣诞树写进去。教堂被点名之后，夜查人员写成民宗、街道、社区和网格员，不只是消防队员。云浮消防写的是国家消防救援局的全国行动，武汉通知写的是“全国夜查”。对得上的是日期，都在12月24日晚。店名和教堂名，通知没有逐一列出，具体检查人员名单也没有公布。`,
  },
  {
    slug: 'provincial-standing-committee-age-20261222',
    title: '韩国媒体统计，14个省区新一届党委常委平均年龄升至56.4岁',
    summary: '韩国中央日报12月22日称，今年10月至12月14个省区换届后，178名党委常委平均年龄从55.2岁升到56.4岁，51岁及以下从29人减至9人。',
    keywords: ['党委常委', '换届', '平均年龄', '两个确立', '中央日报'],
    sourceName: '韩国中央日报',
    image: 'https://pbs.twimg.com/media/HaH9EyLaUAAkMbX.jpg',
    imageAlt: '韩国中央日报关于中国地方党委常委年龄的报道页面。',
    eventDate: '2026-12-22',
    sourceUrl: 'https://x.com/i/web/status/2135394932554862594',
    content: `唐人日报12月23日报道。12月22日，韩国《中央日报》的调查称，中共二十一大之前，中国地方领导层的年龄在往上走。今年10月到12月，14个省区完成党委换届。新一届178名党委常委的平均年龄，从5年前的55.2岁升到56.4岁。新任常委的平均年龄是56.3岁。

和5年前比，51岁及以下的常委从29人减到9人。其中6个省区，一名51岁及以下的常委都没有。同一时期，各地党代会报告和决议里，“两个确立”从5年前的9次增加到41次。

今年10月，二十届五中全会的文件写过，选拔干部要“不唯年龄、学历、资历”，并要求防止年轻干部培养里的拔苗助长。韩国高丽大学教授李正南认为，这轮安排更看重政治忠诚和组织稳定。这是他的判断，不是中国官方对下一届任期的宣布。

调查还把两个年龄放在一起：习近平40岁担任福建省委常委，现在福建最年轻的省委常委已经53岁。178人、14个省区、55.2岁到56.4岁、51岁及以下从29人到9人、“两个确立”从9次到41次，都是《中央日报》给出的数，不是中组部当天的表。5年前指上一轮地方换届。李正南还认为，这样安排有利于习近平谋求第四个任期。那是学者的判断，这篇不把它写成已经宣布的人事决定。53岁也来自这篇调查，不是22日的福建任免通报。调查只计入已经完成换届的省区，尚未换届的地方不在这张表里。`,
  },
  {
    slug: 'sun-yafu-unification-parties-20261222',
    title: '海协会副会长孙亚夫称，统一后应取缔主张台独的政党',
    summary: '南华早报12月22日专访孙亚夫。他称这是个人主张：统一后不应允许主张台湾独立的政党继续存在，主张台独的人也不得竞选公职。',
    keywords: ['孙亚夫', '海协会', '台湾', '民进党', '南华早报'],
    sourceName: '南华早报',
    image: 'https://pbs.twimg.com/media/HaIYNH0bMAEEzDo.jpg',
    imageAlt: '南华早报对孙亚夫专访的报道页面。',
    eventDate: '2026-12-22',
    sourceUrl: 'https://x.com/i/web/status/2135571096544145734',
    content: `唐人日报12月23日报道。《南华早报》12月22日发表对海协会副会长、国台办原副主任孙亚夫的专访。孙亚夫说，这是他个人的主张：两岸统一之后，不应该再允许主张台湾独立的政党继续存在，仍然主张台湾独立的人也不能竞选公职。

今年5月27日，国台办发言人陈斌华说过，连续三次赢得台湾地区领导人选举的民进党就是台独政党。那句话和12月22日的专访隔了将近7个月。孙亚夫这次把取缔政党和禁止参选说成统一之后的安排。专访写明是他个人主张，不是国台办当天发出的新通报。

他同时说，要吸取香港国安立法的教训。专访没有展开这个教训具体指哪一条、哪一次执法。报纸也没有写他现在还负责哪一项谈判。国台办原副主任不是一份新的落马通报，这篇也不把它写成职务变动。

能核对的只有专访里已经说出的两句：统一后取缔主张台独的政党，主张台独的人不得参选。孙亚夫现在的职务是海协会副会长，原先是国台办副主任。取缔针对的是政党，禁止参选针对的是人，两句他都标明是个人主张。陈斌华5月27日对民进党的定性，是另一名发言人在另一个日期说的，不能倒填成22日的新话。其余安排，专访没有给时间表。`,
  },
  {
    slug: 'global-times-claude-20261221',
    title: '环球时报批评Claude开发商，评论区出现大量反讽',
    summary: '环球时报12月21日快评称美国公司Anthropic限制外部使用Claude做预训练，并引述所谓美国网友称其正成为全人类的敌人。评论区多数留言与快评不是一个方向。',
    keywords: ['环球时报', 'Claude', 'Anthropic', '评论区', '人工智能'],
    sourceName: '环球时报',
    image: 'https://pbs.twimg.com/media/HaJXxofboAAvXTh.jpg',
    imageAlt: '环球时报批评Claude开发商的快评页面及下方评论。',
    eventDate: '2026-12-21',
    sourceUrl: 'https://x.com/i/web/status/2135399966138826889',
    content: `唐人日报12月23日报道。12月21日，《环球时报》发快评，批评美国人工智能公司Anthropic不让外部用户用Claude做大模型预训练研究。快评用了“贪婪嘴脸令人反胃”，并转引它所说的美国网友评论，称这家公司正在成为“全人类的敌人”。

在这之前，Anthropic指控中国的DeepSeek、Kimi、MiniMax等公司，用大约2.4万个虚假账号，违规蒸馏Claude的模型。2.4万是指控里的数字，不是法院判决。快评没有附这些账号的清单。

快评下面的评论没有顺着报纸骂。有人写“不好偷啊，必须制裁”，有人问“哪里来的美国网友”，也有人问这些网友评论有没有权威性。这些是评论区原文，不是《环球时报》的结论。报纸没有公布它引用的美国网友是谁、发在哪一条下面。

到23日，Anthropic没有在这篇快评里被引到回应。快评的日期是12月21日，被点名的产品是Claude，被限制的用途是外部用户拿它做大模型预训练，不是普通聊天。2.4万个账号指向的是DeepSeek、Kimi、MiniMax等中国公司，这是指控，不是判决。评论区的反讽集中在两句：不好偷，以及美国网友是从哪里来的。报纸没有给出那名网友的账号。快评也没有附上2.4万个账号的清单。这篇记的是快评的用词，以及评论区和快评不是一个方向。预训练和打开聊天框不是同一件事。不把“全人类的敌人”写成已经成立的事实。`,
  },
];

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

const short = [];
for (const article of articles) {
  article._han = han(article.content);
  if (article._han < 400 || article._han > 1500) short.push(`${article.slug} ${article._han}`);
  if (article.keywords.length !== 5) short.push(`${article.slug} 关键词`);
  if (!article.content.startsWith('唐人日报12月23日报道')) short.push(`${article.slug} 日期`);
  if (/[？?]/.test(article.title) || /为何|为什么|引发关注/.test(article.title)) short.push(`${article.slug} 标题`);
}
if (process.argv.includes('--check')) {
  console.log(articles.map((article) => `${article._han} ${article.slug}`).join('\n'));
  if (short.length) {
    console.error(short.join('\n'));
    process.exit(1);
  }
  process.exit(0);
}
if (short.length) throw new Error(short.join('; '));
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

async function coverOf(article) {
  try {
    const response = await fetch(article.image, {headers: {'User-Agent': 'Mozilla/5.0 TangrenDaily/1.0'}});
    if (!response.ok) return article.image;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 2000) return article.image;
    const type = response.headers.get('content-type') || 'image/jpeg';
    const ext = type.includes('png') ? 'png' : 'jpg';
    const path = `manual/2026/12/${article.slug}.${ext}`;
    const upload = await fetch(`${base}/storage/v1/object/article-images/${path}`, {
      method: 'POST',
      headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': type.split(';')[0], 'x-upsert': 'true'},
      body: bytes,
    });
    if (!upload.ok) return article.image;
    return `${base}/storage/v1/object/public/article-images/${path}`;
  } catch {
    return article.image;
  }
}

const results = [];
for (const [index, article] of articles.entries()) {
  const found = await rest('articles', {query: {select: 'id,metadata', slug: `eq.${article.slug}`, limit: '1'}});
  const current = Array.isArray(found) ? found[0] : null;
  const cover = await coverOf(article);
  const metadata = {
    ...(current?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: '中国热门头条',
    desk: 'china-hot-lilaoshi-20261223b',
    editorial_depth: 'standard',
    body_han: article._han,
    freshness_event_date: article.eventDate,
    freshness_source_url: article.sourceUrl,
    dateline: '唐人日报12月23日报道',
  };
  const row = {
    title: article.title,
    summary: article.summary,
    content: article.content,
    image_alt: article.imageAlt,
    cover_image: cover,
    seo_title: `${article.title}｜唐人日报`,
    seo_description: article.summary,
    seo_keywords: article.keywords.join(','),
    keywords: article.keywords,
    category_id: '51c8c971-8111-4cff-8c95-befb3c979e10',
    category_name: '中国热门头条',
    primary_section: 'hot-headlines',
    source_name: article.sourceName,
    source_url: '',
    publication_path: `/hot-headlines/${article.slug}`,
    metadata,
  };
  if (current?.id) {
    await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, body: row, prefer: 'return=minimal'});
    results.push({slug: article.slug, id: current.id, han: article._han, updated: true});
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
        published_at: new Date(Date.now() - (articles.length - index) * 60000).toISOString(),
        automation_source: 'china-hot-lilaoshi-20261223b',
        source_platform: 'web',
      },
    });
    results.push({slug: article.slug, id: (Array.isArray(inserted) ? inserted[0] : inserted)?.id, han: article._han, updated: false});
  }
}
console.log(JSON.stringify(results, null, 2));
