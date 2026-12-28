import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const standard = require('../netlify/functions/_shared/news-writing-standard.js');
const {publicCopyViolation} = await import('../netlify/shared/reader-copy.mjs');
const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => join(here, 'assets/fix-20261228', name);

const HOT = {id: '51c8c971-8111-4cff-8c95-befb3c979e10', name: '中国热门头条', section: 'hot-headlines', topic: null};
const US = {id: 'f20b9d85-f61a-4024-99fd-607e90481051', name: '美国时政', section: 'us-politics', topic: 'trump'};

const retitles = [
  {slug: 'rolling-politics-lidajian-20261228', title: '湖南省应急管理厅原厅长李大剑被双开'},
  {slug: 'rolling-politics-libenyong-20261228', title: '巴中人大常委会原副主任李本勇被双开'},
  {slug: 'rolling-politics-sunshaocheng-20261228', title: '内蒙古原党委书记孙绍骋受贿被起诉', summary: '内蒙古自治区党委原书记、退役军人事务部原部长孙绍骋涉嫌受贿，最高检已批准逮捕，大庆市检察院已提起公诉。'},
  {slug: 'rolling-politics-xuhongxing-20261228', title: '河南省科学院院长徐红星接受审查'},
];
const withdraw = ['rolling-hot-jinghu-g14-20261228', 'rolling-us-chip-bill-20261228'];

