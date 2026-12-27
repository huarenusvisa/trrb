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
  if (existing?.id && article.id === '2137012027474297281' && article.images?.length) {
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
  const cover = await coverFor(article, slug);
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
    cover_image: cover,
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
      ...(article.images ? {gallery: article.images.map((item) => item.url), gallery_captions: article.images.map((item) => item.caption)} : {}),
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
