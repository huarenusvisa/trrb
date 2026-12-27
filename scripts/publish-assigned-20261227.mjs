import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const asset = name => join(here, 'assets/assigned-20261227', name);

const articles = [
  {
    id: '2136748875612553547',
    user: 'jiamihui',
    created: '2026-12-26T09:00:05.000Z',
    title: '岳阳男子对话称女方报了强奸，警方通报还没见到',
    summary: '岳阳一段对话里，名叫魏豹的人写女方报警说他强奸，女方转过500元并写下放过我。俱乐部海报和群聊都在，强奸没有警方通报。',
    tags: ['岳阳', '台球助教', '魏豹', '微信转账', '警方通报'],
    imageAlt: '12月24日群聊截图，球桌旁站着穿制服的人，不是警方通报',
    coverUrl: 'https://pbs.twimg.com/media/Hac8PaeagAAUH19.jpg',
    content: `唐人日报12月26日讯：岳阳台球圈26日流传一段说法，称绰号土方刀枪炮的人喝醉以后，在包厢里对女助教实施强奸，女方当时没有声张。能对着图片核对的，不是警方笔录，是一张俱乐部海报和几段聊天。

海报是8号台风台球俱乐部的立牌，写着激情台球对决，下面标着高级助教。聊天窗口的名字是AAA土方豹哥。12月11日下午1时07分，女方先问，助教预约是不是要先发88.8元。对方回：“你报警说我强奸？不是给你现金500了？”他接着自称魏豹，说自己在岳阳干这些年，没见过人跟他这样要钱。女方写，这行的规矩是先上车、后补票，让他再转1499元。

12月12日凌晨0时07分，对话还在。女方说500元打发不了。对方回的是骂人的话。女方接着写“我错了哥，我再也不敢了”，转出500元，收款人写成AAA土方豹哥，下一句是“这些钱给你，放过我”。另一段里，对方写“强奸是刑事案件，你都报警了”，又说刑事不能撤诉，除非女方承认自己报了假警。

12月24日的群聊把说法拆开了。有人写“不像强奸”，有人写台球助教老套路、钱不到位就报警。群里贴了一张球桌照片，几名穿制服的人站在桌边，脸被挡住，看不出是不是同一次现场，也看不出处理结果。到26日，没有看到岳阳警方就所谓强奸发出通报，没有立案文书，也没有鉴定材料。500元和“放过我”只说明对话里出现过这些字，不能当成强奸已经查实，也不能当成私了已经成立。群聊里关于卖淫的猜测，同样没有证据。`,
  },
  {
    id: '2136975871017722136',
    user: 'cuichenghao',
    created: '2026-12-27T00:02:05.000Z',
    title: '北京地铁22号线开通，河北段实名进站传故障',
    summary: '22号线12月26日开通，红庙到平谷约78公里。河北5站进站要实名。乘客称当天上午实名系统故障，人多后车站放行，开通通报没有写这次故障。',
    tags: ['北京地铁22号线', '燕郊', '实名核验', '平谷', '红庙'],
    imageAlt: '22号线站厅乘客过闸，评论称实名系统故障后车站放行',
    coverUrl: 'https://pbs.twimg.com/media/HagQMu7XEAAirva.jpg',
    content: `唐人日报12月26日讯：京冀第一条跨省地铁26日开通。22号线红庙到平谷的首班车，5时30分从两端对开。北京市交通委、市重大项目办和河北三河市此前通报，这条线大约78公里，20座车站，北京段15座，河北段5座，站名是燕郊、神威大街、潮白大街、高楼、齐心庄。燕郊到北京城市副中心的北运河东大约11分钟，到朝阳红庙大约37分钟。票价按北京现行制式，跨省连续计费，不另收一次起步价。

河北这5站进站要做人票合一的实名核验。开通通报建议乘客提前把身份和乘车凭证绑好，也可以到窗口办。去北京方向，乘客讨论里提到要先在亿通行完成实名。

开通当天，乘客一侧传出故障。一段站厅视频的字幕写，22号线神威大街一带系统故障。视频下面的说明写，看到视频时大约9点，实名认证过不去，人越聚越多，情绪上来以后，车站直接放行。另一条评论写，公安人脸识别接口到了上限。这些是乘客的说法。北京和三河的开通通报里，没有看到对这次故障、放行或接口上限的说明。开通前公布的时刻是另一回事：红庙到平谷的全程车末班22时，红庙到潞源东的区间车末班23时，工作日高峰全程车间隔大约9分40秒。26日能够核对的是，22号线已经载客，河北段5站按规定要实名进站。故障持续了多久、放行了多少人，通报里没有数字。`,
  },
  {
    id: '2136975356703941115',
    user: 'whyyoutouzhele',
    created: '2026-12-27T00:00:02.000Z',
    title: '娄底22岁女教师校内身亡，校长否认存在排挤',
    summary: '澎湃新闻报道，娄底22岁在编女教师小雨今年5月6日死在学校厕所，警方认定为自行燃炭，不是刑事案件。母亲怀疑排挤，校长否认，工亡未获认定。',
    tags: ['娄底', '小雨', '澎湃新闻', '工亡认定', '在编教师'],
    imageAlt: '报道页面上的聊天记录，以及校长称不存在排挤的回应',
    coverUrl: 'https://pbs.twimg.com/media/HacpcelawAArEvi.jpg',
    content: `唐人日报12月26日讯：澎湃新闻26日报道，湖南娄底一名22岁的乡镇小学在编女教师，报道中称小雨，今年5月6日被发现死在学校厕所。警方鉴定为自行燃炭造成的急性一氧化碳中毒，不属于刑事案件。今年5月底认定死因后，7月审查认为没有犯罪事实，出具了不予立案通知书。

民警曾给家属一份遗书，说轻生和失恋有关。母亲陈艳后来拿到的聊天记录不是这个说法。记录里有一句：“感觉一旦涉及到和这些同事一块，就自动把我排除在外。”陈艳怀疑女儿生前被排挤，任务也被往重里摊，希望查清的是她在学校经历了什么，而不是只留下失恋一种解释。

12月25日，被点到的政教处教师告诉澎湃新闻，陈艳的说法片面，她们没有排挤小雨。教师说，周五排课有过争执，政教处课比较多，想调整，小雨不同意，希望早点下班，最后那个周五没有调课。教师还说，学校对小雨关爱有加，她觉得有压力时学校会帮着考虑。校长对澎湃新闻说，教导处按工作需要正常排课，没有针对哪个人，不存在排挤和加重工作压力的情况，教育部门随时准备慰问家属。

学校替小雨申请过工亡，当地人社局没有认定。理由是死亡不是在工作岗位突发疾病，不符合法定条件。报道里和遗书中的感情有关的男子小立，拒绝接受采访。排挤有没有发生，现在是家属手里的聊天记录对上校方的否认。警方已经排除刑事案件。这起死亡没有被写成已经查实的校园逼迫。`,
  },
  {
    id: '2136817577397817772',
    user: 'mengmeng5yy',
    created: '2026-12-26T13:33:05.000Z',
    title: '沈阳中山广场视频称有人喊习下台',
    summary: '26日视频配文称，沈阳中山广场有人高喊习近平下台，两辆警车到场。画面是夜里的塑像和人群，喊的句子和警车数量画面里没有写明，也没有警方通报。',
    tags: ['沈阳', '中山广场', '习近平', '夜间视频', '警车'],
    imageAlt: '夜间广场，一座举手塑像前站着人群',
    coverPath: asset('shenyang-square.jpg'),
    content: `唐人日报12月26日讯：26日，一段沈阳中山广场的视频配上文字传开。文字说，下午有人在广场高喊习近平下台，两辆警车随后到场监视。

画面是夜里。一座一手高举的塑像立在台座上，台座四周是群像。台阶下有人举着一面红旗，旗上有头像，黄字折在旗面上，句子读不清。另一段镜头里，塑像前站着一圈人，多数背对镜头，旁边的楼亮着灯，夜空有一道白气。配文写的是下午，传出来的画面却是夜里。两段都只有大约7秒。抽样看过的这几秒，没有听清有人喊了哪一句，也没有数出两辆警车。塑像和广场对得上配文写的中山广场，对不上的是口号和警车。

到发稿，没有看到沈阳警方或广场管理方说明这段视频，没有通报有人被带走，也没有通报现场发生了什么。“习下台”和“两辆警车”只写在配文里。旗上的黄字没有读清，不能把配文里的口号记成旗上的句子。两段视频都只有几秒，看不出广场上有多少人，也看不出有没有人被拦住。视频能够让人看见的，是夜里塑像前有人群，有人举着旗。冬衣、背影、塑像和红旗，是这几秒里反复出现的东西。镜头里没有警车车身，也没有人被带走的画面。喊了什么，警方做了什么，仍然没有公开说明。`,
  },
  {
    id: '2136863464010211415',
    user: 'Suozhang_NY',
    created: '2026-12-26T16:35:25.000Z',
    title: '坏婆娘被质疑绿卡投票，自称2016年起就投过票',
    summary: '一篇26日文字质疑绰号坏婆娘的人：她写下2016年、2020年和2024年都投了票，又写母亲20年前带500美金来美。文字说时间对不上，删页面是怕入籍要填过去5年用过的名字。没有判决。',
    tags: ['坏婆娘', '投票自述', '500美金', '入籍年限', '绿卡'],
    imageAlt: '她写下2016年、2020年和2024年都投票给了这位总统',
    coverUrl: 'https://pbs.twimg.com/media/Haep_vzWEAAINo3.jpg',
    content: `唐人日报12月26日讯：26日一篇文字质疑绰号坏婆娘的人把页面删了。文字说，很大可能是因为2027年1月19日起，申请入籍要填过去5年用过的名字，公开内容会被拿去核对。文字紧接着抓住的，是她自己写下的投票。

她的页面上写着：“我在2016年、2020年和2024年都投票给了这位总统。”下一句写的是特朗普。同一段还说，民主党人继续缴纳税款，却被自己的党派剥削。2022年3月20日，她写母亲：20年前这个女人只身一人带着500美金来到美国，靠自己把家人都接到美国，73岁还这么好看。她称这是家里最值得炫耀的人。

文字就用这两段来质疑。她说2016年就投了票。文字先刨掉入籍要等的5年，又说国务院2003年到2005年的排期里，成年未婚子女平均等9年，母亲最早也得在2002年提出申请。文字说，这和她写的时间对不上。500美金只身来美是她自己的句子。文字不另写母亲的身份，只把这句话摆出来，让人自己想。文字由此说，2016年投票那句是谎话。还不是公民，却公开写成投过票的人，文字称之为联邦重罪。如果票真的投进去了，文字说那就更重。文字还补了一句：成天讲民主党作弊的人，自己却是拿着绿卡去投票。

页面上能够核对的，是她写下的三年投票，和2022年那句母亲带500美金来美。母亲哪一年来、以什么身份入境，女儿哪一年拿到绿卡或成为公民，这篇文字没有附上文件。删页面是不是因为那张表，文字写的也是很大可能性，不是已经查明。投票有没有发生、是不是违法，没有见到判决。质疑停在她自己写下的句子上。`,
  },
  {
    id: '2137019684645978561',
    user: 'MrJiangLife',
    created: '2026-12-27T02:56:11.000Z',
    title: '肯尼亚警方拘押两名中国男子，涉嫌盗划9182万先令',
    summary: '肯尼亚刑事调查局通报，内罗毕一家外汇汇款公司11月26日至28日被进入M-Pesa短码，91822330先令转入200多个号码。赵博、马谦12月24日登记，罪名栏写计算机欺诈，尚未判决。',
    tags: ['肯尼亚', '赵博', '马谦', 'M-Pesa', '计算机欺诈'],
    imageAlt: '赵博举着刑事调查局西兰兹登记板，桌上是手机、电话卡和电脑',
    coverUrl: 'https://pbs.twimg.com/media/Hag4ErVa4AAhFKf.jpg',
    images: [
      {url: 'https://pbs.twimg.com/media/Hag4ErRbIAA2Y6d.jpg', caption: '马谦的登记板写着2001年10月1日生，12月24日按计算机欺诈登记'},
    ],
    content: `唐人日报12月27日讯：肯尼亚刑事调查局12月25日通报，内罗毕一家做外汇和国际汇款的公司，11月26日至28日被非法进入M-Pesa收款短码，91822330肯尼亚先令被拆开转进200多个手机号，报道换算约71万美元。两名中国男子的登记板日期是12月24日。

第一块板写赵博，别名BOY K，1999年5月9日生，男，中国籍，住址基利马尼。第二块板写马谦，2001年10月1日生，同样是中国籍、基利马尼。两块板抬头都是刑事调查局西兰兹。罪名一栏写的是计算机欺诈，依据2018年计算机滥用与网络犯罪法第26条。手机号写在板上，正文不照抄。桌面上摊着按键手机、绿色的Safaricom电话卡底板、几台笔记本电脑和一台平板，旁边还有护照。

肯尼亚媒体引调查局的话说，查获81张Safaricom卡底板、41张登记在别人名下的电话卡、41部手机、6台笔记本电脑和1台平板。探员拿法院令调了两家金融机构的流水，才摸到这两个人。报道称顺着资金查的是吉吉里的探员。两人仍在羁押，其余同伙还在追，被转走的钱追回没有公布。

登记板上的罪名还不是判决。调查局的通报也没有说案子已经审完。照片上能核对的，是姓名、出生日期、12月24日的登记、基利马尼和计算机欺诈这行字。91822330先令、11月那三天、200多个号码，以及手机和卡的数量，来自调查局通报的转述，不是从桌上逐件点出来的。`,
  },
  {
    id: '2137012027474297281',
    user: 'cuichenghao',
    created: '2026-12-27T02:25:45.000Z',
    title: '几段自述称体制内深陷网贷，月薪四千负债几十万',
    summary: '几段没有署名的自述把体制内、国企、事业编和副科写成网贷重债。到手4000到7000，写出来的债从20多万到一百多万。没有借据，催收新规保护自己人只是旁边的猜测。',
    tags: ['网贷', '体制内', '事业编', '副科', '月薪'],
    imageAlt: '自述写体制内网贷60个、年利息14万多，国企负债30多万',
    coverUrl: 'https://pbs.twimg.com/media/HagxGx6WYAAy8sB.jpg',
    images: [
      {url: 'https://pbs.twimg.com/media/HagxGx2WcAAu-2J.jpg', caption: '事业编到手4000却写出38万额度，副科负债一百多万'},
    ],
    content: `唐人日报12月27日讯：27日，几段没有署名的自述被放在一起传。旁边的说明写成：体制内已经成了网贷重灾区，因为身份特殊，审批容易，很多人管不住，利息越滚越重，要么被压垮，要么去干腐败的事。说明还猜，不许暴力催收，是因为自己人中了招。这是猜测，不是监管机关的文件。

自述里能逐句读到的是这些。有人写，老婆在体制内，网贷60个，这辈子上不了岸，年利息14万多。有人写，对象在国企，负债30多万，每天必须星巴克，晚饭要去饭店，不吃小馆子。每月到手6500，星巴克加晚饭估计花2000到3000，为了花钱而花钱。有人写表妹在苏北乡下的街道事业编，到手工资4000，银行网贷给了38万额度，已经借了20多万。有人写表哥是副科，网贷、信用卡和私人借贷拢共一百多万，老婆跟娘家借了40万。工资7000打卡，每月划扣5000，原话是都不懂他怎么活。

还有一段写第一个男朋友在部队当兵，信用卡额度10万，到处都有网贷，句末是100多万，中间几个字被挡住，看不清欠的是什么。一条标着12月27日、安徽的留言自称以前做金融，写道，事业单位、公务员、老师这些人借网贷的很多，因为有公积金，只要征信没有逾期，大概率能批。他们不去正规银行贷款，都是点网贷，这里1万到2万，那里几千几百。

这些都是自述。没有借据，没有姓名，也没有单位盖章。60个网贷、38万额度、一百多万，只说明句子是这么写的。说明里把催收限制说成保护自己人，同样没有拿出文件。能对照着看的，是工资和负债：到手4000、6500、7000，写出来的债是20多万、30多万和一百多万。`,
  },
  {
    id: '2136993785955467555',
    user: 'giantcutie666',
    created: '2026-12-27T01:13:16.000Z',
    title: '财新称黑客借AI划走企业款，个别账户损失数百万元',
    summary: '财新12月26日报道，黑客借助AI打进50多家支付机构的银企直连结算账户，个别企业被划走数百万元，最近一波在12月24日夜里。路径是企业侧系统被改后再向银行下指令。',
    tags: ['财新', '银企直连', '人工智能', '金蝶', '用友'],
    imageAlt: '财新标题写黑客借助AI攻击银企直联支付账户，有企业被盗划数百万元',
    coverPath: asset('caixin-cover.jpg'),
    content: `唐人日报12月27日讯：财新12月26日18时56分报道，黑客借助AI工具，打进多家银企直连的结算账户，个别企业被划走的钱到了数百万元。记者刘冉、张宇哲写道，这是2026年9月末以来，黑客用AI密集攻击全球金融系统之后，落到中国大陆的第一起。

多位支付行业人士对财新说，50多家第三方支付机构的银企直连端口遭到入侵，最近一波发生在12月24日夜里。这类业务的网银接口，多数用的是金蝶、用友等ERP系统。攻击者从系统漏洞进入企业自己的ERP和OA，改了代码，再通过已经开通的银企直连，向银行下发划款指令。链条上还有一部分第三方支付机构。两位人士向财新证实，有一家企业已经出现资金损失，它的银企直连接口，是上海一家第三方支付机构的代理商，也就是第四方，提供的服务。其中一位说，被划走的金额是大几百万元。

报道旁边有人把这事说成中国的银行账户也被AI盗了，并猜测金蝶和用友都有漏洞，做企业服务的要受影响。财新写的不是银行金库被直接撬开。它写的是企业侧系统被改，再借银企直连让银行按指令划款。受害企业多数本来就在用金蝶、用友，并且开通了银企直连。报道没有点出被盗企业的名字，也没有给出完整的损失清单。50多家、数百万元、大几百万元，都是支付行业人士对财新说的，不是已经公布的案件通报。`,
  },
  {
    id: '2136772746600206815',
    user: 'JamesQUAN10',
    created: '2026-12-26T10:34:56.000Z',
    title: '刘国梁被传已经出境，交大校友墙撤下他的照片',
    summary: 'QTown 26日称有官员私下证实刘国梁已出境并接受调查，警方联系不上，可能在西班牙或德国，交大安泰撤了他的照片。撤照有公开对照。出境和调查没有文书。12月中旬另有他在摩洛哥看女儿比赛的报道。',
    tags: ['刘国梁', '上海交大', '安泰学院', '国际乒联', '校友墙'],
    imageAlt: '流传的安泰校友墙照片，红框是后来加上的标记',
    coverPath: asset('liu-wall.jpg'),
    content: `唐人日报12月27日讯：26日，一段署名为QTown的文字称，有官员私下证实，中国前乒乓球总教练刘国梁已经出境，因为他本人已经被调查，警方现在联系不上他本人，他可能在西班牙或者德国，上海交大安泰管理学院已经撤下他的照片。文字没有写出官员姓名，没有调查文书，也没有出境记录。

照片这一头，有公开对照。今年6月27日，澎湃新闻在安泰经管学院一楼拍过校友墙，右上角是刘国梁。12月，深圳电视台体育主持人田欣伟把前后画面放在一起说，王励勤、马龙、孙颖莎、王曼昱、姚明的照片还在，只少了刘国梁这一张，有些事现在不方便说。到12月23日，上海交大、校友会、安泰经管学院都没有公开说明为什么撤这一张。流传的一张校友墙照片上画了红框，框里仍有别人的照片，单凭这张图指不出哪一格原来是刘国梁。

另一条公开行踪，和“警方联系不上”对不上。多家报道写，12月16日到20日，刘国梁在摩洛哥马拉喀什，看16岁的女儿刘宇婕打女子欧巡资格赛。报道中的成绩是五轮69、70、74、69、70，低于标准杆11杆，并列第14，拿到2027赛季欧巡全卡，现场有父女拥抱的画面。

国际乒联公开的8月25日执委会纪要是另一件事。出席名单上有刘国梁，职务写成第一副主席。材料点到他，主席请他在讨论前发言。他说，提出的事情里有相当一部分早已在中国媒体上流传，他不接受把这些当成对乒乓球从业者毫无根据的攻击。执委会同意由普华永道继续做独立审查，并写明不预先判断任何人或任何指控。纪要没有写警方在调查他，也没有写他已经出境。

QTown这句“官员私下证实”，到27日仍然只是这一句。校友墙单独少了一张照片，是看得见的变化。人在不在西班牙或德国，警方找不找得到他，没有文书。`,
  },
  {
    id: '2136823206409363887',
    user: 'tj76103153',
    created: '2026-12-26T13:55:27.000Z',
    title: '常熟隆力奇火灾被说成报复，通报写未发现人员伤亡',
    summary: '26日文字称管理员因加班费和羞辱点燃隆力奇仓库，400多人被困，并称对外只承认事故、不公布死伤。公开通报是5月23日产品仓库起火，未发现人员伤亡，原因仍在调查。',
    tags: ['常熟', '隆力奇', '辛庄', '仓库火灾', '人员伤亡'],
    imageAlt: '夜间厂区方向火光冲天，水面映着火，看不出厂名',
    coverPath: asset('longliqi-fire.jpg'),
    localImages: [
      {path: asset('longliqi-road.jpg'), caption: '路边有人围观，远处有警灯，画面里没有伤亡数字'},
    ],
    content: `唐人日报12月27日讯：26日，一段配着夜间火光的文字，把常熟隆力奇的仓库火灾说成报复。文字称，仓库管理员因为加班费被拖欠，和主管起了嫌隙。主管欺负残疾人，不给夜间加班费，晚上和女友出去也不批准，女朋友因此闹僵，主管还出言羞辱，当事人情绪失控，把仓库点燃。文字接着称，事发时有400多人上班，大量人员被困，浓烟里伴随爆炸，几乎全常熟的救护车都出动了。文字说内部调查已经做完，公安仍在遮掩，对外不承认这是报复，只说是一场事故，也不公布死亡和受伤人数。文字把这件事叫做献忠。

能查到的公开通报不是这套说法。扬子晚报报道，常熟市辛庄镇人民政府通报：5月23日18时许，该镇某日用品企业一产品仓库起火，消防救援力量会同相关部门到场。几轮排查没有发现人员伤亡，初步评估检测没有造成外部环境污染，火灾原因正在调查。现场信息把这家企业写成江苏隆力奇生物科技股份有限公司。新京报引述隆力奇工作人员的话：火灾发生在晚间，没有人员伤亡，经济损失当时没有统计报告。常熟市应急管理局5月24日说，火势已经扑灭，原因仍在调查。扬子晚报写，到5月24日凌晨，明火基本扑灭，转入残火清理。

26日这段文字没有调查报告，没有管理员姓名，也没有伤者名单。400多人被困、爆炸、全城救护车、报复纵火、内部调查已经完毕，都只写在这段文字里。5月的通报写的是没有发现人员伤亡，原因还没有公布，不是已经定性成事故，也不是已经排除报复。配着的画面大约44秒，是夜里的火。厂区方向火光把天映红，电线杆和树是黑的，水面映着火，路边有人看，有电动车，远处有警灯。画面上读不出隆力奇三个字，看不见是谁点的火，也看不见伤亡数字。`,
  },
  {
    id: '2137086946371371078',
    user: 'IngWeilai',
    created: '2026-12-27T07:23:27.000Z',
    title: '北外滩高楼视频冒出浓烟，火情还没有通报',
    summary: '27日一段车内视频里，玻璃高楼被黑烟包住，搜索条写着上海北外滩来福士火灾。评论盼上交所起火。没有看到消防通报和伤亡数字。',
    tags: ['上海', '北外滩', '来福士', '浓烟', '上交所'],
    imageAlt: '车里拍到玻璃高楼被黑烟包住，搜索条写着北外滩来福士火灾',
    coverPath: asset('shanghai-smoke.jpg'),
    localImages: [
      {path: asset('shanghai-comments.jpg'), caption: '评论写如果是上交所就捐油，还写起火后周一会大涨'},
    ],
    content: `唐人日报12月27日讯：27日，一段从车里拍的视频在流传。镜头对着一栋玻璃高楼，楼身被黑烟包住，楼前支着吊车，车道上有出租车和私家车。视频下方的搜索条写着“上海北外滩来福士火灾”。画面是白天，烟从楼的中上部涌出来，旁边还能看见另一栋高楼。到发稿，没有看到上海消防就北外滩来福士，或者就上交所，发布火情通报，也没有伤亡数字。

评论把这栋楼说成了交易所。有人写，如果是上交所，提醒一声，就捐一桶油。有人写，上交所如果起火，周一绝对大涨。有人写，如果是同花顺，上交所记得喊一声，10吨汽油也捐，卖房卖车都捐。还有人写，现在清账也来不及了。这些是看烟的人留下的话，不是消防的说明，也不能把楼名定成上交所。

画面能核对的是浓烟、玻璃幕墙、吊车和车流。搜索条把地点写成北外滩来福士。这行字是视频页面自己带的搜索提示，不是消防的字幕。烟从哪一层冒出、火灭了没有、有没有人受伤、是不是施工的烟，视频和这些评论都没有写清。画面里没有数出消防车，也没有看见楼名牌。车牌和车型对不上着火的楼。镜头是从旁边车道拍的，不是从楼里拍的。上交所起火，只出现在评论里。`,
  },
  {
    id: '2137071479405850704',
    user: 'Peter90116',
    created: '2026-12-27T06:22:00.000Z',
    title: '卡片写宋雪辉是二级教师，跳楼一说没有通报',
    summary: '一张卡片写宋雪辉毕业于陕西师范大学，二级教师，2015年起任高中物理老师和班主任。配文称他因霸凌纠纷赔钱后跳楼。没有学校名，也没有死亡通报。',
    tags: ['宋雪辉', '陕西', '二级教师', '高中物理', '班主任'],
    imageAlt: '卡片上是宋雪辉的证件照，写着陕师大毕业、二级教师',
    coverPath: asset('song-card.jpg'),
    content: `唐人日报12月27日讯：27日传出陕西一名老师跳楼。能对着照片核对的，不是警方通报，是一张教师卡片。卡片上写：宋雪辉，毕业于陕西师范大学，二级教师，2015年至今一直担任高中物理教学和班主任，连续多次被学校评为先进教育工作者，参与物理课题研究，获优秀物理指导老师荣誉。照片是一名短发男子，夹在蓝色卡套里。卡片没有写学校名字，没有写日期，也没有写死亡。

配文把经过写成这样。一名外地转来的学生说自己被霸凌，在校只有四周，中间多次请假。老师查过，没有明确结果。家长后来报警，指责老师不作为，要求赔偿。老师赔了钱，对方仍不满意，追到家里讨要，还到学校找其他学生。警方多次进校询问，高三学生正备考，受到干扰。配文还写，老师对学生说过，只要自己跳楼，大家就不会再被打扰。他当了十一年班主任，却始终只是一名二级教师。2015年至今，和卡片上的“至今”对得上十一年这个说法。学校名、赔偿金额、报警回执，配文里都没有。

到发稿，没有看到陕西教育部门或警方就宋雪辉发布通报，没有死亡认定，也没有学校的说明。跳楼、赔偿、进校询问，都还只在配文里。卡片能够证明的，是这个姓名、陕西师范大学、二级教师，以及2015年以来的高中物理和班主任。`,
  },
  {
    id: '2137096152562430148',
    user: 'jinanni2024',
    created: '2026-12-27T08:00:02.000Z',
    title: '黑龙江农信没有爆雷通报，497警力出处不明',
    summary: '27日有人问黑龙江农信是不是爆了，依据是一个县出动警力497人、警车41台。没有县名和现场照片。最近的公开文件是同意筹建黑龙江农村商业银行。',
    tags: ['黑龙江', '农信', '农村商业银行', '金融监管', '警力'],
    imageAlt: '没有配到现场照片，不能把提问里的警力数字当成挤兑画面',
    coverPath: asset('heilongjiang-nocover.jpg'),
    content: `唐人日报12月27日讯：27日有人问，黑龙江农信是不是爆了。依据只有一句：一个县就已经出动警力497人、警车41台。这句话没有写出县名，没有写出哪一家信用社，也没有附上通报或现场照片。后面跟着的担心是又要有人跳楼。提问本身用的是问号，不是已经公布的兑付中断。

能查到的最近公开文件不是挤兑。12月18日，国家金融监督管理总局公示，同意筹建黑龙江农村商业银行，批复日期写着12月10日。筹建要在6个月内完成，验收通过才能申请开业。首批纳入整合的有27家机构，包括农商行、农信联社和村镇银行。黑龙江省联社此前公开的数字是82家法人、1400多个网点、员工近2.4万人，2025年末资产超过7000亿元。这是把县级法人收成省级统一法人，不是一家信用社被宣布无法兑付。

497人和41台警车对不上这份批复，也对不上12月20日前后黑龙江公开的另一起案子。那是哈尔滨宰销濒死病猪，公安机关对60人采取刑事强制措施，批捕15人，留置5人。提问没有写这497人是哪一天出动的，也没有写他们去的是银行网点、政府门口还是马路。没有看到哪个县的农信因为兑付不了而公布这个警力数。爆雷和跳楼，都还只是提问的人自己写下的担心。`,
  },
  {
    id: '2137057889948938448',
    user: 'MrJiangLife',
    created: '2026-12-27T05:28:00.000Z',
    title: '尼泊尔山庄查获假兵库警察署，76人罚款驱逐',
    summary: '11月18日尼泊尔警方在加德满都近郊度假村控制35名日本男性和5名中国人，现场有兵库警察署牌子和假警察证。12月16日移民局决定对76人罚款驱逐，不是法院判决。',
    tags: ['尼泊尔', '兵库警察署', '电信诈骗', '共同社', '驱逐'],
    imageAlt: '白板上钉着一块牌子，写着兵库警察署和Hyogo Police Station',
    coverPath: asset('nepal-sign.jpg'),
    localImages: [
      {path: asset('nepal-booth.jpg'), caption: '隔间外贴着直播购物海报，写尼泊尔直送佛教用品'},
      {path: asset('nepal-board.jpg'), caption: '白板写着保险解约、证券解约和350万日元汇款'},
      {path: asset('nepal-room.jpg'), caption: '房间里排着带圆窗的木隔间，门内贴着吸音棉'},
    ],
    content: `唐人日报12月27日讯：尼泊尔警方11月18日冲进加德满都东南约30公里的一座度假村。共同社11月26日报道，当场控制了35名日本男性和5名中国人，先写的理由是非法务工。35人多来自大阪和兵库。现场有一块牌子，中文是兵库警察署，英文是Hyogo Police Station。共同社说，查获大约10本假警察证，证上写着兵库警察署，又印了警视厅的标志，还有一本冒充通信公司、再把人往这个署上引的手册。

时事通信的照片还能看见隔音隔间。木门上有圆窗，门内贴着吸音棉。旁边的海报写着直播购物，尼泊尔直送佛教用品。白板上写着保险解约材料、证券解约，以及一笔350万日元的汇款。照片没有把隔间点成一个总数，度假村里也没有看见成箱的佛具。

澎湃新闻11月27日引述的是另一组数字。17日和18日，卡夫雷的白园度假村和巴尔塔利山度假村一共控制76人，其中中国人41人、日本人35人。白园那边还发现过伪造的中国公安派出所。12月16日，尼泊尔移民局决定对这76人罚款并驱逐。这是入境管理上的处罚，不是法院已经判了诈骗罪。海拔、某人在当地注册公司、日本国内抓了4名中介，这次没有写进已经对上的报道，正文不另算成已经查实。白板角落的日期落在11月，和搜查的月份一致，不能单独证明每一笔汇款都已转出。`,
  },
  {
    id: '2137199763304931608',
    user: 'LUOXIANGF',
    created: '2026-12-27T14:51:45.000Z',
    title: '西安流传出租车撞死39人，没有查到警方通报',
    summary: '一段文字称12月24日西安雁塔出租车连撞4.3公里，死39人、伤77人，嫌疑人马某已被控制。没有查到对得上的西安警方通报。同一段文字下有人说这是造谣。',
    tags: ['西安', '雁塔', '出租车', '西影路', '警情通报'],
    imageAlt: '这段文字附的是短视频，没有用来充当已经核实的事故现场',
    coverPath: asset('xian-nocover.jpg'),
    content: `唐人日报12月27日讯：27日一段文字称，西安警方通报了一起出租车事故。文字写，12月24日下午，雁塔区青龙寺附近、西影路一带，嫌疑人马某驾驶出租车失控，沿途连续冲撞行人和机动车，行程大约4.3公里，造成39人死亡、77人受伤。文字还写，公安、消防、武警和卫健部门到了现场，伤者已送医，马某已被控制，原因还在调查。

这条数字没有对上西安已经公开的警情。能查到的雁塔通报是另一回事。12月19日，赛格国际购物中心一名52岁齐姓男子从六楼翻越栏杆坠亡，雁塔分局说暂未发现刑事因素，也与商场经营无关。12月27日，雁塔长延堡街道紫郡长安小区电梯井一名男子死亡，区里成立了调查组。两起都是一人死亡，不是39人。西影路、青龙寺、出租车、4.3公里、马某，在这些通报里都没有出现。

文字所附的是一段不到40秒的视频。没有看到西安市公安局或雁塔分局发布与39死、77伤对得上的通报。同一段文字下面有人直接写，这是造谣。文字追问车辆为什么会连续失控，但没有附上目击者、行车记录或医院接诊数字。39人和77人只停留在这段文字里。市区里连续冲撞4.3公里、死伤过百的事故，如果已经通报，不会只剩这一段没有出处的转述。不能写成已经发生的死亡人数。`,
  },
];

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

