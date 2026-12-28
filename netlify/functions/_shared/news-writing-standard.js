const {TITLE_INSTRUCTIONS,titleStyleErrors,generatedTitleErrors,reviewGeneratedTitle,forceReadableTitle}=require('./news-title');
const VERSION='publisher-news-standard-20261222-v14';
// No sources are currently withdrawn by the publisher.
const BLOCKED_SOURCE = new Set();
const NUMBER_STYLE_INSTRUCTIONS='标题、摘要、正文及分享文案中的统计数量、日期、金额、时长、年龄和百分比优先使用阿拉伯数字，例如564天、21078次、9590次、25%，不要写成五百六十四天、两万一千零七十八次、九千五百九十次，也不要改成I、V、X等罗马数字。统计小标题同样使用阿拉伯数字并保留%等必要单位；直接写明数据关系，例如“31%的研究生及专业学位持有者已计入53%”，不要写“五十三和三十一共用一个分母”。年份区间写2023—2024学年，不写二〇二三至二〇二四学年。统计句省略人、美元等单位时也保持阿拉伯数字，例如人数从约170万升至293万、年度名额为65000；财年写2027财年，不写二〇二七财年。货币辅币、英制长度和小数指数也使用数字，例如14美元70美分、5.4英里、323.048；保留原币种、单位与小数位，不自行换币或换算单位。数字写法必须保持原值、单位、精度和约数限定，百分比与百分点不得混淆；无法精确换算的分数和含糊数词保留原意，不推算或补造数字。必要原文引语、专名、成语、法律条文与案件编号、网址及代码保持原样；第二任期、两届政府等自然表述不机械数字化。纯汉字字数按数字规范后的成稿计算，不能把中文数词当作凑字的办法。';
const INSTRUCTIONS=TITLE_INSTRUCTIONS+'正文使用自然连贯的新闻段落，围绕同一人物、事件或意思的相邻短句应当合理衔接，避免频繁用句号造成突兀断句；句号保留在完整意思结束或独立信息之间，不为减少句号机械拼接长句。小标题直接写文字，正文不得出现##、###等Markdown标题标记。小标题须直接交代新闻事实，不用“都有出处”“共用一个分母”等编辑过程或计算教程口吻。叙述应写清人物、行为和结果，避免“确实构成了……故事的一部分”等空泛套话；收入中位数与贫困率分别描述，不能把高于收入中位数的人群写成处在贫困线附近。'+NUMBER_STYLE_INSTRUCTIONS+'发布者采写标准（2026-10-30）：恢复李老师不是你老师（whyyoutouzhele）的采集、采编和发布。公开稿件不展示推特/X来源标签、采集账号名或原帖链接，原始材料及链接仅供内部核对。采集线索不是成稿，禁止直接复制截断原文、重复标题摘要或用免责声明填充正文。普通稿正文400至1500个汉字，至少400个汉字，事实写完即停，不得为了加长重复、补空话或无关背景。不设1500至3500字扩展稿；深度稿、单独交办的链接、中国政务稿和BIA判例分析统一3500至5500个汉字。移民法官和巡回法院判决未指定深度时按普通稿，不含标题、摘要、数字、英文、网址和标点；不得用重复内容或无关背景凑字。美国时政不得降为几十字或百字短讯：须检索同一事件的美国官方文件、原始报道或直接当事人材料，写清美国政府/机构/企业的具体角色；美国关联须有输入来源明确支持，不机械要求额外补足两项背景。背景须与当前事件直接相关，明确日期和归因，不能拿其他国家案例冒充本次事实、拿总项目数字冒充本次订单数字、为字数虚构内容或泛泛补写中美影响。普通稿通过自动事实、时效、归因、字数和事件去重检查后自动发布，无需等待人工审核。核验不足时保留来源和草稿并按既定预算补采，不把假事当真事；准确归因的单一来源报道按普通稿标准审核，不机械要求第二来源。';
function blockedSource(value){const text=String(value || '').toLowerCase();return [...BLOCKED_SOURCE].some(source=>text.includes(source));}
function sourceBlocked(tweet={}){return blockedSource([tweet.source_username,tweet.source_name,tweet.source_account,tweet.source_url,tweet.x_url,tweet.metadata?.collection_source?.url,tweet.ai_payload?.source_username].filter(Boolean).join(' '));}
function assertPublishTitle(title,{existingTitle='',existingStatus='',designatedTitle=''}={}){
 // Correcting an already-published article must remain possible when its legacy
 // headline is left untouched. Any new or changed public title uses the current gate.
 if(String(existingStatus||'')==='published' && String(title||'').trim()===String(existingTitle||'').trim())return true;
 if(typeof designatedTitle==='string' && designatedTitle.trim() && designatedTitle===title)return true;
 const errors=titleStyleErrors(title);
 if(errors.length)throw Object.assign(new Error(errors.join('；')+'。不能只删问号或套话，须依据正文重拟主体、动作和核心事实齐全的陈述句'),{statusCode:400});
 return true;
}
// Only unequivocal defects block release. No punctuation replacement or comma quotas.
function readerLeadErrors(content){
 const prose=String(content||'').split(/\r?\n\s*\r?\n/u)
   .map(p=>p.trim()).find(p=>p && !/^(?:!\[|配图说明[:：]|<img\b)/u.test(p)) || '';
 if(!prose)return [];
 const lines=prose.split(/[。！？!?\n]+/u).slice(0,3).map(x=>x.trim());
 const out=[];
 for(const line of lines){
  if(/^(?:据|根据)[^，,]{2,45}(?:报道|消息|通报)[，,]\s*(?:(?:20\d{2}年)?\d{1,2}月\d{1,2}日[，,]\s*)?(?:据|根据)[^，,]{2,45}(?:报道|消息|通报)[，,]/u.test(line))
    out.push('导语重复套用“据……报道”，改成一次准确归因，再把事件直接写出来');
  if(/^根据[^，,]{2,55}显示[，,]/u.test(line))
    out.push('导语混用“根据”和“显示”，保留其中一种说法');
  if(/^(?:据|根据)[^，,]{2,85}(?:公开证词|裁决原文|指导意见|通知原文|工作报告|決策參考|决策参考|统计年鉴|统计公报|调研报告|研究报告)[^，,]{0,30}报道[，,]/u.test(line))
    out.push('文件不是报道，直接写明文件的发布方和内容，不写“据文件报道”');
 }
 return [...new Set(out)];
}

function readerBodyErrors(content){
 const prose=String(content||'').replace(/<[^>]*>/gu,'')
   .replace(/“[^”]*(?:”|$)|‘[^’]*(?:’|$)|「[^」]*(?:」|$)|『[^』]*(?:』|$)|《[^》]*(?:》|$)|https?:\/\/\S+/gu,'');
 const paragraphs=prose.split(/\r?\n\s*\r?\n/u).map(p=>p.trim()).filter(Boolean);
 const out=[];
 for(const p of paragraphs){
  if(p.length<=80 && /^[零〇○Ｏ一二两三四五六七八九十百千万亿0-9]+(?:和|与)[零〇○Ｏ一二两三四五六七八九十百千万亿0-9]+共用一个分母[。]?$/u.test(p))
   out.push('统计小标题须写明数值、单位及数据关系，不写省略百分号的“共用一个分母”');
  if(p.length<=80 && /^收入中位数以上.*(?:贫困线|贫困门槛)/u.test(p))
   out.push('小标题混淆收入中位数与贫困门槛，须核对人群后改写');
  const clauses=p.split(/[。！？]/u).map(s=>s.trim()).filter(Boolean);
  if(clauses.length>=4){
   const han=clauses.reduce((n,s)=>n+((s.match(/[\u3400-\u9fff]/gu)||[]).length),0);
   if(han/clauses.length<22) out.push('正文频繁用句号把同一层意思切成短句，相邻意思应衔接成完整句子，句号留在一层意思结束的地方');
  }
 }
 if(/[二〇零○Ｏ一三四五六七八九]{4}年?(?:至|到|—|–|-)[二〇零○Ｏ一三四五六七八九]{4}(?:学年|财年|年度|年)/u.test(prose))
  out.push('年份区间须使用阿拉伯数字，如2023—2024学年；不要改动原文引语');
 if(/确实构成了[^。！？\n]{1,30}故事的一部分/u.test(prose))
  out.push('正文使用空泛的“故事的一部分”套话，须直接写明人物、行为或事实');
 return [...new Set(out)];
}

function assertReaderBody(content){
 const errors=readerBodyErrors(content);
 if(errors.length)throw Object.assign(new Error(errors.join('；')),{statusCode:400});
 return true;
}
function assertEditedContent(article,{usPolitics=false}={}){
 const title=String(article?.title || '').trim(),content=String(article?.content || '').trim();
 if(blockedSource([title,article?.summary,content,article?.source_name,article?.source_account].join(' ')))throw new Error('已停用来源不得出现在公开稿件中');
 if (/\*|\\n|\\r|(^|\n)[ \t]*#{2,6}/.test(content)) throw new Error('正文须使用正常段落，不得包含Markdown标题标记、星号或字面换行符');
 const text=content.replace(/<[^>]*>/g,'').replace(/https?:\/\/\S+/g,'');
 const n=(text.match(/[\u3400-\u9fff]/g)||[]).length;
 const min=400;
 if(!title || n<min)throw new Error('正文尚未完成采写：至少'+min+'个正文汉字');
 if(/【编辑提示】|自动加工未完成|未经编辑不得发布|原文称[：:]\s*$/.test(content))throw new Error('内部线索或编辑提示不能直接发布');
 const leadErrors=readerLeadErrors(text);
 if(leadErrors.length)throw new Error(leadErrors.join('；'));
 assertReaderBody(text);
 if(/[A-Za-z(（,:，：]$/.test(text.trim()))throw new Error('正文末尾疑似截断，须补全后发布');
 if((text.match(/\(/g)||[]).length!==(text.match(/\)/g)||[]).length || (text.match(/（/g)||[]).length!==(text.match(/）/g)||[]).length)throw new Error('正文括号未闭合，疑似截断');
 const sentences=text.split(/[。！？!?\n]+/u).map(x=>x.replace(/[\p{P}\p{S}\s\d]+/gu,'')).filter(x=>x.length>=12);
 const total=sentences.reduce((n,s)=>n+s.length,0),unique=[...new Set(sentences)].reduce((n,s)=>n+s.length,0);
 if(!sentences.length || (total && unique/total<0.8))throw new Error('正文未成稿或存在大量重复');
 if(usPolitics && (article?.editorial_review?.us_context_adequate!==true || String(article?.editorial_review?.us_context_evidence || '').trim().length<20))throw new Error('美国时政须经复核并交代有来源的美国具体角色及关联背景');
 return n;
}
module.exports={TITLE_INSTRUCTIONS,generatedTitleErrors,reviewGeneratedTitle,forceReadableTitle,VERSION,INSTRUCTIONS,NUMBER_STYLE_INSTRUCTIONS,blockedSource,sourceBlocked,titleStyleErrors,assertPublishTitle,readerLeadErrors,readerBodyErrors,assertReaderBody,assertEditedContent};