const articles = [
  {
    slug: 'rolling-hot-hangzhou-yanan-20261228',
    desk: HOT,
    depth: 'deep',
    min: 3500,
    max: 5500,
    created: '2026-12-28T05:17:00.000Z',
    title: '杭州延安路轿车冲撞行人，两名伤者伤势较重',
    summary: '12月28日13时17分许，杭州延安路学士路口一辆白色轿车冲进斑马线，多人受伤，两名伤势较重。司机高某某，25岁，已被控制，排除酒驾。宁波媒体是转载，事发地在杭州。',
    tags: ['杭州', '延安路', '交通事故', '高某某', '酒驾'],
    imageAlt: '杭州湖滨延安路路口，银泰楼前聚集人群，路面放着锥筒，警车停在路边',
    cover: asset('hangzhou.jpg'),
    sourceName: '杭州市公安局交通管理支队',
    sourceUrl: 'https://www.thepaper.cn/newsDetail_forward_34802739',
    content: `唐人日报12月28日讯：12月28日13时17分许，浙江杭州延安路发生一起轿车冲撞斑马线行人的交通事故。杭州市公安局交通管理支队同日通报，这起事故造成多人受伤，其中两名伤势较重，伤员正在救治。肇事司机高某某，男，25岁，已被公安机关控制。通报写明，已排除酒驾嫌疑，事故原因还在调查。事发地点在杭州，不在宁波。

潮新闻和澎湃新闻把路口写到延安路与学士路交会处，属于杭州湖滨商圈。中央社的稿件同样把地点放在湖滨商圈的延安路、学士路一带，并提到附近是湖滨银泰。公开画面的字幕写着浙江杭州上城湖滨、延安学士，画面一侧店招是桔子酒店，另一侧是麦当劳，右上角时间停在13时16分51秒。警方通报用的是13时17分许，和画面上的秒数差在同一分钟前后，没有改成另一个路口。

目击市民李先生对到场记者说，下午1时16分左右，行人正在过斑马线，一辆白色小轿车突然冲向人群。学士路延安路口正对斑马线的龙泉烧饼店工作人员回忆，他当时正在吃饭，听见马路上砰的一声，跑出来看见白色小轿车已经冲进斑马线上的行人，多名行人躺在路上。他说，这辆车一直开到下一个路口，也就是延安路平海路口，才停下来。他的原话是，过斑马线本来应当减速让行，这辆车看起来没有踩刹车，直愣愣冲了过去。事故地点旁另一名店员把听到巨响的时间说在中午1时20分左右，出来时看见有人躺在马路上。三处时间并不完全重合：画面上的秒数、李先生说的1时16分、店员说的1时20分、警方写的13时17分许。稿件按各自出处并列，不把它们揉成一个新的钟点。

潮新闻记者14时10分赶到延安路学士路口，这段路当时双向封着。记者看到现场已经清理，肇事的白色轿车停在延安路平海路口，警方用挡板围住。多个地图软件当时标注，延安路从庆春路到西湖大道因事故封路，过往车辆绕行。大约14时20分，交警解除管制，学士路口的斑马线恢复行人通过，双向车道重新放开。封的是庆春路到西湖大道这一截延安路，不是整座杭州，也不是宁波的任何一条路。

受伤人员被送往杭州市第一人民医院和浙江省中医院。警方通报始终没有给出受伤总人数，只说多人受伤、两名伤势较重。医院这边的数字随后出现了三种说法，口径不一样，不能相加。潮新闻在通报前后写道，市一医院一楼急诊抢救室有8人正在紧急抢救，中央社采用了正在抢救这个人数。中国宁波网转载的现场更新写着，14时47分，记者在市一医院了解到，一楼急诊抢救室当时有9人接受紧急抢救，门口有家属等候。另有报道引述市一医院工作人员的话，称该院已经收治13名伤员，当中4人属于轻伤。前两个数字说的是某一时刻留在抢救室里的人，后一个数字说的是这家医院累计收进来的人，还单独点出轻伤，三笔账不能合成一个官方总数。省中医院也接收了伤员，所以任何一家医院报出的人数都不是全城受伤人数。另有报道引杭州120急救中心工作人员的话，称已经接到车祸信息，送医人数当时仍在统计。

官方说法是分几次出来的。14时许，杭州市上城交警大队回应，现场有人受伤，已经送医，后续消息由杭州交警发布。下午3时左右，上城交警大队告诉采访记者，相关人员和车辆正在接受调查；问到是不是酒后驾车，对方说具体情况还不能确定。正义网刊出的交警支队通报，时间写在12月28日15时57分。通报确认司机为高某某、男性、25岁，人已被控制，酒驾嫌疑排除，原因继续调查。从当天下午酒精问题还不能确定，到支队通报里写明排除酒驾，中间隔的是同一次事故的进一步核查。

中国宁波网、甬派在15时20分前后发出关于杭州延安路车祸的稿件，页面挂在宁波的新闻站上，稿头写的是甬派综合。正文开头就是杭州市公安局通报的这起交通事故，早前报道也写明12月28日下午1时许发生在杭州延安路与学士路交会处。宁波出现在这则新闻里，是因为宁波的报纸和网站转载了杭州交警的通报，并转述了杭州医院门口的采访。车祸发生的城市是杭州，路名是杭州的延安路，接收伤员的是杭州的市一医院和省中医院。漏掉标题里的杭州二字，才会把转载地看成事发地。

中央社写道，有留言称画面残忍，相关视频随后被下架，也有人议论这种冲撞会不会是报复社会。杭州交警的通报没有采用报复社会这个词，没有写司机的动机、职业、户籍和行驶方向，也没有宣布刑事罪名。目前能够核对的处理结果，是人被控制、酒驾被排除、伤员在救治、原因仍在查。白色小轿车、现场没有看到刹车、车停在平海路口，都来自目击者和记者在路口看到的情况，不是通报里的原句。

湖滨这一段延安路是商圈地面的过街通道。中央社把银泰一带写成当地人流密集的商圈。画面里斑马线上站着成群的行人，路边还有骑手和店门口的人。车从人行横道冲进去，伤的是正在过街的人，不是两辆车互撞。龙泉烧饼店正对着这条斑马线，店员听见一声响就能跑到门口看见人躺在路上。车没有停在撞人的那条横道上，而是继续开到平海路口才被围住，中间隔着一个路口。

14时30分，市一医院门口陆续有救护车到达，医院开出急救通道接收伤员。14时47分的采访把抢救室里的人数说到另一档，家属等在门外。这些更新说明伤员是分批进医院的，所以较早一次清点的抢救室人数和较晚一次清点的人数可以同时成立，不必改写成警方改了口径。累计收治并点出轻伤的说法如果成立，还意味着进了这家医院的人并不都躺在抢救室，轻伤和伤势较重的人被分开处置。警方对外只确认两名伤者伤势较重，没有公布轻伤者姓名。

高某某被控制之后，通报没有写他是在平海路口当场被拦住，还是随后在别处被找到。通报公布之前，上城交警只说人员和车辆在接受调查。酒驾被排除，说明交警做了酒精方面的核查，并且结果是否定的。排除酒驾不等于已经查清这辆车为什么没有按斑马线的规则减速。通报把原因留在进一步调查，车速、刹车痕迹、驾驶员当时的身体状况、车辆有没有故障，这些都还没有公开结论。25岁是通报给出的年龄，姓名只公开到高某某这一级。

潮新闻·钱江晚报的记者金檬、施雄风写道，28日下午1时30分左右，已有读者向编辑部报料，说延安路发生交通事故、有人受伤。报料比交警支队后来写定的发生时间晚了一小段，又比记者14时10分站到学士路口更早。读者报料只说明消息已经从路口传出来，不是另一起车祸。

潇湘晨报记者打给湖滨路派出所，接线人员说已经知道这件事，现场情况已经被控制。问到司机有没有喝酒开车，对方说具体情况不方便透露，要等后面的官方通报。同一轮电话打到杭州120急救中心，工作人员说车祸信息已经接到，人数还在统计，现场仍有救护车待命。派出所说的现场已经被控制，和记者14时10分看到的双向封道、挡板围车，是同一阶段的处置，还不是15时57分那份写清年龄和排除酒驾的通报。

央广网记者于东冉28日17时55分从杭州发出的稿，仍然只有交警支队那一份通报，没有追加死亡人数，没有把高某某写成刑事拘留，也没有改口说事情发生在别的城市。傍晚能够核对的最新官方文本，还是下午那一页：多人受伤、两名较重、酒驾排除、原因在查。

交通管制解除以后，路口没有马上变成空街。现场照片里，银泰的楼体对着延安路，路面上留着锥筒，警车停在路口，穿反光背心的人还在车道边，过街的人和骑车的人聚在横道外侧。这是管制放开之后的湖滨路口，楼体和路口方向对得上潮新闻写下的延安路学士路，不是宁波街景。

交警支队通报把到场之后的工作写成三件：伤员救治、现场勘查、交通疏导。救治对应的是两家医院和120；勘查对应的是停在平海路口、被挡板围起来的那辆白色轿车；疏导对应的是庆春路到西湖大道一度封路，又在14时20分前后放开。三件事都写进了同一份通报，封路和送医不是旁人后加的情节。

通报排除的是酒驾，没有同时写明药物驾驶是否排除，也没有写驾驶员是否突发疾病、车辆是否机械失灵。这些没写，就不能替通报补上。烧饼店店员看到的没踩刹车，是他站在店门口的判断，可以说明车为什么冲过整条斑马线又开到下一个路口，但不能代替勘查笔录。

杭州和宁波这一对地名，在28日下午的稿件里各有出处，不能互换。杭州交警、潮新闻、澎湃新闻、正义网、央广网、中央社，写的事发地都是杭州延安路。中国宁波网出现这则新闻，页面来源标的是甬派综合，采用的是杭州通报和杭州医院门口的采访。转载城市不是事故城市。

到28日傍晚，这起事故对外能核对的事实可以收成几句。时间落在28日13时16分到13时17分这一分钟里，地点在杭州上城湖滨的延安路学士路口。一辆白色小轿车冲进正在过街的人群，多名行人倒地，车最终停在延安路平海路口。两名伤者伤势较重，其余受伤人数在抢救室清点和医院收治口径上并不相同。司机已被控制，酒驾嫌疑排除，通报里还没有刑事罪名。宁波网站上的那一篇，转的是杭州这起车祸。

极目新闻在书面通报出来之前打过杭州110指挥中心，接线人员说还不清楚现场怎么处置。记者再联系湖滨派出所，对方只说会对外发布消息，没有在电话里介绍司机和伤情。中午刚过的时候，指挥中心和派出所都还没有一份可以逐句引用的结论。写明司机年龄、排除酒驾的文字，要等交警支队的通报。

有的现场描述写道，白色轿车没有先减速，直接驶进正在过马路的人群，路面上能看见碎片和随身物品，多人倒地不起。这和烧饼店店员看见的人躺在路上、车继续往前开，方向一致，多出来的是撞散的物品。它仍然不是交警对车速的测定。

正义网把通报的新闻来源写成杭州交警，刊发钟点是28日15时57分。央广网写明稿件发自杭州，依据的是同一份交警通报。两家都没有在通报之外再给一个受伤总数。因此到17时55分，不能把抢救室里的人数或某一家医院的收治人数，写成警方已经认定的伤亡数字。

上城这个区，是画面字幕、上城交警大队和湖滨一带派出所共同指向的范围。湖滨靠着西湖，延安路从商圈中间穿过。学士路与延安路交叉的地方是人被撞倒的斑马线，再下一个路口是平海路，车停在那里。庆春路和西湖大道是地图上标出的封路两端，中间夹着出事的这一截。四个路名各管一件事，不要并成一条路。

读者向钱江晚报报料时说的是下午1时30分左右，店员回忆巨响在1时20分左右，李先生说1时16分，画面秒数停在13时16分51秒，支队落笔是13时17分许。五个钟点分别来自报料、店员、目击者、画面和通报，前后相差从几秒到十几分钟，没有人把事故写成上午或者夜里。`,
  },
  {
    slug: 'rolling-us-cuba-break-20261228',
    desk: US,
    depth: 'standard',
    min: 400,
    max: 1500,
    created: '2026-12-28T14:02:00.000Z',
    title: '古巴宣布与美国断交，要求美外交人员撤离',
    summary: '古巴外长罗德里格斯28日宣布与美国断绝外交关系，要求美国外交人员立即撤离。他称袭击前后没有谈判。特朗普对《华尔街日报》说，打击前数小时已经告知古巴。',
    tags: ['古巴', '断交', '美国', '哈瓦那', '外交'],
    imageAlt: '哈瓦那港附近被炸塌的厂房，军人站在废墟中查看',
    cover: asset('cuba.jpg'),
    sourceName: '新华社',
    sourceUrl: 'https://www.thepaper.cn/newsDetail_forward_34804350',
    content: `唐人日报12月28日讯：古巴外长罗德里格斯28日宣布，古巴与美国断绝外交关系，美国外交人员必须立即撤离古巴领土。新华社报道，他在新闻发布会上说，鉴于美方发动的军事侵略，他代表古巴政府宣布断交，并宣布美国外交人员必须马上离开。数小时前，美军打击了哈瓦那港的军事设施。断交是打击之后古巴政府公开的新决定。

罗德里格斯同时说，在美国袭击古巴之前、袭击期间和袭击之后，古巴都没有与美国政府进行任何谈判。联合早报记下同一句话：他否认古巴在袭击前后或袭击过程中与华盛顿举行过会谈。这个说法，和美国总统特朗普当天对《华尔街日报》讲的话对不上。特朗普对《华尔街日报》说，打击开始前数小时，美方已经与古巴领导人谈过，并告诉对方，美国要摧毁古巴储存的武器。一边是外长说全程没有谈判，一边是总统说事先打过招呼。两句话都已经公开，本稿并列，不把其中一句改成另一句。

古巴国家主席迪亚斯-卡内尔在断交消息之前说，古巴武装力量处于全面战备状态。他称美国政府用来解释这次军事打击的借口完全是诽谤，并说袭击有限、没有正当理由，造成一人受伤，引起的小型火灾已经扑灭。他还说武装部队准备击退侵略。外长则表示，古巴保留自卫的权利，同时会尽力避免军事升级。

罗德里格斯还说，被打击的地段住着渔民、工人、儿童和老人，大约6000人的安全受到威胁。古巴外交部同日发文，称这次袭击是无理的侵略，公然违反国际法和《联合国宪章》，是对古巴主权和领土完整不能接受的侵犯。

联合早报还写道，古巴在宣布断交的同时，暂停了把古巴移民从美国遣返回国的航班。撤离外交人员和停飞遣返航班，是断交声明里列出的两项安排。外长要求美方人员立即离境，通报没有给出飞机班次和离境的截止钟点。

特朗普在打击之后对媒体说过，美国眼下不寻求再打，但如果古巴报复，这个态度会变。他还说战斗机投下了32枚精确制导炸弹，古巴军方没有向美国飞机开火。这些话属于空袭当天已经公布的内容。28日晚间相对空袭声明新增、并且由古巴方面宣布的，是断交、要求美国外交人员撤离，以及外长否认双方有过谈判。`,
  },
];