for (const article of articles) {
  const count = han(article.content);
  standard.assertPublishTitle(article.title);
  standard.assertReaderBody(article.content);
  const n = standard.assertEditedContent({title: article.title, summary: article.summary, content: article.content});
  if (n < 400 || n > 1500) throw new Error(article.id + ' 汉字' + n);
  if (article.tags.length !== 5) throw new Error(article.id + ' 关键词');
  if (publicCopyViolation({
    title: article.title,
    summary: article.summary,
    body: article.content,
    image_alt: article.imageAlt,
    seo_title: article.title + '｜唐人日报',
    seo_description: article.summary,
    tags: article.tags,
  }, {user: article.user})) throw new Error(article.id + ' 公开稿有账号或来源痕迹');
  article.han = count;
}

const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer, Accept: 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${table} ${response.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

async function coverFor(article, slug) {
  const bytes = article.coverPath
    ? readFileSync(article.coverPath)
    : Buffer.from(await (await fetch(article.coverUrl, {headers: {'User-Agent': 'Mozilla/5.0 TangrenDaily/1.0'}})).arrayBuffer());
  if (bytes.length < 2000) throw new Error(slug + ' 配图过小');
  const path = `manual/2026/12/${slug}.jpg`;
  const upload = await fetch(`${base}/storage/v1/object/article-images/${path}`, {
    method: 'POST',
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
    body: bytes,
  });
  if (!upload.ok) throw new Error(slug + ' 配图上传失败 ' + upload.status);
  return `${base}/storage/v1/object/public/article-images/${path}`;
}

const [category] = await rest('categories', {query: {select: 'id,name', slug: 'eq.hot-headlines', is_active: 'eq.true', limit: '1'}});
if (!category?.id || category.name !== '中国热门头条') throw new Error('中国热门头条栏目没有打开');

const results = [];
{
  const slug = 'rolling-hot-2137010578405421313';
  const [existing] = await rest('articles', {query: {select: 'id,title,publication_path,metadata,updated_at', slug: 'eq.' + slug, limit: '1'}});
  const already = Array.isArray(existing?.metadata?.gallery) && existing.metadata.gallery.some((url) => String(url).includes('nezha-'));
  if (existing?.id && !String(existing.title || '').includes('哪吒')) throw new Error(slug + ' 不是哪吒汽车稿');
  if (existing?.id && !already) {
    const shots = [
      {file: 'nezha-police.jpg', caption: '桐乡路口站着一排警务人员，看不出这是哪一家公司'},
      {file: 'nezha-crowd.jpg', caption: '广场上站着一大群穿冬衣的人，照片没有标出人数'},
    ];
    const gallery = [...(existing.metadata?.gallery || [])];
    const galleryCaptions = [...(existing.metadata?.gallery_captions || [])];
    for (const [index, shot] of shots.entries()) {
      const name = `nezha-2137010578405421313-${index + 1}.jpg`;
      const bytes = readFileSync(asset(shot.file));
      if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(name + ' 不是可用图片');
      const upload = await fetch(`${base}/storage/v1/object/article-images/${name}`, {
        method: 'POST',
        headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
        body: bytes,
      });
      if (!upload.ok) throw new Error(name + ' 配图上传失败 ' + upload.status);
      gallery.push(`${base}/storage/v1/object/public/article-images/${name}`);
      galleryCaptions.push(shot.caption);
    }
    const patched = await rest('articles', {
      method: 'PATCH',
      query: {id: 'eq.' + existing.id, updated_at: 'eq.' + existing.updated_at},
      body: {metadata: {...(existing.metadata || {}), gallery, gallery_captions: galleryCaptions}},
    });
    const saved = Array.isArray(patched) ? patched[0] : patched;
    if (!saved?.id) throw new Error(slug + ' 现场照片没有写上');
    results.push({slug, result: 'gallery', title: existing.title, path: existing.publication_path});
  } else if (existing?.id) {
    results.push({slug, result: 'already', title: existing.title, path: existing.publication_path});
  }
}
for (const article of articles) {
  const slug = 'rolling-hot-' + article.id;
  const [existing] = await rest('articles', {query: {select: 'id,title,publication_path,category_name,metadata,updated_at', slug: 'eq.' + slug, limit: '1'}});
  if (existing?.id && article.id === '2136863464010211415' && existing.title !== article.title) {
    const cover = await coverFor(article, slug);
    const patched = await rest('articles', {
      method: 'PATCH',
      query: {id: 'eq.' + existing.id, updated_at: 'eq.' + existing.updated_at},
      body: {
        title: article.title,
        summary: article.summary,
        content: article.content,
        image_alt: article.imageAlt,
        cover_image: cover,
        seo_title: article.title + '｜唐人日报',
        seo_description: article.summary,
        seo_keywords: article.tags.join(','),
        keywords: article.tags,
        metadata: {...(existing.metadata || {}), body_han: article.han, designated_title: article.title, assigned_focus: '质疑本人，不是表格说明'},
      },
    });
    const saved = Array.isArray(patched) ? patched[0] : patched;
    if (!saved?.id || saved.title !== article.title) throw new Error(slug + ' 改稿没有写上');
    results.push({slug, result: 'rewritten', title: saved.title, han: article.han, path: existing.publication_path});
    continue;
  }
  if (existing?.id && article.id === '2137012027474297281' && article.images?.length && !String(existing.metadata?.gallery?.[0] || '').includes('/article-images/assigned-')) {
    const gallery = [];
    for (const [index, item] of article.images.entries()) {
      const name = `assigned-${article.id}-${index + 1}.jpg`;
      const bytes = Buffer.from(await (await fetch(item.url, {headers: {'User-Agent': 'Mozilla/5.0 TangrenDaily/1.0'}})).arrayBuffer());
      if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(name + ' 不是可用图片');
      const upload = await fetch(`${base}/storage/v1/object/article-images/${name}`, {
        method: 'POST',
        headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
        body: bytes,
      });
      if (!upload.ok) throw new Error(name + ' 配图上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 180));
      gallery.push(`${base}/storage/v1/object/public/article-images/${name}`);
    }
    const patched = await rest('articles', {
      method: 'PATCH',
      query: {id: 'eq.' + existing.id, updated_at: 'eq.' + existing.updated_at},
      body: {metadata: {...(existing.metadata || {}), gallery, gallery_captions: article.images.map((item) => item.caption)}},
    });
    const saved = Array.isArray(patched) ? patched[0] : patched;
    if (!saved?.id) throw new Error(slug + ' 第二张图没有写上');
    results.push({slug, result: 'gallery', path: existing.publication_path, gallery});
    continue;
  }
  if (existing?.id) {
    results.push({slug, result: 'already', path: existing.publication_path, title: existing.title});
    continue;
  }
  const cover = (article.coverUrl || article.coverPath) ? await coverFor(article, slug) : '';
  const gallery = [];
  const galleryCaptions = [];
  if (article.localImages?.length) {
    for (const [index, item] of article.localImages.entries()) {
      const name = `assigned-${article.id}-${index + 1}.jpg`;
      const bytes = readFileSync(item.path);
      if (bytes.length < 2000 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error(name + ' 不是可用图片');
      const upload = await fetch(`${base}/storage/v1/object/article-images/${name}`, {
        method: 'POST',
        headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true'},
        body: bytes,
      });
      if (!upload.ok) throw new Error(name + ' 配图上传失败 ' + upload.status + ' ' + (await upload.text()).slice(0, 180));
      gallery.push(`${base}/storage/v1/object/public/article-images/${name}`);
      galleryCaptions.push(item.caption);
    }
  }
  const row = {
    title: article.title,
    summary: article.summary,
    content: article.content,
    slug,
    author: '唐人日报编辑部',
    status: 'published',
    visibility: 'public',
    published_at: new Date().toISOString(),
    category_id: category.id,
    category_name: '中国热门头条',
    primary_section: 'hot-headlines',
    image_alt: article.imageAlt,
    cover_image: cover || null,
    seo_title: article.title + '｜唐人日报',
    seo_description: article.summary,
    seo_keywords: article.tags.join(','),
    keywords: article.tags,
    automation_source: 'rolling-hot',
    source_platform: 'x',
    source_account: '@' + article.user,
    source_name: article.user,
    source_url: `https://x.com/${article.user}/status/${article.id}`,
    source_created_at: article.created,
    source_post_id: article.id,
    external_id: 'rolling:' + article.id,
    metadata: {
      copy_gate: 'source-review-v2',
      human_category_override: '中国热门头条',
      desk_topic: 'hot',
      editorial_depth: 'standard',
      body_han: article.han,
      editor_commissioned: true,
      designated_title: article.title,
      freshness_event_date: article.created,
      ...(gallery.length ? {gallery, gallery_captions: galleryCaptions} : article.images ? {gallery: article.images.map((item) => item.url), gallery_captions: article.images.map((item) => item.caption)} : {}),
    },
  };
  const inserted = await rest('articles', {method: 'POST', body: row});
  const saved = Array.isArray(inserted) ? inserted[0] : inserted;
  if (!saved?.id) throw new Error(slug + ' 没有写入');
  const [check] = await rest('articles', {query: {select: 'title,category_name,publication_path,canonical_url,status', id: 'eq.' + saved.id, limit: '1'}});
  if (check?.status !== 'published' || check?.category_name !== '中国热门头条' || !check?.canonical_url) {
    throw new Error(slug + ' 写回核对失败 ' + JSON.stringify(check));
  }
  results.push({slug, han: article.han, path: check.publication_path, url: check.canonical_url});
}
console.log(JSON.stringify(results, null, 2));
