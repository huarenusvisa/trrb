const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
if (!key || !base) throw new Error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');

const DESK = {id: 'f20b9d85-f61a-4024-99fd-607e90481051', name: '美国时政', section: 'us-politics'};

const articles = [
  {
    slug: 'trump-eisenkot-no-immediate-iran-plan-20261222',
    title: '特朗普会见以色列新总理后说，对伊朗没有立即行动计划',
    summary: '特朗普12月22日在海湖庄园首次会见上任12天的以色列总理艾森科特。他会后说，对伊朗完全没有立即行动的计划，哈马斯的事交给总理处理。',
    keywords: ['特朗普', '艾森科特', '海湖庄园', '伊朗', '加沙'],
    image: 'https://media.cnn.com/api/v1/images/stellar/prod/c-gettyimages-2311276231.jpg?c=16x9&q=w_1200,c_fill',
    imageAlt: '12月22日，特朗普与以色列总理艾森科特在海湖庄园会面。',
    sourceName: '美国有线电视新闻网',
    sourceUrl: 'https://www.cnn.com/2026/12/22/politics/trump-eisenkot-meeting-iran',
    content: `美国总统特朗普12月22日在佛罗里达棕榈滩的海湖庄园，第一次会见以色列新总理加迪·艾森科特。白宫当天的公开日程把这场安排写成工作访问，时间是东部时间下午5点，不对外开放记者会。艾森科特12月10日就职，到会面这天上任12天。这是本雅明·内塔尼亚胡卸任之后，特朗普第一次与以色列总理当面谈。

会后，特朗普对伊朗的说法比会前更明确。美国有线电视新闻网引述他说：“完全没有立即行动的计划。我们再看情况。”他又说，双方都非常坚持伊朗不能拥有核武器，这件事的核心就是伊朗不能有核武器。谈到加沙，特朗普说，哈马斯的事由总理来处理。见面时他握着艾森科特的手，说对方看上去是个不错的人。

路透社的现场直播把当天议题写成伊朗和加沙。美方官员希望这次会谈能重置已经变差的美以关系。关系变差的背景，是美国和以色列对伊朗的战争，以及以色列仍在加沙进行的军事行动。艾森科特此前公开说，他不寻求对伊朗恢复大规模作战，也不认为更换德黑兰政权这个目标做得到。他把更能落地的目标放在扰乱核计划、导弹计划和地区代理武装上。

特朗普本周还对阿克西奥斯说过，政权更迭很难，甚至没法精确说它是什么意思。他会后能够核对的新说法是：眼下没有马上再打伊朗的计划，哈马斯后续怎么处理交给以色列新总理。白宫没有公布会谈纪要。以上引语是会后向记者说的话，不是一份联合声明。`,
  },
  {
    slug: 'trump-red-cross-building-contract-20261222',
    title: '特朗普称已签约买下白宫旁红十字会总部，用来扩建西翼',
    summary: '特朗普12月22日发文说，其图书馆基金会已签约购买紧挨白宫的红十字会大楼，主要用来扩建西翼。《华盛顿邮报》报道成交价为2500万美元。',
    keywords: ['特朗普', '红十字会', '白宫西翼', '总务管理局', '图书馆基金会'],
    image: 'https://i.guim.co.uk/img/media/4e139eb9effa37b0385a5af84e3819c9b8cd0286/533_0_4610_3689/master/4610.jpg?width=1200&quality=85&auto=format&fit=crop',
    imageAlt: '华盛顿红十字会总部外立面，摄于12月22日。',
    sourceName: '特朗普社交平台帖文及《卫报》',
    sourceUrl: 'https://trump.fm/date/2026-12-22',
    content: `特朗普12月22日发文说，特朗普图书馆暨博物馆已经签下一份合同，购买紧挨白宫的红十字会大楼。他写道，买下它的主要目的，是把它并进相邻的白宫建筑群。西翼太小，急需大块额外空间。这样做就不必改动白宫本体。大楼正对白宫主入口，扩建以后可以接上。

他同时写，这栋楼需要大量整修，总务管理局维持它的成本很高，又没有任何租金收入，对纳税人和政府都是负担。他把这个主意写成自己向儿子埃里克·特朗普提的建议，并说自己长期支持红十字会，多次在海湖庄园办过红十字舞会。

《华盛顿邮报》报道，总务管理局和图书馆基金会谈定的价格是2500万美元，谈判由埃里克·特朗普牵头。购买的是红十字会广场那一整块地，不单是一栋房子。《卫报》引述这份报道称，2500万美元不到该地块评估价的四分之一。美联社的当天综述写道，特朗普说联邦政府把这栋有百年历史的华盛顿总部卖给他的图书馆基金会，用来做白宫扩建。民主党人把这笔交易称作腐败。舒默称它非法，而且离谱。

红十字会高管计划与白宫官员见面。特朗普在帖子里强调，红十字会本身在任何决定里都应该放在首位。到发稿时，总务管理局和红十字会都没有在这篇帖子之外，另行公布已经完成过户的文件。目前能够核对的，是总统本人宣布合同已签，以及《华盛顿邮报》对价格和交易方的报道。`,
  },
  {
    slug: 'trump-farm-bill-signing-wednesday-20261222',
    title: '白宫官员称特朗普周三将签署2018年以来首部五年农业法案',
    summary: '白宫官员12月22日对路透社说，特朗普周三在海湖庄园签署农业法案。这是2018年以来第一部五年期农业法，规模接近1.4万亿美元。',
    keywords: ['特朗普', '农业法案', '海湖庄园', '食品券', 'E15汽油'],
    image: 'https://www.reuters.com/resizer/v2/W5NKIAM2C5KS3BUHROEDF7D3JM.jpg?auth=4cd1a8210321db4f0c7b791ce6df065725d84e800e4a5f723173a631429ef463&height=1005&width=1920&quality=80&smart=true',
    imageAlt: '特朗普12月21日在海湖庄园出席活动，不是周三的签署现场。',
    sourceName: '路透社',
    sourceUrl: 'https://www.reuters.com/world/us/trump-sign-farm-bill-wednesday-white-house-official-says-2026-12-22/',
    content: `白宫一名官员12月22日对路透社说，特朗普将于周三在海湖庄园签署农业法案。这是2018年以来第一部五年期农业法，规模接近1.4万亿美元。路透社写道，法案更新农业补贴，提高农场贷款上限，允许全年销售E15汽油，并推迟一部分食品补助削减。

E15是掺入15%乙醇的汽油。全年放开销售，是农业州和乙醇行业要了多年的条款。食品补助指的是补充营养援助计划，也就是通常说的食品券。路透社只说推迟一部分削减，没有给出推迟到哪一年、削减金额是多少。这些细节要等白宫把签署文本和说明发出去，才能按条款写。

白宫公开日程里，周三东部时间下午4点有一段签署时间，地点仍是海湖庄园，标注为不公开媒体。日程没有写明签的就是这部农业法案。把这段日程和路透社引述的白宫官员说法放在一起，指向的是同一天下午的签署安排，但日程本身没有点出法案名称。

这部法案周二还没有被总统签字。官员说的是周三签。它和参议院此前送交签署的医保改革不是同一部法律。医保案已经在12月21日的报道里单独写过，不在这次签署预告里。农业法案要到总统落笔，才算生效。周二能够核对的事实，是白宫官员对签署时间和地点的预告，以及路透社列出的四项内容：补贴、贷款上限、E15和食品券削减的推迟。`,
  },
  {
    slug: 'walz-trump-disaster-aid-florida-20261222',
    title: '明尼苏达州长沃尔兹说特朗普把救灾款政治化',
    summary: '《政治报》12月22日核查，特朗普给佛罗里达2018年飓风追加接近1亿美元。明尼苏达州长沃尔兹当天发文，批评联邦停拨该州救灾款是把救灾政治化。',
    keywords: ['沃尔兹', '特朗普', '救灾款', '德桑蒂斯', '联邦紧急事务管理署'],
    image: 'https://arc.stimg.co/startribunemedia/WQ6WTEF3CBHDRPHI4GRQBHUIUA.JPG?h=630&w=1200&fit=crop&bg=999&crop=faces',
    imageAlt: '明尼苏达一辆联邦紧急事务管理署流动服务车，不是州长当天的照片。',
    sourceName: '政治报',
    sourceUrl: 'https://www.politico.com/news/2026/12/22/trump-florida-extra-disaster-aid-01223740',
    content: `《政治报》12月22日发表核查：特朗普今年夏天批准给佛罗里达追加接近1亿美元救灾款，对应的是2018年的飓风迈克尔。该报核对联邦紧急事务管理署数据库后写，联邦承担的重建比例被追溯提高到90%，尽管当时的支付并没有达到该署自己的资格线。提高之后，联邦署为1000多个单项工程多付了9500万美元。

这笔钱进了佛罗里达应急准备和应对基金。批准时，基金里大约只剩650万美元。州长罗恩·德桑蒂斯从这个基金里累计支出14亿美元用于移民执法，其中包括已经关闭的短吻鳄阿尔卡特拉斯设施。州议会还授权他从基金里拿出9100万美元，用于该州称为非法移民的开支。

明尼苏达的方向相反。联邦署大约在12月14日停掉给该州的救灾拨款。《明星论坛报》报道，该州每年大约有4000万美元的联邦署报销，还有将近5200万美元已获批、尚未拨付的补助。州长蒂姆·沃尔兹当时称，这是特朗普报复行动里最露骨的一次升级，并要求联邦署署长立刻给他打电话。

12月22日，沃尔兹再次发文。他转发一篇把两笔钱放在一起的报道，写道：特朗普已经正式把救灾款政治化了，这从根本上说不符合美国的做法。佛罗里达这笔追加款的批准时间是夏天，不是今天。今天新出来的，是《政治报》的账，以及明尼苏达州长的这句公开批评。`,
  },
  {
    slug: 'scotus-one-trump-emergency-venezuela-tps-20261222',
    title: '最高法院紧急清单只剩特朗普政府一项申请，指向委内瑞拉临时保护身份',
    summary: '最高法院博客12月22日写，紧急申请清单上只剩特朗普政府一件：请求暂停加州联邦法院维持委内瑞拉人保护的裁决。书面材料已经齐了。',
    keywords: ['最高法院', '特朗普', '临时保护身份', '委内瑞拉', '紧急申请'],
    image: 'https://cdn.sanity.io/images/pito4za5/production/a722dbee828416850e97d0d758dc100c76b24c03-1024x683.jpg?rect=0,75,1024,535&w=1200&h=627&fit=crop',
    imageAlt: '美国最高法院大楼，不是12月22日的开庭照片。',
    sourceName: '最高法院博客',
    sourceUrl: 'https://www.scotusblog.com/2026/12/why-is-the-interim-docket-so-relatively-quiet/',
    content: `最高法院博客12月22日写，法院临近2026年最后一周，紧急申请清单上只剩特朗普政府的一件：请求推翻或暂停加州一家联邦法院的裁决。那项裁决维持对在美委内瑞拉人的保护。政府是12月10日把临时保护身份争议重新送上紧急清单的。上一次法院批准政府的紧急请求，是恢复得克萨斯西南部边境墙施工，距这篇综述已经一个多月。

代表临时保护身份持有人的团体上周五要求法院拒绝政府的最新请求。政府周一提交了答复。书面材料已经齐了，裁定可能随时下来。最高法院另外表示，可能在2027年1月8日星期五上午10点公布意见。那是常规意见发布日，不是这件紧急申请本身已经排期宣判。

同一天的统计给出一个对照。特朗普政府在2024至2025开庭期提交了27件紧急申请，2025至2026开庭期13件，本开庭期到这篇文章发表时只有6件。博客把减少的原因写成自己的判断，不是法院的说明：2026年总统签署的行政命令比2025年少，挑战行政命令的案子跟着变少。选举季结束后，投票和选举类紧急申请也少了。7月27日到11月2日之间，政府曾经就投票或选举提交过6件紧急申请。

目前没有新的判决书。能够确认的是，清单上还剩这一件，争的是委内瑞拉人的临时保护身份还能不能被政府终止，以及双方的书面辩论已经结束。法院什么时候给答复，博客没有预测具体日期。`,
  },
];

