(() => {
  const SUPABASE_URL = 'https://fwiznbpsqkfgkvyznebz.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_hSmKJghvQoJKg0m5loDQ2g_f1gu8qak';
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const $ = (id) => document.getElementById(id);
  let currentUser = null, preparedPhoto = null;
  let categories = [], areas = [];
  const aliases = {'纽约':'new york city','纽约市':'new york city','法拉盛':'flushing','皇后区':'queens','布鲁克林':'brooklyn','曼哈顿':'manhattan','长岛':'long island','洛杉矶':'los angeles','蒙特利公园':'monterey park','圣盖博':'san gabriel','旧金山':'san francisco','奥克兰':'oakland','圣何塞':'san jose','费利蒙':'fremont','波士顿':'boston','芝加哥':'chicago','西雅图':'seattle','休斯顿':'houston','休斯敦':'houston','达拉斯':'dallas','拉斯维加斯':'las vegas','华盛顿':'washington dc','奥斯汀':'austin'};
  const STATES = [
    {code:'AL',en:'Alabama',zh:'阿拉巴马州',aliases:['阿拉巴马','阿拉巴马州','亚拉巴马']},
    {code:'AK',en:'Alaska',zh:'阿拉斯加州',aliases:['阿拉斯加','阿拉斯加州']},
    {code:'AZ',en:'Arizona',zh:'亚利桑那州',aliases:['亚利桑那','亚利桑那州','亚利桑纳']},
    {code:'AR',en:'Arkansas',zh:'阿肯色州',aliases:['阿肯色','阿肯色州']},
    {code:'CA',en:'California',zh:'加利福尼亚州',aliases:['加利福尼亚','加利福尼亚州','加州','加洲']},
    {code:'CO',en:'Colorado',zh:'科罗拉多州',aliases:['科罗拉多','科罗拉多州']},
    {code:'CT',en:'Connecticut',zh:'康涅狄格州',aliases:['康涅狄格','康涅狄格州','康州','康乃狄克']},
    {code:'DE',en:'Delaware',zh:'特拉华州',aliases:['特拉华','特拉华州']},
    {code:'DC',en:'District of Columbia',zh:'华盛顿特区',aliases:['华盛顿特区','华盛顿dc','哥伦比亚特区']},
    {code:'FL',en:'Florida',zh:'佛罗里达州',aliases:['佛罗里达','佛罗里达州','佛州','佛州']},
    {code:'GA',en:'Georgia',zh:'佐治亚州',aliases:['佐治亚','佐治亚州','乔治亚','乔治亚州']},
    {code:'HI',en:'Hawaii',zh:'夏威夷州',aliases:['夏威夷','夏威夷州']},
    {code:'ID',en:'Idaho',zh:'爱达荷州',aliases:['爱达荷','爱达荷州','艾达荷']},
    {code:'IL',en:'Illinois',zh:'伊利诺伊州',aliases:['伊利诺伊','伊利诺伊州','伊利诺斯']},
    {code:'IN',en:'Indiana',zh:'印第安纳州',aliases:['印第安纳','印第安纳州']},
    {code:'IA',en:'Iowa',zh:'艾奥瓦州',aliases:['艾奥瓦','艾奥瓦州','爱荷华','爱荷华州']},
    {code:'KS',en:'Kansas',zh:'堪萨斯州',aliases:['堪萨斯','堪萨斯州']},
    {code:'KY',en:'Kentucky',zh:'肯塔基州',aliases:['肯塔基','肯塔基州']},
    {code:'LA',en:'Louisiana',zh:'路易斯安那州',aliases:['路易斯安那','路易斯安那州','路易斯安娜']},
    {code:'ME',en:'Maine',zh:'缅因州',aliases:['缅因','缅因州']},
    {code:'MD',en:'Maryland',zh:'马里兰州',aliases:['马里兰','马里兰州']},
    {code:'MA',en:'Massachusetts',zh:'马萨诸塞州',aliases:['马萨诸塞','马萨诸塞州','麻州','麻省']},
    {code:'MI',en:'Michigan',zh:'密歇根州',aliases:['密歇根','密歇根州','密西根']},
    {code:'MN',en:'Minnesota',zh:'明尼苏达州',aliases:['明尼苏达','明尼苏达州']},
    {code:'MS',en:'Mississippi',zh:'密西西比州',aliases:['密西西比','密西西比州']},
    {code:'MO',en:'Missouri',zh:'密苏里州',aliases:['密苏里','密苏里州']},
    {code:'MT',en:'Montana',zh:'蒙大拿州',aliases:['蒙大拿','蒙大拿州']},
    {code:'NE',en:'Nebraska',zh:'内布拉斯加州',aliases:['内布拉斯加','内布拉斯加州']},
    {code:'NV',en:'Nevada',zh:'内华达州',aliases:['内华达','内华达州']},
    {code:'NH',en:'New Hampshire',zh:'新罕布什尔州',aliases:['新罕布什尔','新罕布什尔州','新罕布夏']},
    {code:'NJ',en:'New Jersey',zh:'新泽西州',aliases:['新泽西','新泽西州']},
    {code:'NM',en:'New Mexico',zh:'新墨西哥州',aliases:['新墨西哥','新墨西哥州']},
    {code:'NY',en:'New York State',zh:'纽约州',aliases:['纽约州']},
    {code:'NC',en:'North Carolina',zh:'北卡罗来纳州',aliases:['北卡罗来纳','北卡罗来纳州','北卡','北卡州']},
    {code:'ND',en:'North Dakota',zh:'北达科他州',aliases:['北达科他','北达科他州']},
    {code:'OH',en:'Ohio',zh:'俄亥俄州',aliases:['俄亥俄','俄亥俄州']},
    {code:'OK',en:'Oklahoma',zh:'俄克拉荷马州',aliases:['俄克拉荷马','俄克拉何马','奥克拉荷马','俄克拉荷马州','俄克拉何马州','奥克拉荷马州']},
    {code:'OR',en:'Oregon',zh:'俄勒冈州',aliases:['俄勒冈','俄勒冈州','奥勒冈']},
    {code:'PA',en:'Pennsylvania',zh:'宾夕法尼亚州',aliases:['宾夕法尼亚','宾夕法尼亚州','宾州']},
    {code:'RI',en:'Rhode Island',zh:'罗德岛州',aliases:['罗德岛','罗德岛州']},
    {code:'SC',en:'South Carolina',zh:'南卡罗来纳州',aliases:['南卡罗来纳','南卡罗来纳州','南卡','南卡州']},
    {code:'SD',en:'South Dakota',zh:'南达科他州',aliases:['南达科他','南达科他州']},
    {code:'TN',en:'Tennessee',zh:'田纳西州',aliases:['田纳西','田纳西州']},
    {code:'TX',en:'Texas',zh:'德克萨斯州',aliases:['德克萨斯','得克萨斯','德克萨斯州','得克萨斯州','德州','得州','德洲','得洲']},
    {code:'UT',en:'Utah',zh:'犹他州',aliases:['犹他','犹他州']},
    {code:'VT',en:'Vermont',zh:'佛蒙特州',aliases:['佛蒙特','佛蒙特州']},
    {code:'VA',en:'Virginia',zh:'弗吉尼亚州',aliases:['弗吉尼亚','弗吉尼亚州','维吉尼亚','维吉尼亚州']},
    {code:'WA',en:'Washington State',zh:'华盛顿州',aliases:['华盛顿州']},
    {code:'WV',en:'West Virginia',zh:'西弗吉尼亚州',aliases:['西弗吉尼亚','西弗吉尼亚州','西维吉尼亚']},
    {code:'WI',en:'Wisconsin',zh:'威斯康星州',aliases:['威斯康星','威斯康星州','威斯康辛','威斯康辛州']},
    {code:'WY',en:'Wyoming',zh:'怀俄明州',aliases:['怀俄明','怀俄明州']}
  ];
  const CITIES = [
    {city:'Austin',state:'TX',names:['奥斯汀','austin']},
    {city:'Houston',state:'TX',names:['休斯顿','休斯敦','houston']},
    {city:'Dallas',state:'TX',names:['达拉斯','dallas']},
    {city:'San Antonio',state:'TX',names:['圣安东尼奥','san antonio']},
    {city:'Fort Worth',state:'TX',names:['沃斯堡','沃思堡','fort worth']},
    {city:'Plano',state:'TX',names:['普莱诺','plano']},
    {city:'El Paso',state:'TX',names:['埃尔帕索','el paso']},
    {city:'Oklahoma City',state:'OK',names:['俄克拉荷马城','俄克拉何马城','oklahoma city']},
    {city:'New York City',state:'NY',names:['纽约','纽约市','new york city','new york','nyc']},
    {city:'Flushing',state:'NY',names:['法拉盛','flushing']},
    {city:'Queens',state:'NY',names:['皇后区','queens']},
    {city:'Brooklyn',state:'NY',names:['布鲁克林','brooklyn']},
    {city:'Manhattan',state:'NY',names:['曼哈顿','manhattan']},
    {city:'Long Island',state:'NY',names:['长岛','long island']},
    {city:'Los Angeles',state:'CA',names:['洛杉矶','los angeles']},
    {city:'Monterey Park',state:'CA',names:['蒙特利公园','monterey park']},
    {city:'San Gabriel',state:'CA',names:['圣盖博','san gabriel']},
    {city:'San Francisco',state:'CA',names:['旧金山','san francisco']},
    {city:'Oakland',state:'CA',names:['奥克兰','oakland']},
    {city:'San Jose',state:'CA',names:['圣何塞','san jose']},
    {city:'Fremont',state:'CA',names:['费利蒙','fremont']},
    {city:'Irvine',state:'CA',names:['尔湾','irvine']},
    {city:'San Diego',state:'CA',names:['圣地亚哥','圣迭戈','san diego']},
    {city:'Sacramento',state:'CA',names:['萨克拉门托','sacramento']},
    {city:'Cupertino',state:'CA',names:['库比蒂诺','cupertino']},
    {city:'Sunnyvale',state:'CA',names:['桑尼维尔','sunnyvale']},
    {city:'Mountain View',state:'CA',names:['山景城','mountain view']},
    {city:'Boston',state:'MA',names:['波士顿','boston']},
    {city:'Chicago',state:'IL',names:['芝加哥','chicago']},
    {city:'Seattle',state:'WA',names:['西雅图','seattle']},
    {city:'Las Vegas',state:'NV',names:['拉斯维加斯','las vegas']},
    {city:'Washington',state:'DC',names:['华盛顿','washington dc','washington']},
    {city:'Philadelphia',state:'PA',names:['费城','philadelphia']},
    {city:'Pittsburgh',state:'PA',names:['匹兹堡','pittsburgh']},
    {city:'Atlanta',state:'GA',names:['亚特兰大','atlanta']},
    {city:'Miami',state:'FL',names:['迈阿密','miami']},
    {city:'Orlando',state:'FL',names:['奥兰多','orlando']},
    {city:'Tampa',state:'FL',names:['坦帕','tampa']},
    {city:'Phoenix',state:'AZ',names:['凤凰城','phoenix']},
    {city:'Denver',state:'CO',names:['丹佛','denver']},
    {city:'Salt Lake City',state:'UT',names:['盐湖城','salt lake city']},
    {city:'Honolulu',state:'HI',names:['檀香山','火奴鲁鲁','honolulu']},
    {city:'Minneapolis',state:'MN',names:['明尼阿波利斯','minneapolis']},
    {city:'Detroit',state:'MI',names:['底特律','detroit']},
    {city:'Charlotte',state:'NC',names:['夏洛特','charlotte']},
    {city:'Raleigh',state:'NC',names:['罗利','raleigh']},
    {city:'Nashville',state:'TN',names:['纳什维尔','nashville']},
    {city:'New Orleans',state:'LA',names:['新奥尔良','new orleans']},
    {city:'Kansas City',state:'MO',names:['堪萨斯城','kansas city']},
    {city:'St. Louis',state:'MO',names:['圣路易斯','st. louis','saint louis']},
    {city:'Baltimore',state:'MD',names:['巴尔的摩','baltimore']},
    {city:'Portland',state:'OR',names:['波特兰','portland']},
    {city:'Edison',state:'NJ',names:['爱迪生','edison']},
    {city:'Jersey City',state:'NJ',names:['泽西市','jersey city']},
    {city:'Newark',state:'NJ',names:['纽瓦克','newark']}
  ];
  const categoryRules = [
    ['restaurant',/餐厅|餐馆|厨|炒锅|服务员|洗碗|水台|打杂|寿司|bartender|server|cook/i],['beauty-nail',/美甲|美容|理发|发型|nail|beauty|salon/i],['massage',/按摩|推拿|massage/i],['construction',/装修|建筑|木工|电工|水管|油漆|安装|construction|electrician|plumb/i],['logistics-warehouse',/仓库|物流|打包|分拣|warehouse|logistic/i],['truck-driver',/司机|卡车|送货|驾驶|driver|truck|delivery|快递/i],['retail-grocery',/超市|零售|收银|理货|grocery|retail|cashier/i],['home-care',/家政|护理|保姆|护工|caregiver|home care/i],['legal',/律师|法律|法务|legal|paralegal/i],['accounting-finance',/会计|财务|报税|account|finance|bookkeep/i],['real-estate',/地产|房产|经纪|real estate/i],['education',/教师|老师|教育|培训|tutor|teacher/i],['it-tech',/程序|软件|开发|IT|工程师|developer|software|engineer/i],['office-admin',/文员|前台|助理|行政|office|assistant|reception/i],['sales',/销售|业务|sales/i]
  ];
  const normalize = (value) => String(value || '').trim().toLowerCase().replace(/[，,·/\\()（）\s\-]+/g, '');
  const setStatus = (message) => { $('publish-status').textContent = message || ''; };
  const blank = (stateCode, city, statewide, stateZh) => ({state_code:stateCode,city,county:null,borough:null,neighborhood:null,statewide:Boolean(statewide),state_zh:stateZh || ''});
  const statePlace = (s) => blank(s.code, s.zh, true, s.zh);
  const cityPlace = (c) => blank(c.state, c.city, false, '');

  function matchState(token) {
    const raw = String(token || '').trim();
    if (!raw) return null;
    const forms = [raw];
    if (/(州|册)$/u.test(raw)) forms.push(raw.replace(/(州|册)$/u, ''));
    for (const form of forms) {
      const n = normalize(form);
      if (!n) continue;
      for (const s of STATES) {
        if (n === s.code.toLowerCase() || n === normalize(s.en) || s.aliases.some((alias) => normalize(alias) === n)) return s;
      }
    }
    return null;
  }
  function matchCityExact(token) {
    const raw = String(token || '').trim();
    if (!raw) return null;
    const forms = new Set([normalize(raw)]);
    if (/市$/u.test(raw)) forms.add(normalize(raw.replace(/市$/u, '')));
    for (const city of CITIES) if (city.names.some((name) => forms.has(normalize(name)))) return city;
    return null;
  }
  function bestArea(raw) {
    const translated = aliases[raw] || raw;
    const needle = normalize(translated);
    if (!needle) return null;
    let best = null, bestScore = 0;
    for (const area of areas) {
      if (!area.state_code) continue;
      const values = [area.label_zh, area.label_en];
      if (area.area_type === 'neighborhood') values.push(area.neighborhood);
      else if (area.area_type === 'borough') values.push(area.borough);
      else values.push(area.city, area.county, area.borough, area.neighborhood);
      let score = 0;
      for (const value of values) {
        const candidate = normalize(value);
        if (!candidate) continue;
        if (candidate === needle) score = Math.max(score, 100 + candidate.length);
        else if ((needle.length >= 2 && candidate.length >= 2) && (needle.includes(candidate) || candidate.includes(needle))) score = Math.max(score, 40 + Math.min(candidate.length, needle.length));
      }
      if (area.state_code && normalize(raw).includes(normalize(area.state_code))) score += 12;
      if (score > bestScore) { best = area; bestScore = score; }
    }
    return best && bestScore >= 43 ? best : null;
  }
  function englishIndex(hay, needle) {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`(?:^|[^A-Za-z])(${escaped})(?=[^A-Za-z]|$)`, 'i').exec(hay);
    if (!match) return -1;
    return match.index + match[0].toLowerCase().indexOf(match[1].toLowerCase());
  }
  function scanPlaces(text) {
    const raw = String(text || '');
    const states = [], cities = [];
    for (const s of STATES) {
      for (const label of [s.en, ...s.aliases]) {
        if (!label || label.length < 2) continue;
        const chinese = /[\u3400-\u9fff]/.test(label);
        if (!chinese && label.length < 4) continue;
        const idx = chinese ? raw.indexOf(label) : englishIndex(raw, label);
        if (idx >= 0) states.push({idx, len:label.length, s});
      }
    }
    const codeRe = /([A-Za-z]{2})(?:州|册)/g;
    let codeMatch;
    while ((codeMatch = codeRe.exec(raw))) {
      const s = matchState(codeMatch[1]);
      if (s) states.push({idx:codeMatch.index, len:codeMatch[0].length, s});
    }
    for (const city of CITIES) {
      for (const name of city.names) {
        if (!name || name.length < 2) continue;
        const chinese = /[\u3400-\u9fff]/.test(name);
        const idx = chinese ? raw.indexOf(name) : englishIndex(raw, name);
        if (idx >= 0) cities.push({idx, len:name.length, c:city});
      }
    }
    return {states, cities};
  }
  function contained(hit, other) {
    return other.idx <= hit.idx && other.idx + other.len >= hit.idx + hit.len && other.len > hit.len;
  }
  function pickPlace(text) {
    const {states, cities} = scanPlaces(text);
    const freeCities = cities.filter((hit) => !states.some((state) => contained(hit, state)));
    if (freeCities.length) {
      freeCities.sort((a, b) => a.idx - b.idx || b.len - a.len);
      return cityPlace(freeCities[0].c);
    }
    const freeStates = states.filter((hit) => !cities.some((city) => contained(hit, city)));
    if (freeStates.length) {
      freeStates.sort((a, b) => b.len - a.len || a.idx - b.idx);
      return statePlace(freeStates[0].s);
    }
    return null;
  }
  function structuredPlace(raw) {
    const comma = raw.split(/[,，]/).map((part) => part.trim()).filter(Boolean);
    if (comma.length >= 2) {
      const state = matchState(comma[comma.length - 1]);
      const cityToken = comma.slice(0, -1).join(' ');
      if (state && cityToken) {
        const known = matchCityExact(cityToken);
        return blank(state.code, known ? known.city : cityToken.replace(/市$/u, '').trim(), false, state.zh);
      }
      if (state) return statePlace(state);
    }
    const bits = raw.split(/\s+/).filter(Boolean);
    if (bits.length >= 2) {
      const state = matchState(bits[bits.length - 1]);
      const cityToken = bits.slice(0, -1).join(' ');
      if (state && cityToken && (matchCityExact(cityToken) || /^[A-Za-z][A-Za-z .'-]{1,40}$/.test(cityToken))) {
        const known = matchCityExact(cityToken);
        return blank(state.code, known ? known.city : cityToken, false, state.zh);
      }
    }
    return null;
  }
  function resolveOne(input) {
    const raw = String(input || '').trim();
    if (!raw) return null;
    const structured = structuredPlace(raw);
    if (structured) return structured;
    const state = matchState(raw);
    if (state) return statePlace(state);
    const area = bestArea(raw);
    if (area) return area;
    const city = matchCityExact(raw);
    if (city) return cityPlace(city);
    if (raw.length <= 48) return pickPlace(raw);
    return null;
  }
  function extractExplicit(text) {
    const found = [];
    const re = /(?:工作地点|上班地点|办公地点|工作地区)\s*[】\]]?\s*[:：]?\s*([^\n。；;【\]]{1,40})/g;
    let match;
    while ((match = re.exec(String(text || '')))) {
      const piece = match[1].split(/工作内容|岗位描述|要求|薪资|联系|待遇/)[0].trim();
      if (piece) found.push(piece);
    }
    return found;
  }
  function resolveLoose(text) {
    const raw = String(text || '');
    if (!raw.trim()) return null;
    for (const piece of extractExplicit(raw)) {
      const hit = resolveOne(piece);
      if (hit) return hit;
    }
    const [title, ...rest] = raw.split('\n');
    return pickPlace(title) || pickPlace(rest.join('\n'));
  }
  function samePlace(area) {
    return {state_code:area.state_code, city:area.city || null, county:area.county || null, borough:area.borough || null, neighborhood:area.neighborhood || null, statewide:Boolean(area.statewide), state_zh:area.state_zh || area.city || ''};
  }
  function resolveLocation(input, extraText) {
    const direct = resolveOne(input);
    const loose = resolveLoose(extraText);
    if (direct && !direct.statewide) return samePlace(direct);
    if (direct && direct.statewide) {
      if (loose && !loose.statewide && loose.state_code === direct.state_code) return samePlace(loose);
      return samePlace(direct);
    }
    if (loose) return samePlace(loose);
    throw new Error('地区无法确认。可以填写“奥斯汀，德克萨斯”、“Austin, TX”，或只填“OK州”。工作介绍里写上工作地点也会自动读取。');
  }

  const displayLocation = (area) => area.statewide ? `${area.state_zh || area.city}（${area.state_code}）` : [area.neighborhood, area.borough, area.city, area.state_code].filter(Boolean).join(' · ');

  async function toggleSignedIn(user) {
    currentUser = user || null;
    $('publish-form').classList.toggle('hidden', !currentUser);
    $('login-fields').classList.toggle('hidden', Boolean(currentUser));
    $('auth-card').classList.toggle('hidden', Boolean(currentUser));
    if (!currentUser) { $('auth-status').textContent = '输入账号后即可发布。'; return; }
    const label = window.TRUnifiedAccount.accountLabel(currentUser);
    if (!$('contact').value && (/^\+\d{10,15}$/.test(label) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(label))) $('contact').value = label;
  }

  async function login() {
    const button = $('login-btn'); button.disabled = true;
    $('auth-status').textContent = '正在登录；新账号会自动创建…';
    try {
      const result = await window.TRUnifiedAccount.loginOrRegister(client, $('login-identifier').value, $('login-password').value);
      await toggleSignedIn(result.user);
      $('auth-status').textContent = result.created ? '账号已自动创建并登录。' : '登录成功。';
    } catch (error) { $('auth-status').textContent = error.message; }
    finally { button.disabled = false; }
  }

  async function loadReferenceData() {
    const [categoryResult, areaResult] = await Promise.all([
      client.from('job_categories').select('slug,label_zh').eq('is_active',true).order('sort_order'),
      client.from('job_discovery_areas').select('slug,label_zh,label_en,area_type,state_code,city,county,borough,neighborhood,metro_slug').eq('is_active',true).order('sort_order')
    ]);
    if (categoryResult.error) throw categoryResult.error;
    if (areaResult.error) throw areaResult.error;
    categories = categoryResult.data || []; areas = areaResult.data || [];
    $('location-options').innerHTML = areas.filter((row) => row.state_code).map((row) => `<option value="${row.label_zh}">${row.label_en}</option>`).join('');
  }

  function previewLocation() {
    const field = $('location').value;
    const extra = `${$('title').value}\n${$('description').value}`;
    try {
      const area = resolveLocation(field, extra);
      const direct = resolveOne(field);
      const prefix = !direct ? '已从招聘信息读取：' : '已自动匹配：';
      $('location-state').textContent = `${prefix}${displayLocation(area)}`;
    } catch (error) {
      $('location-state').textContent = (field.trim() || extra.trim()) ? error.message : '可填“奥斯汀，德克萨斯”或只填“OK州”。写进工作介绍也会自动读取。';
    }
  }
  function inferCategory(text) { const slug = categoryRules.find(([,pattern]) => pattern.test(text))?.[0] || 'other'; return categories.some((row) => row.slug === slug) ? slug : (categories[0]?.slug || 'other'); }
  function inferEmployment(text) { if ($('employment').value !== 'auto') return $('employment').value; if (/兼职|part[ -]?time/i.test(text)) return 'part_time'; if (/合同|contract|1099/i.test(text)) return 'contract'; if (/临时|temporary|季节/i.test(text)) return 'temporary'; if (/实习|intern/i.test(text)) return 'internship'; if (/全职|full[ -]?time/i.test(text)) return 'full_time'; return 'unspecified'; }
  function parseSalary(value) { const text=String(value||'').trim(); if(!text||/面议|negotiable/i.test(text))return{salary_min:null,salary_max:null,salary_period:null}; const numbers=[...text.matchAll(/(?:\$|usd\s*)?([0-9]+(?:\.[0-9]+)?)/ig)].map(m=>Number(m[1])).filter(Number.isFinite).slice(0,2); const period=/小时|时薪|hour/i.test(text)?'hour':/每天|日薪|day/i.test(text)?'day':/每周|周薪|week/i.test(text)?'week':/每月|月薪|month/i.test(text)?'month':/每年|年薪|year/i.test(text)?'year':null; const low=numbers.length===2?Math.min(...numbers):(numbers[0]??null),high=numbers.length===2?Math.max(...numbers):null; return{salary_min:low,salary_max:high,salary_period:period}; }
  function parseContact(value) { const raw=String(value||'').trim(); if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw))return{method:'email',value:raw}; const digits=raw.replace(/\D/g,''); if(digits.length>=10&&digits.length<=15)return{method:'phone',value:digits.length===10?`+1${digits}`:`+${digits}`}; throw new Error('请填写有效的联系电话或邮箱'); }
  async function ensureEmployerRole(userId) { const {error}=await client.from('job_user_roles').upsert({user_id:userId,role:'employer'},{onConflict:'user_id,role',ignoreDuplicates:true}); if(error)throw error; }
  async function reencodeImage(file) { if(!file)return null; if(file.size>15*1024*1024)throw new Error('原始图片不能超过15MB'); const bitmap=await createImageBitmap(file),scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas'); canvas.width=Math.max(1,Math.round(bitmap.width*scale)); canvas.height=Math.max(1,Math.round(bitmap.height*scale)); canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close?.(); return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片处理失败')),'image/jpeg',.86)); }
  async function uploadPhoto(listingId) { if(!preparedPhoto)return; const path=`${currentUser.id}/${listingId}/${crypto.randomUUID()}.jpg`; let {error}=await client.storage.from('job-images').upload(path,preparedPhoto,{contentType:'image/jpeg',upsert:false}); if(error)throw error; ({error}=await client.from('job_listing_images').insert({listing_id:listingId,uploader_user_id:currentUser.id,storage_path:path,alt_text:'雇主上传的工作环境图片',sort_order:1})); if(error)throw error; }

  const DRAFT_KEY = 'huarengongzuo-job-draft-v1';
  let draftId = null, draftTimer = null, suspendDraft = false;
  const draftFields = ['title','location','description','contact','salary','employment'];
  function readStoredDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch { return null; } }
  function setDraftStatus(message) { const node = $('draft-status'); if (node) node.textContent = message || ''; }
  function clock() { const now = new Date(); return `${now.getHours()}:${String(now.getMinutes()).padStart(2,'0')}`; }
  function writeDraft() {
    const data = {listingId:draftId, savedAt:new Date().toISOString()};
    draftFields.forEach((id) => { data[id] = $(id).value; });
    const meaningful = [data.title, data.location, data.description].some((value) => String(value || '').trim());
    if (!meaningful) { if (!draftId) localStorage.removeItem(DRAFT_KEY); return false; }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    return true;
  }
  function clearDraft() { draftId = null; localStorage.removeItem(DRAFT_KEY); setDraftStatus(''); }
  function restoreDraft() {
    const data = readStoredDraft();
    if (!data) return;
    draftId = data.listingId || null;
    draftFields.forEach((id) => { if (data[id] && !$(id).value) $(id).value = data[id]; });
    setDraftStatus('已恢复上次草稿');
    previewLocation();
  }
  function queueLocalDraft() {
    if (suspendDraft) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { if (writeDraft()) setDraftStatus(`已自动保存 ${clock()}`); }, 400);
  }
  function optionalContact(value) { const raw = String(value || '').trim(); if (!raw) return null; return parseContact(raw); }
  function listingPayload(area, status) {
    const combined = `${$('title').value} ${$('description').value}`;
    const contact = status === 'open' ? parseContact($('contact').value) : (() => { try { return optionalContact($('contact').value); } catch { return null; } })();
    return {employer_user_id:currentUser.id,category_slug:inferCategory(combined),title:$('title').value.trim(),description:$('description').value.trim(),employment_type:inferEmployment(combined),...parseSalary($('salary').value),country_code:'US',state_code:area.state_code,city:area.city,county:area.county||null,borough:area.borough||null,neighborhood:area.neighborhood||null,contact_method:contact ? contact.method : null,contact_value:contact ? contact.value : null,contact_public:Boolean(contact),status,published_at:status === 'open' ? new Date().toISOString() : null,updated_at:new Date().toISOString()};
  }
  async function storeListing(payload) {
    if (draftId) {
      const updated = await client.from('job_listings').update(payload).eq('id', draftId).eq('employer_user_id', currentUser.id).select('id').maybeSingle();
      if (!updated.error && updated.data) return updated.data.id;
    }
    const inserted = await client.from('job_listings').insert(payload).select('id').single();
    if (inserted.error) throw inserted.error;
    return inserted.data.id;
  }
  async function saveAccountDraft() {
    writeDraft();
    if (!currentUser) { setDraftStatus(`已保存在这台手机 ${clock()}`); return; }
    if ($('title').value.trim().length < 2) { setDraftStatus(`已保存在这台手机 ${clock()}。职位写满 2 个字后会同步到账号。`); return; }
    let area;
    try { area = resolveLocation($('location').value, `${$('title').value}\n${$('description').value}`); }
    catch (error) { setDraftStatus(`已保存在这台手机 ${clock()}。${error.message}`); return; }
    await ensureEmployerRole(currentUser.id);
    draftId = await storeListing(listingPayload(area, 'draft'));
    writeDraft();
    setDraftStatus(`草稿已同步到账号 ${clock()}，可在“我的招聘”里继续。`);
  }

  async function publish(event) {
    event.preventDefault(); if(!currentUser)return; const button=$('publish-btn'); button.disabled=true;
    try {
      setStatus('正在自动整理地区和岗位信息…');
      const area=resolveLocation($('location').value, `${$('title').value}\n${$('description').value}`);
      await ensureEmployerRole(currentUser.id);
      const id = await storeListing(listingPayload(area, 'open'));
      await uploadPhoto(id);
      $('published-job').href = `/jobs/listing.html?id=${encodeURIComponent(id)}`;
      $('publish-result').classList.remove('hidden');
      $('publish-result').scrollIntoView({behavior:'smooth',block:'start'});
      suspendDraft = true;
      $('publish-form').reset(); preparedPhoto=null; $('photo-preview').classList.add('hidden'); clearDraft();
      $('location-state').textContent='可写 OK州，或写在下面的介绍里。';
      setStatus('发布成功。可查看岗位或管理我的招聘。');
      const label=window.TRUnifiedAccount.accountLabel(currentUser); if(/^\+\d{10,15}$/.test(label)||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(label))$('contact').value=label;
      suspendDraft = false;
    } catch(error){setStatus(`无法发布：${error.message}`)} finally{button.disabled=false}
  }

  $('login-btn').addEventListener('click',login); $('login-password').addEventListener('keydown',(event)=>{if(event.key==='Enter')login()}); $('publish-form').addEventListener('submit',publish);
  $('draft-btn').addEventListener('click', async () => { const button=$('draft-btn'); button.disabled=true; try { await saveAccountDraft(); } catch (error) { setDraftStatus(`已保存在这台手机。账号草稿未写入：${error.message}`); } finally { button.disabled=false; } });
  ['location','title','description'].forEach((id) => { $(id).addEventListener('input', () => { previewLocation(); queueLocalDraft(); }); });
  ['contact','salary','employment'].forEach((id) => { $(id).addEventListener('input', queueLocalDraft); $(id).addEventListener('change', queueLocalDraft); });
  $('location').addEventListener('change', previewLocation);
  window.addEventListener('pagehide', () => { if (!suspendDraft) writeDraft(); });
  $('photo').addEventListener('change',async()=>{try{preparedPhoto=await reencodeImage($('photo').files?.[0]);if(!preparedPhoto)return $('photo-preview').classList.add('hidden');$('photo-preview').src=URL.createObjectURL(preparedPhoto);$('photo-preview').classList.remove('hidden')}catch(error){preparedPhoto=null;setStatus(error.message)}});
  document.addEventListener('DOMContentLoaded',async()=>{restoreDraft();try{await loadReferenceData()}catch(error){setStatus(`地区和行业数据读取失败：${error.message}`)}const{data}=await client.auth.getSession();await toggleSignedIn(data.session?.user||null)});
})();

window.addEventListener("storage", e => { if(e.key?.includes("auth-token") && !e.newValue) location.reload(); });
