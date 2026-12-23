const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

const ICE = {id: 'ffb55c6d-185e-4d39-a527-32c4af1150fc', name: 'ICE', section: 'iceandpolice', topic: 'ice'};
const CRIME = {id: 'b8ef8f98-8387-4387-ac1c-9790a02b5283', name: '美国警情', section: 'us-crime', topic: null};

const articles = [
  {
    slug: 'us-crime-su-yuanmiao-extradition',
    title: '福建籍苏元苗被控执掌缅甸电诈园区，从日本引渡到美国受审',
    summary: '华盛顿特区联邦检察官12月22日说，37岁的福建籍苏元苗已从日本引渡抵达美国，面临电信诈骗和洗钱等联邦指控。检方称他主导缅甸多个电诈园区，园区内上万名被贩运人员被迫诈骗美国人。',
    keywords: ['苏元苗', '电诈园区', '引渡美国', '联邦指控', '缅甸'],
    desk: CRIME,
    iceStats: false,
    image: 'https://pbs.twimg.com/media/HaLO-a4X0AA6rku.jpg',
    imageAlt: '联邦调查局公开的照片：两名探员押着一名戴手铐的男子。检方称被引渡的人是苏元苗。',
    sourceName: '美国司法部华盛顿特区检察官办公室',
    sourceUrl: 'https://www.foxnews.com/us/alleged-chinese-scam-compound-leader-su-yuanmiao-extradited-us-face-federal-charges',
    content: `华盛顿特区联邦检察官珍妮·皮罗12月22日宣布，被控主导东南亚电诈园区的中国公民已经从日本引渡到美国，人在美国境内，将面对联邦刑事指控。中文报道按姓名音译写作苏元苗。这不是移民与海关执法局的递解，而是司法部按刑事案件把一名在海外被控的人提回美国受审。

福克斯新闻引述检方称，此人37岁，来自中国福建，起诉文件中的姓名写作 Su Yuanmiao，又名 Su Yuanfeng，外号 OK Brother。他于12月21日深夜抵达美国。22日解封的追加起诉列出电信诈骗共谋、电信诈骗、洗钱共谋以及帮助实施。共同被告 Huang Xingshan 45岁，外号 Ah Zhe，中文音译黄兴山；Jiang Wen Jie 27岁，外号 Jiang Nan，中文音译蒋文杰。两人已在泰国被捕，今年4月先被以刑事控告书起诉。

皮罗在社交平台公布的案情说，苏元苗在缅甸 KK 园区、Baoli 园区和 Shunda 园区主导针对美国人的加密货币投资骗局。这些地点有超过1万名被贩运的劳工，检方称他们在暴力和酷刑威胁下被迫诈骗。Shunda 园区2025年11月被查封后，他逃往日本，并下令团队在2026年1月先转到柬埔寨，随后又回到缅甸继续运作。

联邦调查局局长卡什·帕泰尔同一天发文，称这是又一名高价值目标被带回美国。他写的行动数字是：断电行动已查获170亿美元，逮捕超过300人，解救2200名被贩运劳工，并使1.1万名美国人避开接近7亿美元的诈骗。帕泰尔感谢日本警察厅配合。皮罗对福克斯新闻说，此人以为躲在外国边境后面就可以靠别人的痛苦赚钱而不承担责任，这个判断错了，他现在站在美国土地上为这些指控负责。

福克斯新闻引述司法部称，这张网络从缅甸妙瓦底附近的 KK 园区转到 Baoli 园区，再到敏莱潘附近的 Shunda 园区，Shunda 在2025年11月被克伦民族解放军控制。以上是起诉书和检察官的指控。法院尚未定罪，苏元苗在判决之前依法仍被推定无罪。

司法部和联邦调查局公布的原文：https://x.com/USAttyPirro/status/2135494063348646253
https://x.com/FBIDirectorKash/status/2135496751826063563`,
  },
  {
    slug: 'ice-columbia-saturday-arrests',
    title: '密苏里哥伦比亚周六移民执法抓了5人，3人被指拒不服从指令',
    summary: '移民与海关执法局说，周六在密苏里州哥伦比亚市逮捕5名被指非法居留的人，其中3人拒绝服从指令。通报列出了5人的姓名、年龄、国籍，以及各自被指控的入境和刑事记录。',
    keywords: ['哥伦比亚', '移民执法', 'ICE抓捕', '密苏里', '拒不服从'],
    desk: ICE,
    iceStats: true,
    image: 'https://bloximages.newyork1.vip.townnews.com/komu.com/content/tncms/assets/v3/editorial/4/32/4325238a-a701-4992-a353-80b722adb6b9/6b2aa45a40e47.preview.png?crop=1629%2C855%2C0%2C21&resize=1200%2C630&order=crop%2Cresize',
    imageAlt: '密苏里州哥伦比亚市中心街景，不是周六执法现场。',
    sourceName: 'KOMU',
    sourceUrl: 'https://www.komu.com/news/columbia/five-people-arrested-in-saturday-immigration-enforcement-in-columbia-ice-says/article_4325238a-a701-4992-a353-80b722adb6b9.html',
    content: `移民与海关执法局说，周六在密苏里州哥伦比亚市逮捕了5名被指没有合法身份留在美国的人。哥伦比亚8台KOMU引述这份通报，列出了姓名、年龄和国籍。市长芭芭拉·布法洛确认，移民执法人员周六在市内展开行动。

5人分别是：56岁墨西哥籍 Rogelio Vasquez-Vasquez，34岁委内瑞拉籍 Wilfredo Alexander Gomez-Hidalgo，40岁墨西哥籍 Jose Gonzales-Acevedo，22岁墨西哥籍 Diego Cruz-Rivera，20岁墨西哥籍 Edgar Rivera-Rojas。ICE说，其中3人在执法人员上前接触时拒绝服从合法指令。

通报对3个人的拒绝方式写得不一样。Gomez-Hidalgo 被指多次拒绝安全下车，ICE说他的做法把公众、他自己和执法人员都置于危险中。Gonzales-Acevedo 被指多次不服从，并反复把手伸到车门和座位之间，执法人员因此使用了受训动作。Cruz-Rivera 被指驾车逃离，开进对向车道，在路口闯停止标志，还在环岛上逆行。

入境和刑事记录也不是同一套说法。Vasquez-Vasquez 被指先后6次非法进入美国，两次被递解回墨西哥，三次自愿返回；当地警方还曾以收受赃物嫌疑逮捕他。Gomez-Hidalgo 被指2023年非法入境，并在拜登政府时期获释。Gonzales-Acevedo 被指有醉驾和交通犯罪前科，另因涉嫌恐怖威胁和恐怖行为被起诉，身上还有一张因未出庭签发的引渡令；他又被指两次非法入境、两次自愿返回墨西哥。Cruz-Rivera 被指2021年被边境巡逻队以非法入境逮捕后自愿返回墨西哥。通报没有给 Rivera-Rojas 写同样的前科。

KOMU同时报道了下一周的一件相关拘留。布恩县警长办公室周一在交通拦截后逮捕29岁秘鲁籍 Junior Marcelino Conde-Jimenez，怀疑他无照驾驶和违规左转。ICE告诉KOMU，周二已向看守所发出移民拘留请求，人仍关在布恩县看守所。这5人的周六逮捕和这名秘鲁籍司机的周一交通案，是两件分开的执法，不能写成同一次行动。

地方电视台引述的执法局通报：https://www.komu.com/news/columbia/five-people-arrested-in-saturday-immigration-enforcement-in-columbia-ice-says/article_4325238a-a701-4992-a353-80b722adb6b9.html`,
  },
  {
    slug: 'us-crime-buffalo-gendron-verdict',
    title: '水牛城超市枪击案联邦仇恨罪全部成立，量刑1月11日开庭',
    summary: '纽约州水牛城联邦陪审团12月21日裁定 Payton Gendron 27项联邦罪名全部成立，其中包括仇恨犯罪和造成死亡的枪支犯罪。量刑阶段定在2027年1月11日，由同一陪审团决定是否判处死刑。',
    keywords: ['水牛城', '联邦仇恨罪', 'Gendron', 'Tops超市', '量刑'],
    desk: CRIME,
    iceStats: false,
    image: 'https://d.lawyerherald.com/en/full/1729417/tops-honor-space-memorial-buffalo.jpg',
    imageAlt: '水牛城 Tops 超市外的纪念装置，不是12月21日的法庭照片。',
    sourceName: 'Democrat and Chronicle',
    sourceUrl: 'https://www.democratandchronicle.com/story/news/ny-news/2026/12/21/payton-gendron-convicted-in-buffalo-tops-massacre-death-penalty-case/93337887007/',
    content: `纽约州水牛城的联邦陪审团12月21日作出裁决：Payton Gendron 被控的27项联邦罪名全部成立。西区联邦检察官办公室发言人芭芭拉·伯恩斯对《民主与纪事报》说，这些罪名包括仇恨犯罪，以及造成死亡的武器犯罪。27项分成14项仇恨犯罪和13项枪支犯罪。仇恨犯罪条款本身最高是终身监禁，检方把死刑放在造成死亡的枪支条款上。

Gendron 现年23岁。2022年5月14日，他在水牛城杰斐逊大道的 Tops Friendly Markets 超市开枪，10名黑人死亡，另有3人受伤。遇害者年龄从32岁到86岁。《华盛顿邮报》报道，他当时18岁，先在停车场打死3人，又在店内打死7人。西区检察官办公室说，检方主张这次枪击有充分预谋，出于对黑人的仇恨和蔑视，并且是为了制造恐惧。

《民主与纪事报》写道，司法部2024年宣布对本案寻求死刑。该报称，这是纽约西区联邦法院126年历史上第一起联邦死刑审判。主审法官劳伦斯·维拉多把量刑阶段定在2027年1月11日，仍由作出有罪裁决的12名陪审员审理。联邦法要求死刑必须12人一致同意，有一人不同意，就不能判死刑。检察官办公室说，受害者家属预计会在量刑阶段出庭。

他在联邦案开庭之前，已经因州罪在押。《民主与纪事报》称，他2022年在纽约州法院对谋杀和仇恨动机的国内恐怖主义认罪，目前正在服终身监禁，不得假释。纽约州法律没有死刑。联邦案定罪之后进入的是刑罚阶段，不是重新审理他有没有实施2022年的枪击。

地方报纸引述检察官办公室的报道：https://www.democratandchronicle.com/story/news/ny-news/2026/12/21/payton-gendron-convicted-in-buffalo-tops-massacre-death-penalty-case/93337887007/`,
  },
  {
    slug: 'ice-ruelas-armenta-recapture',
    title: 'ICE再次逮捕逃脱监管的墨西哥籍男子，他被控与盗车有关的二级重罪',
    summary: '移民与海关执法局12月21日说，墨西哥公民 Rafael Ruelas Armenta 在被拘留办手续时逃脱，随后被再次逮捕，没有发生冲突。他被控与被盗车辆有关的二级重罪，自2004年以来至少9次入境或企图入境。',
    keywords: ['ICE抓捕', '非法再入境', '墨西哥籍', '逃脱监管', '递解令'],
    desk: ICE,
    iceStats: true,
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/Seal_of_the_United_States_Department_of_Homeland_Security.svg/640px-Seal_of_the_United_States_Department_of_Homeland_Security.svg.png',
    imageAlt: '美国国土安全部徽章，不是当事人照片。',
    sourceName: '美国移民与海关执法局',
    sourceUrl: 'https://www.ice.gov/news/releases/ice-recaptures-criminal-illegal-alien-charged-2nd-degree-felony',
    content: `美国移民与海关执法局12月21日在华盛顿发布通报，标题写的是重新抓获一名被控二级重罪的人。通报说，执法与递解行动办公室在11月拘留了墨西哥公民 Rafael Ruelas Armenta。他面临的罪名，是一项与被盗车辆有关的二级重罪。人被扣下之后、手续还没办完，他就逃离了监管。

ICE说，执法人员随后展开搜查，并在没有发生冲突的情况下再次把他逮捕。公共事务助理局长迈卡·博克在同一份通报里说，刑事犯罪的非法移民可以跑，但藏不住，ICE会找到并实施逮捕。这句话是执法局自己的表述，不是法院判决。

通报给出的入境记录是：Ruelas Armenta 自2004年以来至少9次进入美国，或者企图进入美国。他现在仍被关押。ICE写明两件后续程序：他将因非法再入境被刑事起诉，先前已经作出的递解令也会恢复执行。

这份12月21日更新的稿件没有写他11月是在哪座城市逃脱，也没有写再次逮捕发生在哪一天、哪条街道、哪一个办公室。能核对的事实停在官方通报列出的罪名、国籍、逃脱和再次逮捕，以及9次入境或企图入境。不能据此写成某个城市警局的现场笔录，也不能写成他已经被判刑。

通报落款是2026年12月21日、华盛顿。标题下还有一句口号：你可以跑，但你藏不住，ICE会找到你。文末的机构表述是，有刑事犯罪记录的非法移民威胁公共安全和社区安全，ICE会继续执行法律以及国会交给它的职责。这两句是执法局的立场，不是法院对他作出的刑罚。

执法局通报原文：https://www.ice.gov/news/releases/ice-recaptures-criminal-illegal-alien-charged-2nd-degree-felony`,
  },
  {
    slug: 'us-crime-chicago-chatham-shootout',
    title: '芝加哥查塔姆巷内交火，两名警员中枪，30岁男子死亡',
    summary: '芝加哥警察局说，12月20日深夜，第6警区战术警员在查塔姆一条巷子里拦截一名男子时遭对方开枪，两名警员中枪，状况尚可。库克县法医办公室认定死者是30岁的Jeffery Pegeus。问责办公室说先开枪的是对方。',
    keywords: ['芝加哥', '查塔姆', '警员中枪', '交火', 'Pegeus'],
    desk: CRIME,
    iceStats: false,
    image: 'https://cdn.abcotvs.com/dip/images/20186006_122126-wls-stringer-hughes-chatham-police-shooting-430p-vid.jpg?w=1600',
    imageAlt: 'ABC7芝加哥播出的画面：查塔姆街区警车和警戒线。画面字幕是电视台的，不是唐人日报拍摄。',
    sourceName: '芝加哥警察局',
    sourceUrl: 'https://abc7chicago.com/post/suspect-killed-chatham-chicago-shooting-incident-south-ingleside-avenue-injured-2-officers-idd-jeffery-pegeus/20188917/',
    content: `芝加哥警察局12月21日发布初步通报：12月20日星期日约晚上11时04分，第6警区，也就是格雷沙姆警区的战术警员正在巡逻。他们在南区查塔姆社区南英格尔赛德大道8100段的一条巷子里，试图拦截一名男子做调查盘查。

通报写道，警员靠近时，对方掏出枪支，朝其中一名警员的方向开枪，子弹打在那名警员的防弹背心上。对方接着试图逃跑，并与警员再次交火。交火中，第二名警员手部中枪。两名受伤警员被送到当地医院，状况列为尚可。第三名没有被子弹击中的警员也被送医观察。对方身中枪伤，警员在现场做了急救，他随后被宣布死亡。现场起获一支枪。

这份通报把使用武力的全面调查交给平民警察问责办公室，并写明芝加哥警察局全力配合。调查回应小组也在查这起案件。通报没有公布死者姓名，也没有写他和警员此前是否认识，更没有说现场还有其他被逮捕的人。

ABC7芝加哥12月22日报道，库克县法医办公室认定死者是30岁的Jeffery Pegeus。该台同时报道，涉事警员将被安排从事行政职务至少30天。这两点是法医办公室和电视台12月22日的说法，不是警局12月21日初步通报里已经写出的句子。中文姓名没有官方译法，这里保留法医办公室使用的英文姓名。

CBS芝加哥同一天引述问责办公室：周日深夜先开枪的是对方，不是警员。问责办公室说，战术警员在晚上11时刚过发现一名持枪男子，上前拦截时对方开枪，打中一名警员的防弹背心；随后双方交火，对方死亡，另一名警员手部中枪。CBS的稿件当时还没有写出死者姓名。姓名来自法医办公室，谁先开枪来自问责办公室，弹着点和送医状况来自警局通报。三份来源不能互相填空，也不能写成法院已经认定的谋杀判决。

目前没有警方声明说已经逮捕其他嫌疑人，也没有声明说这是一起随机针对路人的枪击。案件仍在问责办公室和警局调查中。

芝加哥警察局通报和后续报道：https://abc7chicago.com/post/suspect-killed-chatham-chicago-shooting-incident-south-ingleside-avenue-injured-2-officers-idd-jeffery-pegeus/20188917/
https://www.cbsnews.com/chicago/news/chicago-police-shootout-ingleside-chatham-copa/`,
  },
];

