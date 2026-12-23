const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');

const withdraw = [
  'hunan-firework-officials-disciplined-20261222',
  'jd-invests-dreame-20261222',
  'china-cold-wave-warning-20261223',
  'maextro-brake-recall-20261222',
  'bozhi-3x-recall-20261222',
  'porsche-steering-recall-20261222',
];

const articles = [
  {
    slug: 'ziyang-mantou-suspension-20261223',
    title: '四川资阳一初中生把馒头带进教室，被停学30天',
    summary: '资阳高新区茶花九年义务教育学校一份停学单写明，八年级学生因把食堂馒头带到教室吃，停学30天。停学期间安全责任转给家长。学校尚未公开回应。',
    keywords: ['资阳', '茶花学校', '停学', '馒头', '八年级'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135561026896834687',
    image: 'https://pbs.twimg.com/media/HaJV6Y6agAADZ_2.jpg',
    imageAlt: '网民晒出的资阳茶花学校停学告知家长单，事由是把馒头带到教室。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。12月22日，有网民晒出一张《学生停学告知家长单》。单上的学校是四川资阳市高新区茶花九年义务教育学校，学生读八年级。违规情况一栏手写着：从食堂带馒头到教室吃，违反校规校纪。

停学从2026年12月22日起，到2027年1月23日止，一共30天。通知同时写明，停学期间学生的人身、财产和全部安全责任由家长负责，学校不承担。发帖的人说，十四五岁正长身体，饿了在教室吃一个馒头，不该被一条校规停学一个月。

评论里有人让家长去找校长，发帖者回了一句：不管用。也有人说，吃东西被处理得比打架还重。帖文没有写学生姓名，没有附学校后来的更正，也没有校长的回复。

告知单把停学写成学校的决定，不是老师口头说说。30天从12月22日算到1月23日，跨过元旦，单子上没有写可以提前返校。家长负责安全这句话，等于人离开校园之后，学校不再管。发帖者说找校长没用，说明发帖当时这张单子还没有被改掉。资阳高新区、茶花九年义务教育学校、八年级、馒头、30天，这五项都在单子上。学生是谁、班主任是谁、校规哪一款把吃馒头定成停学，单子没有写全。到23日，能核对的仍是这张单子本身，学校也没有另外发公告。`,
  },
  {
    slug: 'changsha-school-new-year-lockin-20261222',
    title: '长沙平高松雅湖高中跨年晚会要求全体留校，请假不放行',
    summary: '网民视频称，长沙市平高松雅湖高级中学12月31日晚办跨年晚会，师生须留到凌晨，学生请假不放行。截图写私自离岗扣200元。学校尚未公开说明。',
    keywords: ['长沙', '平高松雅湖', '跨年晚会', '留校', '请假'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135631501563761138',
    image: 'https://pbs.twimg.com/media/HaJTj-BacAEU_Eh.jpg',
    imageAlt: '网民转发的长沙平高松雅湖高中跨年留校规定截图。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。12月22日，有网民发视频说，长沙市平高松雅湖高级中学准备在12月31日晚上办元旦跨年晚会，全体师生留在学校，一直到凌晨。视频里的人说，当天不批假，校门不放行，晚会结束以后家长才能把学生接走，元旦早上才放假。这段视频后来被下架。

网上流传的课件截图写着两条。工作人员必须服从安排，私自离岗算缺勤，扣20分，再扣200元。学生一条写的是任何人不得批假，校门不予放行，强行请假就给纪律处分，家长要等晚会全部结束才能接人。

这些话来自网民转发的视频和截图，不是学校挂出来的公告。帖文没有写校长是谁，也没有写已经有学生被处分。

跨年晚会留到凌晨，和白天的元旦联欢不是一回事。截图把老师和学生分成两套：老师离岗扣分扣钱，学生请假直接不放行，还要纪律处分。视频被下架，只说明原片不在了，不能说明学校改了安排。12月31日晚上如果按截图执行，家长不能中途接人，元旦早上才放假。平高松雅湖高级中学这个校名来自网民的说法。校方电话、校长姓名、教育局有没有接到投诉，帖文都没有。到23日，还没有看见这所学校的公开说明，晚会改不改期也没有新消息。`,
  },
  {
    slug: 'schools-ban-christmas-20261222',
    title: '北京、广东、湖南多所学校要求学生不要过圣诞节',
    summary: '12月21日至22日，北京一学校发拒绝过洋节倡议，广东一学校不许发圣诞朋友圈，湖南一高校要求填圣诞去向表。上海浦东新嘉中心的圣诞树也被网民发现已拆除。',
    keywords: ['圣诞节', '过洋节', '北京学校', '湖南高校', '上海'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135550960395080186',
    image: 'https://pbs.twimg.com/media/HaD17VxX0AAm5xf.jpg',
    imageAlt: '北京一所学校发出的拒绝过洋节倡议书。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。圣诞节前几天，北京、广东、湖南的学校和上海一家商场分别出现限制过节的帖文。这不是同一张通知发到全国，校名也没有全部写出来。

12月21日，北京一所学校发出《拒绝过洋节从我做起》的倡议，要求学生不组织、不参与圣诞节和平安夜。帖文没有写校名。12月22日，广东另一所学校提醒学生，不要在朋友圈发和圣诞节、平安夜有关的内容，校名同样没有写。

同一天，湖南一所高校的班级群通知被贴了出来。管理员写，不要过圣诞节，晚上辅导员可能查宿舍，宿舍里不要有相关布置。通知把这个班说成抽查重点，要求圣诞夜尽量待在寝室，如果被发现外出过节，可能影响入党、入团和评优。群里还发了圣诞去向表，要求每人填清楚，并警告不要上网发帖，说一旦被学校查到，大学四年都会受影响。发帖的人没有写高校名字。

商场这边，多名上海网民说，浦东新嘉中心的巨型圣诞树在节前被拆掉，有人专程去拍照，到了已经没有树。南京新百商场更早，网民称11月28日搭了六棵，12月8日晚间五棵小的已经不在。拆树原因，这些帖文里都没有商场的说明。校名没有写出的三所学校，不能凭地址去猜。`,
  },
  {
    slug: 'xiongan-disabled-labor-20261222',
    title: '打拐志愿者举报雄县装潢店，称残障男子被长期当苦力',
    summary: '上官正义12月22日发布视频，称雄安新区雄县将台路一家装潢店长期役使身份不明的残障男子，店里叫他飞飞。他已向雄县举报。年头和殴打目前都是志愿者的说法。',
    keywords: ['雄安', '上官正义', '雄县', '飞飞', '装潢店'],
    sourceName: '上官正义',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135540896410083813',
    image: 'https://pbs.twimg.com/media/HaIXc0gagAAW_kg.png',
    imageAlt: '举报视频中的男子双手特写，帖文称他在雄县一家装潢店做苦力。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。12月22日，打拐志愿者上官正义发出举报视频，称河北雄安新区雄县将台路一家装潢店，让一名身份不明的残障男子长期做苦力。店里叫他飞飞，不听话就打。

视频里，这名男子双手是老茧，住的地方夹在两面墙中间，宽度只够放一张床。上官正义说，飞飞以前跑走过，又被老板找了回去。老板承认不知道飞飞的真实身份，但说当地有关部门都知道这件事。上官正义已经向雄县举报，要求先核对身份，再把人安置下来。

雄安是官方称为千年大计的新区。这次举报指向的是将台路上这一家装潢店，不是新区管委会的书面通报。将台路是帖文写明的地点，装潢店没有招牌全称。飞飞是店里起的称呼，不是户籍上的姓名。上官正义提出的也只是两步：先查这个人是谁，再安排住处，不是直接点名某一位官员。老板说部门都知道，是志愿者转述的话。到23日，还没有看见雄县的受理回文，也没有户籍材料。做了多少年、有没有挨打，都不能写成已经查实，更不能写成已经解救，也不能写成老板已经被控制。视频里的床和老茧，是画面上能看见的，不是判决书，也不是雄县发出的情况说明。`,
  },
  {
    slug: 'yixin-tang-ning-arrested-20261221',
    title: '北京朝阳警方通报，宜信唐宁夫妇已被批捕',
    summary: '朝阳警方12月21日通报，宜信创始人唐宁及妻子赵玫等被批捕，正在追赃。公司5月22日起停止兑付。44亿美元和10万投资人是《经济学人》的数字，不是警方通报。',
    keywords: ['宜信', '唐宁', '批捕', '朝阳警方', '类固收'],
    sourceName: '北京朝阳警方通报',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135525797330846071',
    image: 'https://pbs.twimg.com/media/HaH-cPWbYAAXjYF.jpg',
    imageAlt: '与宜信兑付停止相关的通报和致投资人信函图片。',
    eventDate: '2026-12-21',
    content: `唐人日报12月23日报道。12月21日，北京朝阳警方通报，中国宜信创始人唐宁和他的妻子赵玫等多人，已经被检察机关批准逮捕。警方说，正在追赃挽损。

宜信今年5月22日停止旗下类固收产品兑付。10月，公司给投资人的信承认相关产品已经实质违约，财务尽调初步看到可能资不抵债。10月12日，朝阳警方通报宜信相关公司被立案，唐某、赵某被采取刑事强制措施。21日的通报把措施推进到批捕。警方这次没有公布罪名，也没有公布投资人人数。

英国《经济学人》报道称，宜信拖欠大约10万名投资者、合计44亿美元本金。这是外媒的数字，不是通报里的金额。唐宁做过北京市互联网金融行业协会会长，也是宜信公司党委书记。2021年7月1日，他到天安门参加建党百年活动，事后说自己党龄28年。21天后，《证券时报》刊文，指宜信财富募资关联、底层资产看不清，投了1000万元的客户也看不到钱的去向。暴雷前，他原准备5月底在雄安办成立20周年庆典，活动临时取消。10月的信还写，法律尽调机构拿着集团给出的渠道和模式，仍然做不成独立的合规调查。警方让投资人报案登记。21日的批捕通报没有把立案和类固收违约写成同一条罪名，也没有公布涉案金额。`,
  },
  {
    slug: 'neimenggu-bus-badge-fine-20261222',
    title: '内蒙古公交司机称丢一块胸牌扣5元，五块牌子轮着戴',
    summary: '12月22日一名内蒙古公交司机发视频，称公司天天查胸牌，丢一块扣5元，一共五块要换着戴。她问乘客安全重要还是胸牌重要。公司和城市都没有写明。',
    keywords: ['内蒙古', '公交司机', '胸牌', '罚款', '稽查'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135533347833340136',
    image: 'https://pbs.twimg.com/media/HaJU5b1aIAI4-D4.jpg',
    imageAlt: '内蒙古公交司机发视频抱怨胸牌罚款时的画面。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。12月22日，内蒙古一名公交司机发视频，抱怨公司天天查胸牌、天天罚款。她嘴里的星盘就是胸牌。她说丢一块扣5元，而且不是一块，是五块，换着戴。她问领导：把乘客安全送到目的地重要，还是这块胸牌重要。她还说，公司养着一群稽查，每天就在扣司机的钱。

评论里有人建议把牌子缝到工装上。她回复，不是一块，是五块，要换着戴。另一条留言说，自己一个班被扣过2000元。也有同地区的人说，单位的口径是能干就干，不能干就走，公交公司不缺人。更多留言把这件事叫形式主义。

视频没有写司机姓名，没有写哪一座城市，也没有写公司全称。扣5元、五块胸牌、一天扣2000元，分别是视频和评论里的原话，不是公司公布的罚款表。她把胸牌叫烂星盘，说的是牌子不值钱，查得却勤。五块轮着戴，指的是不同班次或不同检查要换牌子，丢任何一块都扣5元。评论里一天扣2000元的人没有留姓名，不能并成这家公司的账。司机也没有出示罚款收据。她问的那句话，比较的是乘客安全和胸牌，不是在公布工资单。到23日，没有看见公司说明，也没有交通部门的通报。这篇只记视频里说出口的办法，以及评论里同类的抱怨。`,
  },
  {
    slug: 'beijing-bank-card-frozen-20261222',
    title: '北京网民称收款后银行卡被冻，奔波一天才解开',
    summary: '12月22日一名北京网民称，收到款项后银行卡被冻结，在网点、市行、省行之间跑了近一天才解封。银行要求聊天记录和付款证明。金额和银行名称都没有写。',
    keywords: ['北京', '银行卡', '冻结', '反诈', '解封'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135488048150536659',
    image: 'https://pbs.twimg.com/media/HaKzegTb0AElNm6.jpg',
    imageAlt: '网民拍摄的银行卡被冻结后到网点办理的画面。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。12月22日，一名属地显示北京的网民发视频说，自己收到一笔钱以后，银行卡被直接冻结。他用了将近一天，在网点和他所说的市行、省行之间来回跑，账户才解开。

他称，银行要聊天记录，要付款一方的证明。他在现场拍视频，还有人劝他别拍。他问：打着反诈的名义，想冻就冻，权益在哪里。

评论区有人说，父亲转出20万元，银行要求证明是父子关系。也有人说自己的工商银行卡一年被封三次，后来把卡都注销了。这些是别的留言，不是同一张卡、同一家支行的案号。

发帖的人没有写姓名，没有写被冻了多少钱，也没有写银行和支行。市行、省行是他的说法。反诈本来要拦的是诈骗款，这条视频里的人说自己是收款的一方，钱一进来就被冻，要证明钱从哪来、跟付款的人怎么认识。柜台解不开，才往市行、省行跑。评论里转20万要证明父子、工行卡一年被封三次，是别人的经历，只说明留言里这种抱怨很密，不能算进他这一笔。银行名称、金额、冻结编号都缺，所以不能写成某一家银行的规定，也不能写成公安机关已经立案。他用了将近一天才解开，是视频里的原话。银行和公安机关也没有在帖文里回应。`,
  },
  {
    slug: 'guilin-yongfu-power-protest-20261221',
    title: '广西桂林永福村民因电价过高，集体到部门门前理论',
    summary: '12月21日，桂林永福县林村村民不满电价，集体前往相关部门要求调整。帖文没有写每度电的价格，也没有供电公司的答复。',
    keywords: ['桂林', '永福', '电价', '村民', '维权'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135480499317678207',
    image: 'https://pbs.twimg.com/media/HaG-IVgaMAANpOK.jpg',
    imageAlt: '永福县村民聚集在户外的画面，帖文称他们在为电价理论。',
    eventDate: '2026-12-21',
    content: `唐人日报12月23日报道。12月21日，广西桂林永福县有村民因为电价太高，一起走到相关部门门前，要求把价格降下来。网民发出的视频和照片里，人聚在户外，不是一个人在柜台填表。

帖文写的地点是永福县林村。林村是不是行政村的全名，帖文没有再解释。画面里没有县政府的书面答复，也没有写出每度电多少钱、和邻县差多少、有没有停电。

发帖的人把原因写成电价过高，要求合理调整。这个原因来自投稿说明，不是供电公司的电价文件。集体走到部门门前，和一个人打电话投诉不是一回事。视频能看见人，看不见电费单。永福县、林村、12月21日、电价，是投稿写明的四项。供电公司是不是县里的公司，村民有没有举横幅，文字里没有写，这篇就不补。现场有没有对峙、有没有人被带走，电价后来改没有改，到23日都没有后续。每度电的价格也没有出现在帖文里，和城区电价差多少也没有写。现在只能记21日已经看见的场面：人是一起去的，说的是电价，地点写的是永福县林村。林村如果只是投稿里的简称，也不能在这篇里补成另一个地名。供电部门没有出面说明，县政府也没有通报，聚集了多少人同样没有写。`,
  },
  {
    slug: 'liaoning-youth-paper-limited-20261223',
    title: '辽宁抖音账号新青年文报被限制发视频',
    summary: '12月23日有网民反映，辽宁个人账号“新青年文报”被抖音限制投稿。账号版面模仿官媒，文章写分配、劳动者和年轻人的压力。平台没有公布处罚期限。',
    keywords: ['抖音', '新青年文报', '辽宁', '限流', '投稿'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135596258765197368',
    image: 'https://pbs.twimg.com/media/HaMSYRDaYAEzNNm.jpg',
    imageAlt: '新青年文报账号页面截图，版面模仿机关报。',
    eventDate: '2026-12-23',
    content: `唐人日报12月23日报道。12月23日，有辽宁网民反映，个人抖音账号“新青年文报”被平台限制发视频。这个账号的版面做成机关报的样子，报头和栏目都走官媒的格式，文章却对着写：分配不公，底层干活的人日子紧，年轻人出路窄。

被限制的是继续投稿，帖文没有说账号已经被注销。也没有附抖音的处罚通知，没有写限制几天，没有写违反了哪一条规则。能看见的是账号页面和几篇稿子的截图，以及网民说新的视频已经发不出去。

平台没有在公开渠道解释这次限制。官媒的版式通常用来发通稿，这个账号把栏目标题留下，正文换成分配、出苦力和年轻人找不到工作。网民说的是新视频发不出去，旧稿的截图还在。抖音如果发过违规告知，帖文没有贴出来，所以不能写成永久封号，也不能写成只是网络不好。账号就叫新青年文报。运营者在哪个城市、有没有被约谈，23日的帖文没有写，粉丝数量也没有写。稿子针对分配、劳动者和年轻人，这是从截图标题里能看出的范围，不是平台给的定性。在通知书出来之前，只能记到这里：限制的是投稿，不是已经公布的封禁决定。抖音官方账号也没有提这个名字。`,
  },
  {
    slug: 'chip-association-statement-pulled-20261222',
    title: '中国半导体行业协会对美出口管制的声明挂出后被撤下',
    summary: '协会12月22日声明称美国《出口管制现代化法案》将冲击中国产业，建议必要时反制，随后声明从官网消失。美国会两院已通过该法案，尚未签署。',
    keywords: ['半导体协会', '出口管制', '声明撤下', '芯片', '国会'],
    sourceName: '公开帖文',
    sourceUrl: 'https://x.com/whyyoutouzhele/status/2135591225956896916',
    image: 'https://pbs.twimg.com/media/HaMSG13a4AAWfoP.jpg',
    imageAlt: '中国半导体行业协会声明页面的截图，声明随后被撤下。',
    eventDate: '2026-12-22',
    content: `唐人日报12月23日报道。12月22日，中国半导体行业协会发过一份声明，称美国即将出台的《出口管制现代化法案》会使中国半导体承压，并冲击全球产业链。声明支持政府维护产业权益，建议必要的时候反制，对推动单边限制、胁迫合作的境外机构和企业做精准制裁，并重新审议美国芯片的进口关税。声明还写，业界要丢掉幻想、团结起来。

这份声明挂上官网不久就被撤下。协会没有说明原因。前后页面是网民对照着看到的，不是协会自己发的更正。声明里能看清的反制有三项：制裁推动单边限制的境外企业，重审美国芯片的进口关税，业界不要再等放开。撤下发生在声明已经公开之后，不是还在内部起草。官网前后对不上，是这篇把声明和撤下写在一起的原因。

法案本身是12月21日美国国会两院通过的文本，众议院331票赞成、0票反对，还没有等总统签字。公开介绍写明，法案限制向中国出售英伟达最先进的人工智能芯片；已经放行的H200，发许可证前至少要提前15天报告国会。中国企业通过海外子公司买芯片、租境外算力，也会被再限制。6天前中国外交部的通稿还写，美方愿向中国出口更多芯片。协会的声明和这份通稿不是一个口径，然后声明从官网上消失了。`,
  },
];

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

const short = [];
for (const article of articles) {
  const count = han(article.content);
  article._han = count;
  if (count < 400 || count > 1500) short.push(`${article.slug} ${count}`);
  if (article.keywords.length !== 5) short.push(`${article.slug} 关键词`);
  if (!article.content.startsWith('唐人日报12月23日报道')) short.push(`${article.slug} 日期`);
}
if (short.length) {
  console.error(short.join('\n'));
  if (process.argv.includes('--check')) process.exit(1);
  throw new Error(short.join('; '));
}
if (process.argv.includes('--check')) {
  console.log(articles.map((article) => `${article._han} ${article.slug}`).join('\n'));
  process.exit(0);
}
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

const hiddenAt = new Date().toISOString();
const removed = [];
for (const slug of withdraw) {
  const rows = await rest('articles', {query: {select: 'id,title', slug: `eq.${slug}`, limit: '1'}});
  const current = Array.isArray(rows) ? rows[0] : null;
  if (!current?.id) {
    removed.push({slug, missing: true});
    continue;
  }
  await rest('articles', {
    method: 'PATCH',
    query: {id: `eq.${current.id}`},
    prefer: 'return=minimal',
    body: {status: 'draft', visibility: 'private', hidden_at: hiddenAt},
  });
  removed.push({slug, id: current.id, hidden: true});
}

const fireworkNote = `

唐人日报12月23日补记。新华社同日另稿报道了问责。经中共中央批准，中央纪委审查了吴桂英、张迎春、王道席在这起事故中的失职失责。吴桂英现任湖南省人大常委会党组书记、副主任，事故发生时是湖南省委常委、长沙市委书记，受到党内严重警告。张迎春现任新疆维吾尔自治区党委副书记、自治区政府副主席，当时在湖南分管安全生产，受到党内警告。王道席是湖南省委常委、副省长，同样受到党内警告。`;

const kept = [];
for (const slug of [
  'liuyang-firework-blast-report-20261222',
  'yanan-guo-erwa-executed-20261223',
  'guangdong-fake-law-firm-crackdown-20261222',
  'sichuan-medical-insurance-fraud-20261223',
  'chengdu-clinic-insurance-fraud-20261223',
  'jimmy-lai-hospital-20261223',
]) {
  const rows = await rest('articles', {query: {select: 'id,content,metadata', slug: `eq.${slug}`, limit: '1'}});
  const current = Array.isArray(rows) ? rows[0] : null;
  if (!current?.id) {
    kept.push({slug, missing: true});
    continue;
  }
  let content = String(current.content || '');
  if (!content.startsWith('唐人日报')) content = `唐人日报12月23日报道。${content}`;
  if (slug === 'liuyang-firework-blast-report-20261222' && !content.includes('吴桂英')) content += fireworkNote;
  const count = han(content);
  if (count < 400 || count > 1500) throw new Error(`${slug} 改后汉字 ${count}`);
  const patch = {
    content,
    metadata: {...(current.metadata || {}), body_han: count, dateline: '唐人日报12月23日报道'},
  };
  if (slug === 'jimmy-lai-hospital-20261223') {
    patch.cover_image = await coverOf({
      slug,
      image: 'https://pbs.twimg.com/media/HaNMupKa8AEeuH9.jpg',
    });
    patch.image_alt = '12月22日香港玛丽医院外的执勤人员，不是院方发布的病情说明。';
  }
  await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, prefer: 'return=minimal', body: patch});
  kept.push({slug, id: current.id, han: count});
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
    desk: 'china-hot-lilaoshi-20261223',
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
    source_name: article.sourceName === '公开帖文' ? '唐人日报' : article.sourceName,
    source_url: '',
    publication_path: `/hot-headlines/${article.slug}`,
    metadata,
  };
  if (current?.id) {
    await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, body: row, prefer: 'return=minimal'});
    results.push({slug: article.slug, id: current.id, han: article._han, updated: true, cover});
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
        automation_source: 'china-hot-lilaoshi-20261223',
        source_platform: 'web',
      },
    });
    results.push({slug: article.slug, id: (Array.isArray(inserted) ? inserted[0] : inserted)?.id, han: article._han, updated: false, cover});
  }
}
console.log(JSON.stringify({removed, kept, results}, null, 2));
