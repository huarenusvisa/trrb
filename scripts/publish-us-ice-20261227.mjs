import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {titleStyleErrors} = require('../netlify/functions/_shared/news-title.js');

const asset = (name) => join(import.meta.dirname, 'assets/us-ice-20261227', name);
const ICE = {id: 'ffb55c6d-185e-4d39-a527-32c4af1150fc', name: 'ICE', section: 'iceandpolice', topic: 'ice'};
const CRIME = {id: 'b8ef8f98-8387-4387-ac1c-9790a02b5283', name: '美国警情', section: 'us-crime', topic: null};

const articles = [
  {
    slug: 'us-crime-american-dream-mall-20261226',
    title: '新泽西美国梦商场内有人开枪，三人逃离无人受伤',
    summary: '12月26日晚，新泽西州东拉瑟福德美国梦商场下层有人开枪。州警说三名男子在一起，其中一人至少开了一枪，三人逃向一家咖啡店。无人受伤，截至周日早晨没有人被逮捕。',
    keywords: ['新泽西', '美国梦商场', '东拉瑟福德', '开枪', '州警'],
    desk: CRIME,
    cover: 'mall-scene.jpg',
    imageAlt: '新泽西美国梦商场12月26日有人开枪，州警说无人受伤',
    sourceName: '新泽西州警',
    sourceUrl: 'https://www.theguardian.com/us-news/2026/dec/27/gunshots-american-dream-mall-police',
    content: `唐人日报12月27日讯：12月26日星期六晚上，新泽西州东拉瑟福德的美国梦商场里有人开枪。这家商场离纽约市不到10英里，是节后购物的人挤在一起的地方。州警说，大约晚上7时35分，商场里的顾客多次打911，报告听到枪声。

州警一等警长查尔斯·马尔尚说，三名肤色浅到中等棕色的男子一起站在下层C区、JD Sports体育用品店附近。还在调查的原因是，其中一人掏出枪，在商场里至少开了一枪。开完枪，三人朝Rosetta Coffee咖啡店的方向跑了。州警随即清场、封控，搜查开枪的人。商场广播通知顾客，员工也收到了邮件和短信。州警、地方警察和县里的执法人员一起进了商场。

没有人被子弹打中。州警说，确认开枪的人已经不在商场之后，12月27日凌晨0时37分现场解除。调查还在进行，截至周日早晨没有宣布逮捕。东拉瑟福德市长杰弗里·拉胡利耶在搜查时说过，报告是开了两枪，涉及两名戴滑雪面罩的人。州警后来的说法是至少一发，现场是三名男子。商场方面称，这是一名个人引起的孤立事件，导致商场疏散。周日商场按正常时间开门。美国梦商场2019年开业时号称全国第二大，只小于明尼苏达的美国商城，里面还有室内滑雪场。枪声出来之后，顾客被要求先停在原地。州警说调查仍然开着。`,
  },
  {
    slug: 'us-crime-chicago-christmas-weekend-20261227',
    title: '芝加哥圣诞周末枪击，警方称6人死亡9人受伤',
    summary: '芝加哥警察局经CBS报道的圣诞周末枪击，从12月23日到27日，6人死亡、9人受伤。死者里有圣诞日一辆车里的两名男子，也有一名19岁女性。',
    keywords: ['芝加哥', '圣诞周末', '枪击', '6人死亡', '警察局'],
    desk: CRIME,
    cover: 'chicago-scene.jpg',
    imageAlt: '芝加哥圣诞周末枪击，警方数字是6人死亡、9人受伤',
    sourceName: 'CBS芝加哥',
    sourceUrl: 'https://www.cbsnews.com/chicago/news/shootings-across-chicago-during-christmas-weekend-dec-23-to-28/',
    content: `唐人日报12月27日讯：芝加哥警察局的数字，经CBS芝加哥在12月27日更新：圣诞周末全市枪击造成6人死亡、9人受伤。时间从12月23日星期三跨到12月27日星期日。受害人年龄从14岁到46岁。

23日晚上约11时17分，南克莱尔蒙特大道6600段，一名25岁男子胸口中枪，送到基督医院时情况危急，后来死亡，按凶杀调查。24日下午5时42分，南理查兹车道6400段，一名年龄不详的男子身上多处中枪，当场死亡。

25日凌晨4时30分，南基尔帕特里克大道300段，车里两名男子胸口中枪。40岁的那一位送到西奈山医院后死亡，另一名年龄不详的男子也在同一家医院被宣布死亡。同一天下午6时44分，北拉波特大道100段，46岁男子胸口和腹股沟中枪，在西奈山医院死亡。夜里11时24分，西阿盖尔街3700段，19岁女子胸口和大腿中枪，在瑞典医院死亡。

受伤的人里，23日晚上南州街2700段，14岁男孩脖子中枪，送到科默儿童医院，情况尚可。26日一名25岁男子骑车时左侧中枪，先到南岸医院，再转到芝加哥大学医学中心，情况严重。27日凌晨4时54分，北朗代尔大道2000段，争吵中27岁男子身上多处中枪，情况危急，28岁男子手部中枪。这些是警局分案通报里的地点、年龄和伤情。没有一份通报把6个死亡写成同一个枪手。案件仍由芝加哥警察分头调查。`,
  },
  {
    slug: 'us-crime-miami-dade-double-20261227',
    title: '迈阿密戴德周日枪击一人死亡，枪手仍在逃',
    summary: '迈阿密戴德警长办公室说，12月27日上午10时左右，西北区一处住宅外两名男子被枪击，一人死亡，一人情况稳定。家中母亲朝对方开了枪，对方跑了，仍在逃。',
    keywords: ['迈阿密', '戴德县', '枪击', '一人死亡', '在逃'],
    desk: CRIME,
    cover: 'miami-scene.jpg',
    imageAlt: '迈阿密戴德县12月27日双人枪击，一人死亡，枪手在逃',
    sourceName: 'CBS迈阿密',
    sourceUrl: 'https://www.cbsnews.com/miami/news/deadly-northwest-miami-dade-double-shooting-12-27-2026/',
    content: `唐人日报12月27日讯：迈阿密戴德警长办公室说，12月27日星期日上午约10时，西北区一处住宅发生枪击，两名成年兄弟中枪，其中一人死亡。地点在西北第21大道和西北第65街附近。警员到场时，一名男子上身中枪，人在屋外；进屋后又发现另一名男子中枪。两人都被送进附近医院。一人在医院不治，另一人到发稿时情况稳定。两兄弟的姓名没有公布。

警长办公室说，母亲先和一个认识这家人的男子发生口角。两个儿子上前劝阻，争执变成肢体冲突。对方掏出枪，把两个儿子都打了。母亲自己也掏出枪，朝对方开了火，打中了他。这个人中枪之后仍然跑了，方向不清楚，体貌也没有公布。到报道发出时没有逮捕。警长办公室没有说明口角是怎么开始的。凶杀侦探还在这所房子附近取证，请知情人拨305-471-TIPS。

《迈阿密先驱报》同一天下午引述警长办公室的声明：外面那名伤者是上身中枪，两人都由消防救援人员送医，一人死在医院，另一人情况稳定。全国广播公司迈阿密台也报道，这是家庭争执变成的枪击，对方中枪后仍然逃走。三家报道都写，到发稿时没有公布任何人的姓名，也没有宣布逮捕。

这是星期天上午的一案，和前一天新泽西商场里的开枪不是同一件事。戴德县要找的，是这一名已经中枪、仍然在逃的男子。`,
  },
  {
    slug: 'us-crime-baltimore-saturday-20261226',
    title: '巴尔的摩周六两起枪击，60岁男子中枪后稳定',
    summary: '巴尔的摩警方12月26日通报两起西区枪击。上午埃德蒙森大道一名60岁男子上身中枪，情况稳定，一名利害关系人被控制。夜里富尔顿大道抢劫未遂，52岁事主开枪，38岁嫌疑人头部擦伤。',
    keywords: ['巴尔的摩', '西区', '枪击', '抢劫未遂', '正当防卫'],
    desk: CRIME,
    cover: 'baltimore-scene.jpg',
    imageAlt: '巴尔的摩警方12月26日通报西区两起枪击',
    sourceName: '巴尔的摩警察局',
    sourceUrl: 'https://www.baltimorepolice.org/news/media-advisory-december-26-2026',
    content: `唐人日报12月27日讯：巴尔的摩警察局12月26日发了两份西区通报，是同一天的两起枪击，不是一件案子。

上午约10时50分，警员到埃德蒙森大道2900段。一名60岁男子上身有枪伤，送到医院，列为情况稳定。警员在朗伍德大道700段控制了一名利害关系人。通报没有写他是否已经被起诉。

晚上约10时40分，北富尔顿大道1300段，有人报警说武装抢劫未遂。52岁的男性事主说，三名身份不明的男子在一家商店外面，用枪指着他和同伴，要抢东西。事主说自己正当防卫，朝对方开了三枪，对方跑了。不久，其中一名38岁男子在华盛顿大道1800段被找到，头部有擦伤，送到医院，伤势没有生命危险。警方说，根据侦探已经拿到的证据，这名38岁男子出院后将被起诉。这起案子目前按武装抢劫和正当开枪调查，调查还没结束。

两起都在西区，相隔大约12个小时。60岁男子是上午的伤者，38岁男子是夜里抢劫未遂里被事主打中的人。不能写成同一个枪手。警方把夜里那起先写成正当开枪，依据是事主说三个人用枪抢劫，他开了三枪。38岁男子头部是擦伤，伤势没有生命危险。上午那起的利害关系人在另一条街被控制。两份通报都写着调查没有结束。西区同一天先是上午的枪伤，再是夜里的抢劫未遂。`,
  },
  {
    slug: 'us-crime-irving-marks-20261224',
    title: '欧文警方圣诞夜开枪打死持刀男子，家属说法不同',
    summary: '得州欧文警方说，12月24日下午接精神健康报警，27岁的Sterling Marks持刀向警员逼近，非致命武器没有停住他，警员开枪，他在医院死亡。在场家属说他没有逼近警员。',
    keywords: ['欧文', '得州', '警察开枪', '精神健康', '圣诞夜'],
    desk: CRIME,
    cover: 'irving-scene.jpg',
    imageAlt: '得州欧文圣诞夜警察开枪，27岁男子死亡',
    sourceName: 'CBS得州',
    sourceUrl: 'https://www.cbsnews.com/texas/news/irving-police-shooting-sterling-marks-christmas-eve-december-2026/',
    content: `唐人日报12月27日讯：得州欧文市，圣诞夜一名27岁男子被警察开枪打死。家属说，他们打911是为了给他的精神状况求助。警方说，他拿着刀向警员逼近。两边的说法没有对齐。

欧文警方说，12月24日星期四下午3时刚过，警员到奥康纳路处理一起精神健康报警。发言人的声明写道：警员在住宅里遇到一名持刀男子，口头命令他放下刀，他没有照做，继续向警员靠近。一名警员先用了非致命武器，他仍然拿着刀往前。警员称担心自己和别人的安全，开了公务用枪，打中他。他在医院被宣布死亡。

CBS得州报道，死者是Sterling Marks，27岁。家属说他有精神分裂症，在贝勒斯科特怀特多次接受过精神治疗。一名自称当时在场的家属对电视台说，Marks没有向警员逼近，他拿着刀是因为不想再回医院。警方在被问到武力使用规定时，另给了一份回应，没有改掉“他持刀逼近”这句。

这是圣诞夜的警察开枪，不是12月26日新泽西商场那一枪，也不是27日迈阿密那一案。死者姓名来自家属和电视台，持刀和开枪的经过是警方声明，家属在场的人否认他向前逼近。父亲对电视台说，儿子在圣诞节前一天没了。警方没有改掉持刀逼近这句。先用的是非致命武器，没有停住，然后是实弹。`,
  },
  {
    slug: 'ice-wapo-recruits-20261227',
    title: '华盛顿邮报点名22名新ICE警员，被指越权抓人和开枪',
    summary: '《华盛顿邮报》12月27日报道，它在法院文件里找到22名新入职的移民与海关执法局警员。联邦法官和州检察官指责的行为包括过度使用武力、宣誓后说谎和非法逮捕。',
    keywords: ['ICE', '华盛顿邮报', '新警员', '非法逮捕', '过度武力'],
    desk: ICE,
    iceStats: false,
    cover: 'recruits-scene.jpg',
    imageAlt: '华盛顿邮报12月27日报道新入职ICE警员被指越权',
    sourceName: '华盛顿邮报',
    sourceUrl: 'https://www.washingtonpost.com/immigration/2026/12/27/rushed-into-job-some-ice-recruits-made-unlawful-arrests-used-deadly-force/',
    content: `唐人日报12月27日讯：《华盛顿邮报》12月27日报道，移民与海关执法局为了尽快把人派上街，一批新警员还没有审完就上岗。报纸在法院文件和其他公开记录里找到22名新入职警员。联邦法官和州检察官的指责包括过度使用武力、宣誓作证时说谎，以及逮捕不合法。

报纸写道，有7名新警员被联邦法官指责非法逮捕、扣留美国公民，或者去抓一个并不是行动目标的人。另有10人出现在拘留异议里，法院认为文书有问题，或者事实撑不住执法局的说法。布朗克斯的一起案子里，警员逮捕了Angel Jesus Almonte。他比要找的人大约高5英寸、重70磅。联邦法官加里·布朗10月裁定这次逮捕不合法，并说警员的说法带有串通编造的全部特征。

开枪的案子有三起。缅因州比德福德，7月一个早晨，新警员David Brouillette拦下准备去上班的25岁哥伦比亚人Johan Sebastian Duran Guerrero。国土安全部说对方企图驾车离开，警员开了枪，Duran Guerrero死亡。邮报写，他并不是这次行动要找的人，挡风玻璃上有4个弹孔。波士顿环球报12月22日报道，国土安全部已经开除Brouillette，理由是把政府数据库用于私事，不是因为这起枪击。另一名去年入职的警员9月在得州奥斯汀向一名委内瑞拉男子开枪，当时没有佩戴配发的执法记录仪。

州里的案子里，Gregory Morgan Jr.在明尼苏达州亨内平县被控两项袭击，指他2月用枪指着驾车的人。Mario Alberto Morales 10月在休斯敦被控重罪袭击，指他开车撞人。国土安全部否认审查和训练不合格，也不愿确认这些警员的身份。该部说训练已经回到72天，并在补高风险拦车的课程。部长马克韦恩·穆林估计，上过缩短课程的人里，大约六成后来又接受了更多训练。`,
  },
  {
    slug: 'ice-detention-death-leon-20261221',
    title: '危地马拉校工拘押中死亡，研究者称今年已33人',
    summary: '42岁危地马拉人Silvestre Leon-Mateo 12月21日死在路易斯安那州门罗的里奇伍德惩教中心。研究者奥斯汀·科彻12月26日说，这是2026年第33起拘押死亡，是有记录以来死亡人数最多的一年。',
    keywords: ['ICE拘押', '死亡', '危地马拉', '路易斯安那', '里奇伍德'],
    desk: ICE,
    iceStats: false,
    cover: 'death-scene.jpg',
    imageAlt: '危地马拉校工在路易斯安那拘押所死亡',
    sourceName: '里约时报',
    sourceUrl: 'https://www.riotimesonline.com/ice-detention-deaths-2026-deadliest-year/',
    content: `唐人日报12月27日讯：42岁的危地马拉人Silvestre Leon-Mateo，12月21日死在路易斯安那州门罗的里奇伍德惩教中心。这家中心由私营运营商拉萨尔惩教公司经营。移民与海关执法局12月15日在田纳西州把他逮捕。他在库克维尔附近一所小学当校工。校长说，他温和、勤快，爱自己的家人。执法局说死因仍待确定。从逮捕到死亡是6天，人已经从田纳西转到路易斯安那，不是死在逮捕现场。

研究者奥斯汀·科彻12月26日写道，这是2026年的第33起拘押死亡。往前算到2003年布什政府时期，这是死亡人数最多的一个日历年。他把这起也算作本届政府的第64起。同一星期还有两起。37岁的墨西哥籍Ricardo Rojas-Morales和45岁的洪都拉斯籍Wilmer Omar Rivera-Yanez都在12月18日死亡。科彻说，这两起先把当年数字推到32，追平2004年的高峰，Leon-Mateo再把数字写成33。Rojas-Morales的初步死因是脑出血，Rivera-Yanez的死因同样待定。墨西哥总统克劳迪娅·辛鲍姆12月22日在记者会上，把Rojas-Morales的死亡称为令人愤慨。

全国移民项目到12月21日的数字是至少34起。它把释放后30天内死亡的人也算进去，执法局从6月起不再公布这类死亡，所以34和33差在口径，不是同一个人被数了两次。33是研究者按日历年的统计，不是执法局同一天发布的官方总表。里约时报12月27日把这名校工和这组年度数字放在一起。尸检结论还没有公布。`,
  },
  {
    slug: 'ice-christmas-deportation-video-20261224',
    title: 'ICE圣诞视频称只要大规模递解，片长17秒',
    summary: '移民与海关执法局12月24日中午过后发布17秒视频，英文字幕是圣诞只想要大规模递解，画面切到愿望已实现，警员戴头盔、举盾，背心写着递解行动办公室。',
    keywords: ['ICE', '圣诞', '大规模递解', '视频', '递解行动'],
    desk: ICE,
    iceStats: false,
    cover: 'video-scene.jpg',
    imageAlt: 'ICE圣诞夜视频字幕写只要大规模递解',
    sourceName: '国际商业时报',
    sourceUrl: 'https://www.ibtimes.co.uk/ice-christmas-eve-mass-deportations-backlash-1840890',
    content: `唐人日报12月27日讯：12月24日圣诞夜刚过中午，移民与海关执法局在自己的账号上发了一段17秒的视频。英文字幕写的是：圣诞我们只想要大规模递解。片子开头先是一段动画，角色说想召唤ICE，屏幕随即变黑，再打出“愿望已实现”。后面的画面是戴头盔的执法人员站在门口，前面有盾，另一处有人在屋外举枪。一名警员的背心上写着ERO，也就是执法与递解行动办公室。

这段视频是执法局自己发的，不是别人配的字幕。它把圣诞和大规模递解放在同一句里。国际商业时报12月25日报道了这段片子。部长马克韦恩·穆林当天对福克斯新闻谈执法时说，脚不会从油门上拿开。执法局没有就这段片子另行说明。

报道同时写到拘押死亡的另一个口径。彭博法律称，2026财年，也就是到9月30日为止，有37人在拘押中死亡，超过2004财年的28人，是财年纪录。这个37是财年数字。研究者按日历年统计到12月21日的死亡是33人。两个数不能当成同一个总数。视频本身没有宣布某一座城市当天抓了多少人，也没有列出航班。片子里没有念城市名，也没有念人数。ERO负责的是抓人、关押和递解。画面里的盾、头盔和背心，说明出镜的是递解部门，不是地方警局。`,
  },
  {
    slug: 'ice-dhs-five-arrests-20261223',
    title: '国土安全部公布五名定罪者被捕，罪名含谋杀和贩毒',
    summary: '国土安全部12月23日说，移民与海关执法局逮捕了5名已定罪的人，罪名包括弗吉尼亚的谋杀、堪萨斯的雇凶谋杀共谋、内布拉斯加对儿童的性侵，以及佛罗里达的可卡因共谋。',
    keywords: ['国土安全部', 'ICE抓捕', '谋杀定罪', '儿童性侵', '可卡因'],
    desk: ICE,
    iceStats: true,
    cover: 'arrests-scene.jpg',
    imageAlt: '国土安全部12月23日公布五名已定罪者被ICE逮捕',
    sourceName: '美国国土安全部',
    sourceUrl: 'https://www.dhs.gov/news/2026/12/23/worst-worst-ice-arrests-murderers-pedophiles-and-drug-dealers',
    content: `唐人日报12月27日讯：美国国土安全部12月23日公布，移民与海关执法局在前一天逮捕了5名它称为已经定罪的人。部长马克韦恩·穆林说，ICE天天在抓对公共安全有威胁的人。他就前一天的行动说，抓到的是谋杀犯、性侵儿童者和毒贩。边境已经超过19个月没有释放。在特朗普总统任内，有刑事犯罪记录的非法移民不受欢迎。

5人的定罪记录按通报列出。萨尔瓦多籍Felix Emilio Carrillo-Fuentes，在弗吉尼亚州切斯特菲尔德被判谋杀和非法伤害。墨西哥籍Brian Pizarro-Gill，在堪萨斯联邦法院被判跨州旅行实施雇凶谋杀的共谋。危地马拉籍Martin Larios-Ramos，在内布拉斯加麦迪逊被判两项三级儿童性侵。墨西哥籍Edgar Gomez-Roblero，在加州圣贝纳迪诺县被判对儿童的性犯罪中的抚摸，以及性侵。哥伦比亚籍Simon Montoya-Osorio，在佛罗里达南区联邦法院被判共谋分销5公斤可卡因。

通报写的是定罪之后的逮捕，不是这些罪名12月22日才发生。五个人分属五个州或联邦法院已经作出的判决，逮捕日是12月22日，公布日是12月23日。5公斤是佛罗里达那份联邦定罪里的可卡因数量，不是当天当场查获的重量。儿童性侵的两项是内布拉斯加已经作出的判决。姓名、国籍和罪名以国土安全部12月23日的名单为准。通报没有写5人分别在哪一条街被拦住，也没有写现在关在哪一座拘押所。`,
  },
  {
    slug: 'ice-michigan-detainer-20261223',
    title: '密歇根17岁女孩遇害，ICE要求县里执行拘留令',
    summary: '国土安全部12月23日说，15岁墨西哥籍Eli Emmanuel Nunez Santana被控12月14日在密歇根谢尔比镇刺死一名17岁女孩。ICE已于12月16日向马科姆县少年司法中心发出拘留令。',
    keywords: ['密歇根', 'ICE拘留令', '马科姆县', '17岁', '一级谋杀'],
    desk: ICE,
    iceStats: true,
    cover: 'michigan-scene.jpg',
    imageAlt: '国土安全部要求密歇根马科姆县执行ICE拘留令',
    sourceName: '美国国土安全部',
    sourceUrl: 'https://www.dhs.gov/news/2026/12/23/ice-lodges-detainer-illegal-immigrant-admitted-under-biden-arrested-nearly',
    content: `唐人日报12月27日讯：美国国土安全部12月23日要求密歇根州马科姆县执行移民与海关执法局的拘留令。通报里的人是15岁墨西哥籍Eli Emmanuel Nunez Santana。国土安全部说，他2022年12月从得克萨斯入境，随后在拜登政府时期被释放进美国。部长马克韦恩·穆林说，他本不该在这个国家。

通报称，他被控12月14日在谢尔比镇、受害者的公寓里刺死一名17岁女孩。部长说，这名女孩本该在这个圣诞节过18岁生日。国土安全部用的词是伤口近乎斩首。大约一个月前，警察已经在查这套公寓门上插着的一把刀。通报说，有画面拍到Nunez Santana在警察到来之前从受害者卧室的窗户爬出去。12月17日，他被以成年人身份起诉一级预谋谋杀。ICE的拘留令是12月16日送到马科姆县少年司法中心的。

受害者的姓名通报没有写。15岁、被控一级谋杀、要求县里不要在州案之外把他放走，是这份拘留令新闻稿里的事实。法院还没有判决。公寓门上的刀，以及他从卧室窗户爬出的画面，都写在这份12月23日的通报里。拘留令送到少年司法中心，是因为他仍是15岁。州检方已经按成年人起诉一级预谋谋杀。谢尔比镇在马科姆县。拘留令的日期是12月16日，起诉是12月17日，国土安全部把这件事公开是12月23日。`,
  },
];