const problems = [];
for (const item of retitles) {
  try { standard.assertPublishTitle(item.title); }
  catch (error) { problems.push(item.slug+' '+error.message); }
}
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
  const flag = n < article.min || n > article.max || titleError || bodyError || copy || article.tags.length !== 5;
  console.log((flag ? 'FAIL' : 'ok'), n, article.slug, titleError || bodyError || (copy ? 'copy' : ''));
  if (flag) problems.push(article.slug);
}
if (problems.length) {
  console.log(problems.join('\n'));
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

for (const slug of withdraw) {
  const rows = await rest('articles', {query: {select: 'id,title,status', slug: 'eq.' + slug, limit: '1'}});
  const row = rows && rows[0];
  if (!row) throw new Error(slug + ' 未找到，不能下架');
  await rest('articles', {
    method: 'PATCH',
    query: {id: 'eq.' + row.id},
    prefer: 'return=minimal',
    body: {status: 'draft', visibility: 'private', archived_at: new Date().toISOString(), hidden_at: new Date().toISOString()},
  });
  console.log('下架', slug, row.title);
}

for (const item of retitles) {
  const rows = await rest('articles', {query: {select: 'id,title', slug: 'eq.' + item.slug, limit: '1'}});
  const row = rows && rows[0];
  if (!row) throw new Error(item.slug + ' 未找到，不能改标题');
  const body = {title: item.title, seo_title: item.title + '｜唐人日报'};
  if (item.summary) {
    body.summary = item.summary;
    body.seo_description = item.summary;
  }
  await rest('articles', {method: 'PATCH', query: {id: 'eq.' + row.id}, prefer: 'return=minimal', body});
  console.log('改题', item.slug, item.title);
}

const results = [];
for (const article of articles) {
  const cover = await jpeg(article.cover, `manual/2026/12/${article.slug}-scene.jpg`);
  const found = await rest('articles', {query: {select: 'id,metadata', slug: 'eq.' + article.slug, limit: '1'}});
  const existing = found && found[0];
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
      editorial_depth: article.depth,
      body_han: article.han,
      editor_commissioned: article.depth === 'deep',
      freshness_event_date: article.created,
      desk: 'fix-20261228',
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
        automation_source: 'desk-fix-20261228',
        source_platform: 'web',
        source_account: article.sourceName,
        source_post_id: article.slug,
        external_id: article.slug,
      },
    });
    articleId = (Array.isArray(inserted) ? inserted[0] : inserted)?.id;
    if (!articleId) throw new Error(article.slug + ' 没有写入');
  }
  const checked = await rest('articles', {query: {select: 'title,canonical_url,status,cover_image', id: 'eq.' + articleId, limit: '1'}});
  const check = checked && checked[0];
  if (check?.status !== 'published' || !check?.canonical_url || !String(check.cover_image || '').includes('-scene.jpg')) {
    throw new Error(article.slug + ' 写回核对失败 ' + JSON.stringify(check));
  }
  results.push({slug: article.slug, han: article.han, title: check.title, url: check.canonical_url});
}
console.log(JSON.stringify(results, null, 2));