function han(text) {
  const clean = String(text || '').normalize('NFKC').replace(/https?:\/\/\S+/gi, '');
  return (clean.match(/[\u3400-\u9fff]/gu) || []).length;
}

async function rest(table, {method = 'GET', query = {}, body, prefer} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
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

const saved = [];
for (const article of articles) {
  const count = han(article.content);
  if (count < 400 || count > 5600) throw new Error(`${article.slug} 汉字 ${count}，不在400到5600`);
  if (article.keywords.length !== 5) throw new Error(`${article.slug} 关键词不是5个`);
  const cover = await coverFor(article);
  const found = await rest('articles', {query: {select: 'id,metadata', slug: `eq.${article.slug}`, limit: '1'}});
  const current = Array.isArray(found) ? found[0] : null;
  const metadata = {
    ...(current?.metadata || {}),
    copy_gate: 'source-review-v2',
    human_category_override: article.desk.name,
    desk: 'us-city-bulletin',
    editorial_depth: 'standard',
    body_han: count,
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
    category_id: article.desk.id,
    category_name: article.desk.name,
    primary_section: article.desk.section,
    topic_key: article.desk.topic,
    count_in_ice_stats: article.iceStats,
    source_name: article.sourceName,
    source_url: article.sourceUrl,
    published_at: new Date().toISOString(),
    metadata,
  };
  if (current?.id) {
    await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, body: row, prefer: 'return=minimal'});
    saved.push({slug: article.slug, id: current.id, han: count, updated: true, cover});
    continue;
  }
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
      automation_source: 'rolling-us',
      source_platform: 'web',
      source_account: article.sourceName,
      source_post_id: article.slug,
      external_id: article.slug,
    },
  });
  const live = Array.isArray(inserted) ? inserted[0] : inserted;
  if (!live?.id) throw new Error(`未写入 ${article.slug}`);
  saved.push({slug: article.slug, id: live.id, han: count, url: live.canonical_url || live.publication_path || '', cover});
}
const slugs = saved.map((item) => item.slug).join(',');
const placed = await rest('articles', {query: {select: 'slug,category_name,primary_section,topic_key,published_at,canonical_url', slug: `in.(${slugs})`}});
console.log(JSON.stringify({saved, placed}, null, 2));