function han(text) {
  const clean = String(text || '').normalize('NFKC').replace(/https?:\/\/\S+/gi, '');
  return (clean.match(/[\u3400-\u9fff]/gu) || []).length;
}

for (const article of articles) {
  const count = han(article.content);
  if (count < 400 || count > 1500) throw new Error(`${article.slug} 汉字 ${count}`);
  if (article.keywords.length !== 5) throw new Error(`${article.slug} 关键词`);
  const titleErrors = titleStyleErrors(article.title);
  if (titleErrors.length) throw new Error(`${article.slug} 标题：${titleErrors.join('；')}`);
  if (/[@]|x\.com|原帖|推文|网传|帖文/.test(`${article.title}\n${article.summary}\n${article.content}`)) throw new Error(`${article.slug} 公开稿带有帖子口吻`);
  article.han = count;
  console.log(article.slug, count);
}

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 700)}`);
  return text ? JSON.parse(text) : null;
}

async function coverFor(article) {
  const bytes = readFileSync(asset(article.cover));
  if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(article.slug + ' 封面不是可用图片');
  const path = `manual/2026/12/${article.slug}-scene.jpg`;
  const upload = await fetch(`${base}/storage/v1/object/article-images/${path}`, {
    method: 'POST',
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
    body: bytes,
  });
  if (!upload.ok) throw new Error(article.slug + ' 封面上传失败 ' + upload.status);
  return `${base}/storage/v1/object/public/article-images/${path}`;
}

const saved = [];
for (const article of articles) {
  const cover = await coverFor(article);
  const found = await rest('articles', {query: {select: 'id,metadata', slug: `eq.${article.slug}`, limit: '1'}});
  const current = Array.isArray(found) ? found[0] : null;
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
    category_id: article.desk.id,
    category_name: article.desk.name,
    primary_section: article.desk.section,
    topic_key: article.desk.topic,
    count_in_ice_stats: article.iceStats === true,
    source_name: article.sourceName,
    source_url: article.sourceUrl,
    metadata: {
      ...(current?.metadata || {}),
      copy_gate: 'source-review-v2',
      human_category_override: article.desk.name,
      desk: 'us-ice-fill',
      editorial_depth: 'standard',
      body_han: article.han,
    },
  };
  if (current?.id) {
    await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, body: row, prefer: 'return=minimal'});
    saved.push({slug: article.slug, han: article.han, updated: true});
    continue;
  }
  const inserted = await rest('articles', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      ...row,
      slug: article.slug,
      published_at: new Date().toISOString(),
      author: '唐人日报编辑部',
      status: 'published',
      visibility: 'public',
      automation_source: 'rolling-us',
      source_platform: 'web',
      source_account: article.sourceName,
      source_post_id: article.slug,
      external_id: article.slug,
    },
  });
  const live = Array.isArray(inserted) ? inserted[0] : inserted;
  if (!live?.id) throw new Error(`未写入 ${article.slug}`);
  saved.push({slug: article.slug, han: article.han, url: live.canonical_url || live.publication_path || ''});
}
const slugs = articles.map((item) => item.slug).join(',');
const placed = await rest('articles', {query: {select: 'slug,title,category_name,primary_section,topic_key,canonical_url', slug: `in.(${slugs})`}});
console.log(JSON.stringify({saved, placed}, null, 2));