function han(value) {
  return (String(value).match(/[\u3400-\u9fff]/gu) || []).length;
}

async function rest(table, {method = 'GET', query = {}, body, prefer = 'return=representation'} = {}) {
  const url = new URL(`${base}/rest/v1/${table}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    method,
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer},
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
    human_category_override: DESK.name,
    desk: 'us-leadership-20261222',
    editorial_depth: 'standard',
    body_han: count,
    freshness_event_date: '2026-12-22',
    freshness_source_url: article.sourceUrl,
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
    category_id: DESK.id,
    category_name: DESK.name,
    primary_section: DESK.section,
    topic_key: 'trump',
    source_name: article.sourceName,
    source_url: article.sourceUrl,
    publication_path: `/us-politics/${article.slug}`,
    metadata,
  };
  if (current?.id) {
    await rest('articles', {method: 'PATCH', query: {id: `eq.${current.id}`}, body: row, prefer: 'return=minimal'});
    saved.push({slug: article.slug, id: current.id, han: count, updated: true});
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
      automation_source: 'us-leadership-20261222',
      source_platform: 'web',
    },
  });
  const id = Array.isArray(inserted) ? inserted[0]?.id : inserted?.id;
  saved.push({slug: article.slug, id, han: count, updated: false});
}
console.log(JSON.stringify(saved, null, 2));
